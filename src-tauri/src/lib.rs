mod agents;
mod git;
mod pty;
mod sessions;
mod storage;
mod update;
mod worktrees;

use pty::{PtyManager, SessionState, SpawnRequest};
use serde::Deserialize;
use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_notification::NotificationExt;

/// The system can blur what is behind the window: Windows 11 22H2 or later, and macOS.
fn desktop_glass_supported() -> bool {
    #[cfg(windows)]
    {
        return windows_build_number() >= 22621;
    }
    #[cfg(not(windows))]
    cfg!(target_os = "macos")
}

#[cfg(windows)]
fn windows_build_number() -> u32 {
    use std::os::windows::process::CommandExt;
    let out = std::process::Command::new("cmd").args(["/c", "ver"]).creation_flags(0x0800_0000).output();
    let text = out.map(|o| String::from_utf8_lossy(&o.stdout).into_owned()).unwrap_or_default();
    text.split(['.', ']']).nth(2).and_then(|n| n.trim().parse().ok()).unwrap_or(0)
}

#[allow(unused_variables)]
fn set_glass(window: &WebviewWindow, enabled: bool) -> bool {
    #[cfg(windows)]
    return if enabled { window_vibrancy::apply_acrylic(window, Some((10, 10, 12, 60))).is_ok() } else { window_vibrancy::clear_acrylic(window).is_ok() };
    #[cfg(target_os = "macos")]
    return if enabled {
        use window_vibrancy::{apply_vibrancy, NSVisualEffectMaterial, NSVisualEffectState};
        apply_vibrancy(window, NSVisualEffectMaterial::UnderWindowBackground, Some(NSVisualEffectState::Active), None).is_ok()
    } else {
        window_vibrancy::clear_vibrancy(window).is_ok()
    };
    #[cfg(not(any(windows, target_os = "macos")))]
    false
}

fn valid_id(id: &str) -> Result<(), String> {
    let ok = (1..=128).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_alphanumeric() || b"_.:-".contains(&b));
    ok.then_some(()).ok_or_else(|| "Console invalide.".into())
}

fn valid_folder(path: &str) -> Result<PathBuf, String> {
    let folder = PathBuf::from(path);
    if path.len() > 4096 || !folder.is_absolute() {
        return Err("Chemin invalide (il faut un chemin absolu).".into());
    }
    if folder.is_dir() { Ok(folder) } else { Err("Ce dossier n'existe pas.".into()) }
}

fn answer(result: Result<Value, String>) -> Value {
    result.unwrap_or_else(|error| json!({ "ok": false, "error": error }))
}

/// Runs slow work (git, processes) away from the window's thread.
async fn background<T: Send + 'static>(work: impl FnOnce() -> T + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work).await.map_err(|e| e.to_string())
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct SpawnOptions {
    command_type: String,
    custom_command: String,
    cols: u16,
    rows: u16,
    cwd: Option<String>,
    separate_folder: bool,
    folder: Option<Folder>,
    replay_history: bool,
    session_id: Option<String>,
    resume: bool,
    /// Language of what the app prints in the console.
    lang: String,
}

/// The console whose separate folder is used: an AI that reviews another one's work shares its folder.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Folder {
    id: String,
    command_type: String,
    #[serde(default)]
    label: String,
}

impl Default for SpawnOptions {
    fn default() -> Self {
        Self { command_type: "claude".into(), custom_command: String::new(), cols: 80, rows: 24, cwd: None, separate_folder: false, folder: None, replay_history: false, session_id: None, resume: false, lang: String::new() }
    }
}

