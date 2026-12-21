//! Claude Code keeps each conversation in ~/.claude/projects/<folder>/<id>.jsonl: used to resume it and count its tokens.
use serde::Serialize;
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Serialize, Default, Debug, PartialEq)]
pub struct Usage {
    pub messages: usize,
    pub input: u64,
    pub output: u64,
    pub cached: u64,
}

fn is_uuid(id: &str) -> bool {
    id.len() == 36 && id.bytes().enumerate().all(|(i, b)| if matches!(i, 8 | 13 | 18 | 23) { b == b'-' } else { b.is_ascii_digit() || (b'a'..=b'f').contains(&b) })
}

pub fn projects_dir() -> PathBuf {
    std::env::var_os("CLAUDE_CONFIG_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|| dirs::home_dir().unwrap_or_default().join(".claude"))
        .join("projects")
}

fn find(id: &str, root: &Path) -> Option<PathBuf> {
    if !is_uuid(id) {
        return None;
    }
    fs::read_dir(root).ok()?.flatten().map(|d| d.path().join(format!("{id}.jsonl"))).find(|f| f.is_file())
}

/// A streamed message is logged several times: only its last line counts.
fn sum(jsonl: &str) -> Usage {
    let mut by_message = HashMap::new();
    for line in jsonl.lines().filter(|l| l.contains("\"usage\"")) {
        let Ok(mut entry) = serde_json::from_str::<Value>(line) else { continue };
        let usage = entry["message"]["usage"].take();
        if let (Some(id), true) = (entry["message"]["id"].as_str(), usage.is_object()) {
            by_message.insert(id.to_string(), usage);
        }
    }
    let mut total = Usage { messages: by_message.len(), ..Usage::default() };
    for u in by_message.values() {
        let n = |key: &str| u[key].as_u64().unwrap_or(0);
        total.input += n("input_tokens") + n("cache_creation_input_tokens");
        total.output += n("output_tokens");
        total.cached += n("cache_read_input_tokens");
    }
    total
}

pub fn usage(id: &str, root: &Path) -> Option<Usage> {
    let file = find(id, root)?;
    if fs::metadata(&file).ok()?.len() > 200 * 1024 * 1024 {
        return None;
    }
    Some(sum(&String::from_utf8_lossy(&fs::read(file).ok()?)))
}

/// Command that starts an AI, continuing its last conversation when asked.
pub fn command(agent: &str, session_id: Option<&str>, resume: bool, root: &Path) -> Option<String> {
    match (agent, session_id) {
        ("claude", Some(id)) if is_uuid(id) => {
            Some(format!("claude {} {id}", if find(id, root).is_some() { "--resume" } else { "--session-id" }))
        }
        ("codex", _) if resume => Some("codex resume --last".into()),
        ("opencode", _) if resume => Some("opencode --continue".into()),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resumes_and_counts_each_message_once() {
        const ID: &str = "0b9f5c1e-6a3d-4a52-9f8e-2f1c5d7a9b10";
        let root = tempfile::tempdir().unwrap();
        assert_eq!(command("claude", Some(ID), false, root.path()).unwrap(), format!("claude --session-id {ID}"));
        fs::create_dir(root.path().join("p")).unwrap();
        let line = |id: &str, out: u32| format!(r#"{{"message":{{"id":"{id}","usage":{{"input_tokens":10,"cache_creation_input_tokens":5,"cache_read_input_tokens":100,"output_tokens":{out}}}}}}}"#);
        fs::write(root.path().join("p").join(format!("{ID}.jsonl")), [line("a", 1), line("a", 20), "x \"usage\"".into(), line("b", 30)].join("\n")).unwrap();
        assert_eq!(command("claude", Some(ID), false, root.path()).unwrap(), format!("claude --resume {ID}"));
        assert_eq!(usage(ID, root.path()).unwrap(), Usage { messages: 2, input: 30, output: 50, cached: 200 });
        assert!(command("claude", Some("x; rm -rf /"), true, root.path()).is_none());
        assert_eq!(command("codex", None, true, root.path()).unwrap(), "codex resume --last");
    }
}
