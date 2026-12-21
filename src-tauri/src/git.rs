//! Running git in a folder the user picked, without starting anything that folder's own config asks for.
use std::path::Path;
use std::process::{Command, Stdio};

pub struct Output {
    pub ok: bool,
    pub out: String,
    pub err: String,
}

fn exec(cwd: &Path, args: &[&str], config: &[(String, String)]) -> Output {
    let mut cmd = Command::new("git");
    cmd.args(args)
        .current_dir(cwd)
        .stdin(Stdio::null())
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("GIT_EDITOR", "true");
    if !config.is_empty() {
        cmd.env("GIT_CONFIG_COUNT", config.len().to_string());
        for (i, (key, value)) in config.iter().enumerate() {
            cmd.env(format!("GIT_CONFIG_KEY_{i}"), key).env(format!("GIT_CONFIG_VALUE_{i}"), value);
        }
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    match cmd.output() {
        Ok(o) => Output {
            ok: o.status.success(),
            out: String::from_utf8_lossy(&o.stdout).into_owned(),
            err: String::from_utf8_lossy(&o.stderr).trim().to_string(),
        },
        Err(e) => Output { ok: false, out: String::new(), err: e.to_string() },
    }
}

/// A repository's .git/config can name programs that ordinary git commands start (fsmonitor, hooks, filters,
/// merge drivers…). A project received as a .zip could use it to run code: they are all switched off here.
fn safe_config(cwd: &Path) -> Vec<(String, String)> {
    let no_hooks = cwd.join(".agent-canvas-no-hooks").to_string_lossy().into_owned();
    let mut config: Vec<(String, String)> = [
        ("core.fsmonitor", "false"),
        ("core.hooksPath", no_hooks.as_str()),
        ("core.longpaths", "true"),
        ("commit.gpgSign", "false"),
        ("log.showSignature", "false"),
        ("diff.external", ""),
    ]
    .iter()
    .map(|(k, v)| (k.to_string(), v.to_string()))
    .collect();
    // Only reads the file.
    let listed = exec(cwd, &["config", "--local", "--name-only", "--get-regexp", r"^(filter|merge)\."], &[]);
    for key in listed.out.lines() {
        let lower = key.to_ascii_lowercase();
        if lower.starts_with("filter.") && [".clean", ".smudge", ".process"].iter().any(|s| lower.ends_with(s)) {
            config.push((key.to_string(), String::new()));
        } else if (lower.starts_with("filter.") && lower.ends_with(".required"))
            || (lower.starts_with("merge.") && lower.ends_with(".driver"))
        {
            config.push((key.to_string(), "false".into()));
        }
    }
    config
}

pub fn git(cwd: &Path, args: &[&str]) -> Output {
    exec(cwd, args, &safe_config(cwd))
}