#[tauri::command]
async fn pty_spawn(app: AppHandle, pty: State<'_, PtyManager>, id: String, options: SpawnOptions) -> Result<Value, String> {
    let pty = pty.inner().clone();
    background(move || {
        answer((|| {
            valid_id(&id)?;
            if !agents::is_known(&options.command_type) {
                return Err("IA inconnue.".into());
            }
            if options.custom_command.len() > 8192 || options.custom_command.contains(['\r', '\n']) {
                return Err("Commande invalide.".into());
            }
            let home = dirs::home_dir().ok_or("Dossier personnel introuvable.")?;
            let mut cwd = match options.cwd.as_deref() {
                Some(folder) => valid_folder(folder)?,
                None => home,
            };
            if options.separate_folder && options.cwd.is_some() && options.command_type != "shell" {
                // Never falls back to the shared folder: the user asked for the AIs to be kept apart.
                let own = Folder { id: id.clone(), command_type: options.command_type.clone(), label: String::new() };
                let owner = options.folder.as_ref().unwrap_or(&own);
                valid_id(&owner.id)?;
                if !agents::is_known(&owner.command_type) {
                    return Err("IA inconnue.".into());
                }
                cwd = worktrees::prepare(&storage::worktrees_dir(&app)?, &cwd, &owner.id, &owner.command_type, &owner.label)?.0;
            }
            let reused = pty.spawn(
                &id,
                SpawnRequest {
                    command_type: &options.command_type,
                    custom_command: &options.custom_command,
                    session_command: sessions::command(&options.command_type, options.session_id.as_deref(), options.resume, &sessions::projects_dir()),
                    cwd: &cwd,
                    cols: options.cols.clamp(20, 500),
                    rows: options.rows.clamp(5, 300),
                    replay_history: options.replay_history,
                    english: options.lang == "en",
                },
            )?;
            Ok(json!({ "ok": true, "mode": "rust-pty", "reused": reused }))
        })())
    })
    .await
}

#[tauri::command(async)]
fn pty_write(pty: State<'_, PtyManager>, id: String, data: String) {
    if valid_id(&id).is_ok() && data.len() <= 65536 {
        pty.write(&id, &data);
    }
}

#[tauri::command]
fn pty_resize(pty: State<'_, PtyManager>, id: String, cols: u16, rows: u16) {
    pty.resize(&id, cols.min(500), rows.min(300));
}

#[tauri::command]
fn pty_pause(pty: State<'_, PtyManager>, id: String, paused: bool) -> bool {
    pty.set_paused(&id, paused)
}

#[tauri::command]
fn pty_state(pty: State<'_, PtyManager>, id: String) -> SessionState {
    pty.state(&id)
}

#[tauri::command(async)]
fn pty_kill(pty: State<'_, PtyManager>, id: String) -> Value {
    pty.kill(&id);
    json!({ "ok": true })
}

#[tauri::command(async)]
fn storage_load(app: AppHandle) -> Value {
    storage::load(&app)
}

#[tauri::command(async)]
fn storage_save(app: AppHandle, state: Value) -> Value {
    storage::save(&app, &state)
}

#[tauri::command]
async fn git_status(project_path: String) -> Result<Value, String> {
    background(move || answer(valid_folder(&project_path).and_then(|p| read_status(&p)))).await
}

fn read_status(project: &Path) -> Result<Value, String> {
    let status = git::git(project, &["--no-optional-locks", "status", "--porcelain", "-b", "--untracked-files=normal"]);
    if !status.ok {
        return Err("Pas un dépôt git (ou git n'est pas installé). Lance « git init » dans ce dossier.".into());
    }
    let mut branch = "main".to_string();
    let mut files = Vec::new();
    for line in status.out.lines().filter(|l| l.len() > 3) {
        let (code, name) = (&line[..2], &line[3..]);
        if code == "##" {
            branch = name.split("...").next().unwrap_or(name).replace("No commits yet on ", "").trim().to_string();
            continue;
        }
        let kind = if code.contains(['?', 'A']) { "added" } else if code.contains('D') { "deleted" } else { "modified" };
        files.push(json!({ "name": name.trim_matches('"'), "status": kind }));
    }
    let last = git::git(project, &["log", "-1", "--pretty=%s"]).out;
    let total = files.len();
    files.truncate(200);
    Ok(json!({ "ok": true, "branchName": branch, "lastCommitMessage": last.trim(), "modifiedFiles": files, "totalModified": total }))
}

#[tauri::command]
async fn agent_folders(app: AppHandle, action: String, project_path: String, branch: Option<String>, force: Option<bool>) -> Result<Value, String> {
    background(move || {
        answer((|| {
            let project = valid_folder(&project_path)?;
            let base = storage::worktrees_dir(&app)?;
            let branch = branch.unwrap_or_default();
            match action.as_str() {
                "list" => Ok(json!({ "ok": true, "items": worktrees::list(&base, &project)? })),
                "diff" => worktrees::diff(&base, &project, &branch).map(|(diff, cut)| json!({ "ok": true, "diff": diff, "truncated": cut })),
                "merge" => worktrees::merge(&base, &project, &branch).map(|_| json!({ "ok": true })),
                "remove" => match worktrees::remove(&base, &project, &branch, force.unwrap_or(false)) {
                    Ok(()) => Ok(json!({ "ok": true })),
                    Err(worktrees::RemoveError::NeedsForce) => Ok(json!({ "ok": false, "needsForce": true, "error": "Du travail n'a pas été récupéré." })),
                    Err(worktrees::RemoveError::Failed(error)) => Err(error),
                },
                _ => Err("Action inconnue.".into()),
            }
        })())
    })
    .await
}

