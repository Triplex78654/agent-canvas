//! Updates of the installed app: the new version is downloaded in the background, its signature is checked,
//! and it is installed when the user asks for it. Same states as the Electron version ('app:update').

use crate::pty::PtyManager;
use serde_json::{json, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_updater::{Update, UpdaterExt};

const CHECK_EVERY: Duration = Duration::from_secs(6 * 3600);

#[derive(Default)]
pub struct UpdateState {
    busy: AtomicBool,
    ready: Mutex<Option<(Update, Vec<u8>)>>,
}

impl UpdateState {
    fn ready_version(&self) -> Option<String> {
        self.ready.lock().unwrap().as_ref().map(|(update, _)| update.version.clone())
    }
}

fn percent(done: u64, total: Option<u64>) -> u64 {
    match total {
        Some(total) if total > 0 => (done * 100 / total).min(100),
        _ => 0,
    }
}

/// Every step is sent to the interface. Only one search or download at a time.
async fn look_for_update(app: AppHandle) {
    let state = app.state::<UpdateState>();
    if state.busy.swap(true, Ordering::SeqCst) {
        return;
    }
    let send = |payload: Value| {
        let _ = app.emit("app:update", payload);
    };
    match find_and_download(&app, &send).await {
        Ok(payload) => send(payload),
        Err(message) => send(json!({ "state": "error", "message": message })),
    }
    state.busy.store(false, Ordering::SeqCst);
}

async fn find_and_download(app: &AppHandle, send: &impl Fn(Value)) -> Result<Value, String> {
    let state = app.state::<UpdateState>();
    if let Some(version) = state.ready_version() {
        return Ok(json!({ "state": "ready", "version": version }));
    }
    send(json!({ "state": "checking" }));
    let updater = app.updater().map_err(|e| e.to_string())?;
    let Some(update) = updater.check().await.map_err(|e| e.to_string())? else {
        return Ok(json!({ "state": "up-to-date" }));
    };
    let version = update.version.clone();
    let (mut done, mut shown) = (0u64, None);
    let bytes = update
        .download(
            |chunk, total| {
                done += chunk as u64;
                let now = percent(done, total);
                if shown != Some(now) {
                    shown = Some(now);
                    send(json!({ "state": "downloading", "percent": now, "version": version }));
                }
            },
            || {},
        )
        .await
        .map_err(|e| e.to_string())?;
    *state.ready.lock().unwrap() = Some((update, bytes));
    Ok(json!({ "state": "ready", "version": version }))
}

/// At startup, then every 6 hours. Never in test builds.
pub fn check_regularly(app: AppHandle) {
    if cfg!(debug_assertions) {
        return;
    }
    std::thread::spawn(move || loop {
        tauri::async_runtime::block_on(look_for_update(app.clone()));
        std::thread::sleep(CHECK_EVERY);
    });
}

#[tauri::command]
pub fn check_update(app: AppHandle) -> Value {
    tauri::async_runtime::spawn(look_for_update(app));
    json!({ "state": "checking" })
}

#[tauri::command]
pub fn install_update(app: AppHandle, state: State<UpdateState>, pty: State<PtyManager>) -> Result<bool, String> {
    let Some((update, bytes)) = state.ready.lock().unwrap().take() else {
        return Ok(false);
    };
    pty.kill_all();
    // On Windows the installer closes the app and starts the new version itself.
    if let Err(e) = update.install(&bytes) {
        let message = e.to_string();
        *state.ready.lock().unwrap() = Some((update, bytes));
        let _ = app.emit("app:update", json!({ "state": "error", "message": message }));
        return Err(message);
    }
    app.restart();
}

#[cfg(test)]
mod tests {
    use super::percent;

    #[test]
    fn shows_a_sensible_percentage() {
        assert_eq!(percent(0, Some(200)), 0);
        assert_eq!(percent(50, Some(200)), 25);
        assert_eq!(percent(250, Some(200)), 100);
        assert_eq!(percent(50, None), 0);
        assert_eq!(percent(50, Some(0)), 0);
    }
}
