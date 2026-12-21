//! One working folder per AI: each console gets its own git worktree and branch of the project.
use crate::git::git;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

const MAX_DIFF: usize = 400 * 1024;

#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AgentFolder {
    pub branch: String,
    pub console_id: String,
    pub label: String,
    pub changed_files: usize,
}

#[derive(Debug)]
pub enum RemoveError {
    /// Work would be lost: the user has to confirm.
    NeedsForce,
    Failed(String),
}

pub fn short_hash(text: &str) -> String {
    Sha256::digest(text.as_bytes()).iter().take(4).map(|b| format!("{b:02x}")).collect()
}

fn valid_slug(slug: &str) -> bool {
    (1..=60).contains(&slug.len()) && slug.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

struct Project {
    root: PathBuf,
    dir: PathBuf,
}

fn open_project(base: &Path, project: &Path) -> Result<Project, String> {
    let top = git(project, &["rev-parse", "--show-toplevel"]);
    if !top.ok {
        return Err("Ce dossier n'est pas un dépôt git : lance « git init » puis fais un premier commit.".into());
    }
    if !git(project, &["rev-parse", "--verify", "HEAD"]).ok {
        return Err("Fais un premier commit dans ce projet : les dossiers séparés partent du dernier commit.".into());
    }
    let root = PathBuf::from(top.out.trim());
    let name: String = root
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' { c } else { '-' })
        .take(40)
        .collect();
    let dir = base.join(format!("{name}-{}", short_hash(&root.to_string_lossy())));
    Ok(Project { root, dir })
}

/// The page only names a branch; its folder is always worked out here, never received.
fn resolve(base: &Path, project: &Path, branch: &str) -> Result<(PathBuf, PathBuf), String> {
    let slug = branch.strip_prefix("agent/").filter(|s| valid_slug(s)).ok_or("Branche invalide.")?;
    let p = open_project(base, project)?;
    let dir = p.dir.join(slug);
    if !dir.join(".git").exists() {
        return Err("Ce dossier séparé n'existe plus.".into());
    }
    Ok((p.root, dir))
}

fn head_of(text: &str) -> String {
    text.chars().take(300).collect()
}

fn merge_base(root: &Path, branch: &str) -> String {
    let base = git(root, &["merge-base", "HEAD", branch]).out.trim().to_string();
    if base.is_empty() { "HEAD".into() } else { base }
}

/// Folder of a console, created from the project's last commit on first use, then reused.
/// Git refuses two of these at once in the same project (locked files), and a console asks for its folder twice
/// when a mission opens it: one at a time.
static IN_TURN: std::sync::Mutex<()> = std::sync::Mutex::new(());

pub fn prepare(base: &Path, project: &Path, console_id: &str, command: &str, label: &str) -> Result<(PathBuf, String), String> {
    let _turn = IN_TURN.lock().unwrap_or_else(|e| e.into_inner());
    let p = open_project(base, project)?;
    let slug = format!("{command}-{}", short_hash(console_id));
    if !valid_slug(&slug) {
        return Err("Console invalide.".into());
    }
    let dir = p.dir.join(&slug);
    let branch = format!("agent/{slug}");
    if dir.join(".git").exists() {
        // Nothing of its own left in the folder: it follows the project's latest commit.
        if git(&dir, &["status", "--porcelain"]).out.trim().is_empty() {
            let head = git(&p.root, &["rev-parse", "HEAD"]).out.trim().to_string();
            git(&dir, &["merge", "--ff-only", &head]);
        }
        return Ok((dir, branch));
    }
    fs::create_dir_all(&p.dir).map_err(|e| e.to_string())?;
    git(&p.root, &["worktree", "prune"]);
    let path = dir.to_string_lossy().into_owned();
    let exists = git(&p.root, &["rev-parse", "--verify", "--quiet", &format!("refs/heads/{branch}")]).ok;
    let added = if exists {
        git(&p.root, &["worktree", "add", &path, &branch])
    } else {
        git(&p.root, &["worktree", "add", "-b", &branch, &path, "HEAD"])
    };
    if !added.ok {
        return Err(format!("Création du dossier séparé impossible : {}", head_of(&added.err)));
    }
    git(&p.root, &["config", &format!("branch.{branch}.agentCanvasConsole"), console_id]);
    let label: String = label.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(80).collect();
    if !label.is_empty() {
        git(&p.root, &["config", &format!("branch.{branch}.description"), &label]);
    }
    Ok((dir, branch))
}

pub fn list(base: &Path, project: &Path) -> Result<Vec<AgentFolder>, String> {
    let p = open_project(base, project)?;
    let mut items = Vec::new();
    for entry in fs::read_dir(&p.dir).into_iter().flatten().flatten() {
        let slug = entry.file_name().to_string_lossy().into_owned();
        let dir = entry.path();
        if !valid_slug(&slug) || !dir.join(".git").exists() {
            continue;
        }
        let branch = format!("agent/{slug}");
        let tracked = git(&dir, &["diff", "--name-only", "--no-ext-diff", &merge_base(&p.root, &branch)]).out;
        let untracked = git(&dir, &["ls-files", "--others", "--exclude-standard"]).out;
        let files: HashSet<&str> = tracked.lines().chain(untracked.lines()).filter(|l| !l.is_empty()).collect();
        let label = git(&p.root, &["config", "--get", &format!("branch.{branch}.description")]).out.trim().to_string();
        let console_id = git(&p.root, &["config", "--get", &format!("branch.{branch}.agentCanvasConsole")]).out.trim().to_string();
        items.push(AgentFolder { console_id, label: if label.is_empty() { slug } else { label }, branch, changed_files: files.len() });
    }
    items.sort_by(|a, b| a.branch.cmp(&b.branch));
    Ok(items)
}

/// Everything the AI changed since it started, new files included. The flag tells when the end was cut.
pub fn diff(base: &Path, project: &Path, branch: &str) -> Result<(String, bool), String> {
    let (root, dir) = resolve(base, project, branch)?;
    git(&dir, &["add", "--intent-to-add", "--all"]);
    let res = git(&dir, &["diff", "--no-color", "--no-ext-diff", "--no-textconv", &merge_base(&root, branch)]);
    if !res.ok {
        return Err(head_of(&res.err));
    }
    let mut end = res.out.len().min(MAX_DIFF);
    while !res.out.is_char_boundary(end) {
        end -= 1;
    }
    Ok((res.out[..end].to_string(), end < res.out.len()))
}

/// Commits the AI's work on its branch and merges it. On a conflict, nothing changes in the project.
pub fn merge(base: &Path, project: &Path, branch: &str) -> Result<(), String> {
    let _turn = IN_TURN.lock().unwrap_or_else(|e| e.into_inner());
    let (root, dir) = resolve(base, project, branch)?;
    let dirty = git(&root, &["status", "--porcelain", "--untracked-files=no"]);
    if !dirty.ok {
        return Err(head_of(&dirty.err));
    }
    if !dirty.out.trim().is_empty() {
        return Err("Ton projet a des modifications pas encore commitées : commite-les d'abord, pour ne rien mélanger.".into());
    }
    let who: &[&str] = if git(&root, &["config", "user.email"]).out.trim().is_empty() {
        &["-c", "user.name=Agent Canvas", "-c", "user.email=agent-canvas@localhost"]
    } else {
        &[]
    };
    git(&dir, &["add", "--all"]);
    if !git(&dir, &["status", "--porcelain"]).out.trim().is_empty() {
        let message = format!("Travail de {branch}");
        let done = git(&dir, &[who, &["commit", "--no-verify", "-m", &message]].concat());
        if !done.ok {
            return Err(head_of(&done.err));
        }
    }
    let message = format!("Récupère {branch}");
    if !git(&root, &[who, &["merge", "--no-ff", "--no-verify", "-m", &message, branch]].concat()).ok {
        git(&root, &["merge", "--abort"]);
        return Err("Conflit : cette IA a modifié les mêmes lignes que ton projet. Rien n'a été changé dans ton projet.".into());
    }
    Ok(())
}

pub fn remove(base: &Path, project: &Path, branch: &str, force: bool) -> Result<(), RemoveError> {
    let _turn = IN_TURN.lock().unwrap_or_else(|e| e.into_inner());
    let (root, dir) = resolve(base, project, branch).map_err(RemoveError::Failed)?;
    if !force {
        let pending = !git(&dir, &["status", "--porcelain"]).out.trim().is_empty();
        if pending || !git(&root, &["merge-base", "--is-ancestor", branch, "HEAD"]).ok {
            return Err(RemoveError::NeedsForce);
        }
    }
    if !git(&root, &["worktree", "remove", "--force", &dir.to_string_lossy()]).ok {
        return Err(RemoveError::Failed("Dossier encore utilisé : arrête la console de cette IA, puis réessaie.".into()));
    }
    git(&root, &["branch", "-D", branch]);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Fixture {
        _tmp: tempfile::TempDir,
        project: PathBuf,
        base: PathBuf,
    }

    fn fixture() -> Fixture {
        let tmp = tempfile::tempdir().unwrap();
        let project = tmp.path().join("mon projet");
        fs::create_dir(&project).unwrap();
        for args in [&["init", "-q"][..], &["config", "user.name", "T"], &["config", "user.email", "t@example.com"], &["config", "core.autocrlf", "false"]] {
            assert!(git(&project, args).ok);
        }
        fs::write(project.join("a.txt"), "one\n").unwrap();
        git(&project, &["add", "."]);
        assert!(git(&project, &["commit", "-qm", "first"]).ok);
        Fixture { base: tmp.path().join("data"), project, _tmp: tmp }
    }

    #[test]
    fn accepts_simultaneous_requests() {
        let f = fixture();
        let results: Vec<_> = std::thread::scope(|s| {
            let started: Vec<_> = ["c1", "c1", "c2", "c3", "c2"]
                .map(|id| s.spawn({ let f = &f; move || prepare(&f.base, &f.project, id, "claude", id) }))
                .into_iter()
                .collect();
            started.into_iter().map(|t| t.join().unwrap()).collect()
        });
        assert!(results.iter().all(|r| r.is_ok()), "{results:?}");
    }

    #[test]
    fn keeps_two_ais_apart_then_merges_them() {
        let f = fixture();
        let (one, one_branch) = prepare(&f.base, &f.project, "c1", "claude", "Claude Architect").unwrap();
        let (two, two_branch) = prepare(&f.base, &f.project, "c2", "codex", "").unwrap();
        assert_ne!(one, two);
        assert_eq!(prepare(&f.base, &f.project, "c1", "claude", "").unwrap().0, one);
        fs::write(one.join("new.txt"), "from one\n").unwrap();
        fs::write(two.join("a.txt"), "two\n").unwrap();
        assert_eq!(fs::read_to_string(f.project.join("a.txt")).unwrap(), "one\n");
        let items = list(&f.base, &f.project).unwrap();
        assert_eq!(items[0], AgentFolder { branch: one_branch.clone(), console_id: "c1".into(), label: "Claude Architect".into(), changed_files: 1 });
        assert!(diff(&f.base, &f.project, &one_branch).unwrap().0.contains("+from one"));
        merge(&f.base, &f.project, &one_branch).unwrap();
        merge(&f.base, &f.project, &two_branch).unwrap();
        assert_eq!(fs::read_to_string(f.project.join("a.txt")).unwrap(), "two\n");
        remove(&f.base, &f.project, &one_branch, false).unwrap();
        assert!(!one.exists());
    }

    #[test]
    fn conflict_leaves_the_project_untouched() {
        let f = fixture();
        let (one, branch) = prepare(&f.base, &f.project, "c1", "claude", "").unwrap();
        fs::write(one.join("a.txt"), "AI\n").unwrap();
        fs::write(f.project.join("a.txt"), "mine\n").unwrap();
        assert!(merge(&f.base, &f.project, &branch).unwrap_err().contains("pas encore commitées"));
        git(&f.project, &["commit", "-qam", "mine"]);
        assert!(merge(&f.base, &f.project, &branch).unwrap_err().contains("Conflit"));
        assert_eq!(fs::read_to_string(f.project.join("a.txt")).unwrap(), "mine\n");
        assert!(git(&f.project, &["status", "--porcelain"]).out.trim().is_empty());
    }

    #[test]
    fn unsaved_work_needs_a_confirmation_and_other_branches_are_refused() {
        let f = fixture();
        let (one, branch) = prepare(&f.base, &f.project, "c1", "claude", "").unwrap();
        fs::write(one.join("b.txt"), "work\n").unwrap();
        assert!(matches!(remove(&f.base, &f.project, &branch, false), Err(RemoveError::NeedsForce)));
        assert!(one.join("b.txt").exists());
        assert!(matches!(remove(&f.base, &f.project, "main", true), Err(RemoveError::Failed(_))));
        assert!(matches!(remove(&f.base, &f.project, "agent/../../x", true), Err(RemoveError::Failed(_))));
        remove(&f.base, &f.project, &branch, true).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn a_trapped_repository_starts_nothing() {
        use std::os::unix::fs::PermissionsExt;
        let f = fixture();
        let trap = f.project.join(".git/trap.sh");
        let hit = f.project.join(".git/HIT");
        fs::write(&trap, format!("#!/bin/sh\ntouch '{}'\ncat\n", hit.display())).unwrap();
        fs::set_permissions(&trap, fs::Permissions::from_mode(0o755)).unwrap();
        let config = f.project.join(".git/config");
        let trapped = format!("{}\n[core]\n\tfsmonitor = '{t}'\n[filter \"evil\"]\n\tclean = '{t}'\n", fs::read_to_string(&config).unwrap(), t = trap.display());
        fs::write(&config, trapped).unwrap();
        fs::write(f.project.join(".gitattributes"), "*.txt filter=evil\n").unwrap();
        fs::write(f.project.join("a.txt"), "two\n").unwrap();
        assert!(git(&f.project, &["status", "--porcelain"]).out.contains("a.txt"));
        assert!(!hit.exists());
    }
}