#[tauri::command(async)]
fn claude_usage(session_id: String) -> Option<sessions::Usage> {
    sessions::usage(&session_id, &sessions::projects_dir())
}

#[tauri::command]
fn notify(app: AppHandle, title: String, body: String) -> bool {
    let short = |text: String, max| text.chars().take(max).collect::<String>();
    app.notification().builder().title(short(title, 120)).body(short(body, 300)).show().is_ok()
}

#[tauri::command(async)]
fn detect_clis() -> Vec<Value> {
    let path = agents::enriched_path();
    agents::AGENTS
        .iter()
        .map(|a| {
            let found = agents::locate(a.binary, &path);
            json!({ "id": a.id, "binary": a.binary, "title": a.title, "installHint": a.install_hint, "autoInstall": a.auto_install, "installed": found.is_some(), "path": found })
        })
        .collect()
}

#[tauri::command]
async fn pick_folder(app: AppHandle) -> Result<Option<String>, String> {
    background(move || {
        let picked = app.dialog().file().set_title("Choisir le dossier du projet").blocking_pick_folder();
        picked.and_then(|p| p.into_path().ok()).map(|p| p.to_string_lossy().into_owned())
    })
    .await
}

#[tauri::command]
fn app_env(app: AppHandle) -> Value {
    let supported = desktop_glass_supported();
    json!({
        "platform": match std::env::consts::OS { "windows" => "win32", "macos" => "darwin", other => other },
        "version": app.package_info().version.to_string(),
        "desktopGlass": { "supported": supported, "active": supported },
    })
}

#[tauri::command]
fn set_desktop_glass(window: WebviewWindow, enabled: bool) -> bool {
    desktop_glass_supported() && set_glass(&window, enabled)
}

/// Links open in the user's own browser or mail app, never inside the app.
#[tauri::command]
fn open_external(url: String) -> bool {
    let lower = url.to_ascii_lowercase();
    (lower.starts_with("https://") || lower.starts_with("mailto:")) && open::that_detached(url).is_ok()
}

fn is_own_page(url: &tauri::Url) -> bool {
    let local = matches!(url.host_str(), Some("tauri.localhost")) || url.scheme() == "tauri";
    local || (cfg!(debug_assertions) && url.host_str() == Some("localhost") && url.port() == Some(5173))
}

pub fn run() {
    let app = tauri::Builder::default()
        // Two copies would write the same file: a second launch shows the open window.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(update::UpdateState::default())
        .setup(|app| {
            let handle = app.handle().clone();
            app.manage(PtyManager::new(Arc::new(move |channel, payload| {
                let _ = handle.emit(channel, payload);
            })));
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title("Agent Canvas")
                .inner_size(1460.0, 920.0)
                .min_inner_size(960.0, 640.0)
                // The system's glass is light or dark like the window: the interface is always dark.
                .theme(Some(tauri::Theme::Dark))
                .transparent(desktop_glass_supported())
                .disable_drag_drop_handler()
                .on_navigation(is_own_page);
            // Test builds only: lets the automatic test drive the window.
            #[cfg(all(windows, debug_assertions))]
            let window = match std::env::var("AGENT_CANVAS_DEBUG_PORT") {
                Ok(port) => window.additional_browser_args(&format!("--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --remote-debugging-port={port}")),
                Err(_) => window,
            };
            window.build()?;
            update::check_regularly(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            pty_spawn, pty_write, pty_resize, pty_pause, pty_state, pty_kill, storage_load, storage_save, git_status,
            agent_folders, claude_usage, notify, detect_clis, pick_folder, app_env, set_desktop_glass, open_external,
            update::check_update, update::install_update
        ])
        .build(tauri::generate_context!())
        .expect("Agent Canvas could not start");
    app.run(|app, event| {
        if let tauri::RunEvent::Exit = event {
            app.state::<PtyManager>().kill_all();
        }
    });
}
