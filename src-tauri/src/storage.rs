//! The saved canvas.
use serde_json::{json, Value};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

const FILE: &str = "canvas-state.json";

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    // Automatic tests of debug builds use a throwaway folder.
    #[cfg(debug_assertions)]
    if let Some(dir) = std::env::var_os("AGENT_CANVAS_DATA_DIR") {
        return Ok(dir.into());
    }
    app.path().app_data_dir().map_err(|e| e.to_string())
}

pub fn worktrees_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(data_dir(app)?.join("worktrees"))
}

/// First launch: starts from a copy of the canvas of the Electron version, which is left as it is.
fn electron_state() -> Option<PathBuf> {
    let config = dirs::config_dir()?;
    ["Agent Canvas", "agent-canvas"].iter().map(|name| config.join(name).join(FILE)).find(|f| f.is_file())
}

/// Safety: whatever was saved, no console ever starts by itself.
fn as_stopped(mut state: Value) -> Value {
    for node in state["nodes"].as_array_mut().into_iter().flatten().filter_map(Value::as_object_mut) {
        node.insert("started".into(), false.into());
        node.insert("paused".into(), false.into());
        node.insert("status".into(), "idle".into());
    }
    state
}

fn is_valid(state: &Value) -> bool {
    state["nodes"].as_array().is_some_and(|n| n.len() <= 5000)
        && (state["edges"].is_null() || state["edges"].as_array().is_some_and(|e| e.len() <= 10_000))
}

fn read(file: &Path) -> Result<Value, String> {
    serde_json::from_slice(&fs::read(file).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
}

pub fn load(app: &AppHandle) -> Value {
    let dir = match data_dir(app) {
        Ok(dir) => dir,
        Err(error) => return json!({ "exists": false, "filePath": "", "state": null, "error": error }),
    };
    let file = dir.join(FILE);
    let source = if file.is_file() { Some(file.clone()) } else { electron_state() };
    match source.map(|f| read(&f)) {
        Some(Ok(state)) => json!({ "exists": true, "filePath": file, "state": as_stopped(state) }),
        Some(Err(error)) => {
            // An unreadable file is kept aside instead of being overwritten by the next save.
            let _ = fs::copy(&file, dir.join("canvas-state.damaged.json"));
            json!({ "exists": false, "filePath": file, "state": null, "error": error })
        }
        None => json!({ "exists": false, "filePath": file, "state": null }),
    }
}

fn save_in(dir: &Path, state: &Value) -> Result<PathBuf, String> {
    if !is_valid(state) {
        return Err("Invalid canvas state".into());
    }
    let bytes = serde_json::to_vec_pretty(state).map_err(|e| e.to_string())?;
    if bytes.len() > 20 * 1024 * 1024 {
        return Err("Canvas too large".into());
    }
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let file = dir.join(FILE);
    // "Clear all" by mistake: the last canvas that had something on it stays available.
    let is_empty = state["nodes"].as_array().is_some_and(Vec::is_empty);
    if is_empty && read(&file).is_ok_and(|old| old["nodes"].as_array().is_some_and(|n| !n.is_empty())) {
        let _ = fs::copy(&file, dir.join("canvas-state.backup.json"));
    }
    let temp = dir.join("canvas-state.json.tmp");
    fs::write(&temp, bytes).and_then(|_| fs::rename(&temp, &file)).map_err(|e| e.to_string())?;
    Ok(file)
}

pub fn save(app: &AppHandle, state: &Value) -> Value {
    match data_dir(app).and_then(|dir| save_in(&dir, state)) {
        Ok(file) => json!({ "ok": true, "filePath": file }),
        Err(error) => json!({ "ok": false, "filePath": "", "error": error }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_a_backup_when_the_canvas_is_emptied_and_never_restarts_a_console() {
        let dir = tempfile::tempdir().unwrap();
        save_in(dir.path(), &json!({ "nodes": [{ "id": "c1", "started": true }] })).unwrap();
        save_in(dir.path(), &json!({ "nodes": [] })).unwrap();
        let backup = as_stopped(read(&dir.path().join("canvas-state.backup.json")).unwrap());
        assert_eq!(backup["nodes"][0]["started"], false);
        assert!(save_in(dir.path(), &json!({ "nodes": "x" })).is_err());
    }
}
