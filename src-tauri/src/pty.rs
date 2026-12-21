//! Real terminals: one shell per console, in which the AI is started.
use crate::agents;
use portable_pty::{native_pty_system, ChildKiller, CommandBuilder, MasterPty, PtySize};
use regex::Regex;
use serde::Serialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::Path;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, LazyLock, Mutex};
use std::thread;
use std::time::{Duration, Instant};

const MAX_HISTORY: usize = 64 * 1024;
const MAX_PAUSED: usize = 256 * 1024;

static ESCAPES: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"\x1B\][^\x07\x1B]*(?:\x07|\x1B\\)?|\x1B\[[0-?]*[ -/]*[@-~]|\x1B[@-Z\\-_]").unwrap());
static CLI_PROMPT: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)^(?:❯|›|>|\$|#|%|>>>?)$|^(?:PS\s+.{1,180}|[A-Z]:\\[^\r\n]{0,180})>$|(?:\((?:y|yes)/(?:n|no)\)|\[(?:y|yes)/(?:n|no)\])$").unwrap()
});
static SHELL_PROMPT: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^(?:PS\s+\S[^\r\n]{0,180}>|[A-Za-z]:\\[^\r\n<>|]{0,180}>|[\w.-]+@[\w.-]+[:\s][^\r\n]{0,180}[$%#]|bash-\d[\d.]*[$#])$").unwrap()
});

pub fn strip_ansi(text: &str) -> String {
    ESCAPES.replace_all(text, "").replace('\r', "\n")
}

/// Keeps the end of a buffer without cutting a character in two.
fn push_capped(buffer: &mut String, text: &str, max: usize) {
    buffer.push_str(text);
    if buffer.len() > max {
        let mut start = buffer.len() - max;
        while !buffer.is_char_boundary(start) {
            start += 1;
        }
        buffer.drain(..start);
    }
}

/// Terminal output arrives in arbitrary pieces: a character split between two reads waits for its end.
fn take_utf8(pending: &mut Vec<u8>) -> String {
    let keep = match std::str::from_utf8(pending) {
        Ok(_) => 0,
        Err(e) if e.error_len().is_none() => pending.len() - e.valid_up_to(),
        Err(_) => 0,
    };
    let ready: Vec<u8> = pending.drain(..pending.len() - keep).collect();
    String::from_utf8_lossy(&ready).into_owned()
}

pub type Emit = Arc<dyn Fn(&str, Value) + Send + Sync>;

struct Session {
    serial: u64,
    command_type: String,
    master: Box<dyn MasterPty + Send>,
    writer: Arc<Mutex<Box<dyn Write + Send>>>,
    killer: Box<dyn ChildKiller + Send + Sync>,
    status: &'static str,
    recent: String,
    history: String,
    held: String,
    paused: bool,
    installing: bool,
    exited: bool,
    started_at: Option<Instant>,
    size: (u16, u16),
}

impl Session {
    /// The AI has closed (or is not installed): anything typed now would be run by the system shell.
    fn at_shell_prompt(&self) -> bool {
        let Some(started) = self.started_at else { return false };
        if self.command_type == "shell" {
            return false;
        }
        if self.exited {
            return true;
        }
        // Right after launch the shell still redraws its own prompt while echoing the command.
        if started.elapsed() < Duration::from_millis(1500) {
            return false;
        }
        let text = strip_ansi(&self.recent);
        let last = text.lines().rev().map(str::trim).find(|l| !l.is_empty()).unwrap_or("");
        SHELL_PROMPT.is_match(last)
    }
}

#[derive(Clone)]
pub struct PtyManager {
    sessions: Arc<Mutex<HashMap<String, Session>>>,
    emit: Emit,
    serial: Arc<AtomicU64>,
}

pub struct SpawnRequest<'a> {
    pub command_type: &'a str,
    pub custom_command: &'a str,
    /// Replaces the AI's usual command: resumes or names its conversation.
    pub session_command: Option<String>,
    pub cwd: &'a Path,
    pub cols: u16,
    pub rows: u16,
    pub replay_history: bool,
    pub english: bool,
}

#[derive(Serialize, Default, Debug)]
#[serde(rename_all = "camelCase")]
pub struct SessionState {
    pub exists: bool,
    pub at_shell_prompt: bool,
    pub installing: bool,
    pub status: Option<&'static str>,
    pub mode: Option<&'static str>,
}

impl PtyManager {
    pub fn new(emit: Emit) -> Self {
        Self { sessions: Arc::default(), emit, serial: Arc::default() }
    }

    fn set_status(&self, session: &mut Session, id: &str, status: &'static str) {
        if session.status != status {
            session.status = status;
            (self.emit)("pty:status", json!({ "id": id, "status": status }));
        }
    }

    /// Starts a console, or returns true when a live one is reused.
    pub fn spawn(&self, id: &str, req: SpawnRequest) -> Result<bool, String> {
        {
            let sessions = self.sessions.lock().unwrap();
            if let Some(s) = sessions.get(id) {
                // A closed AI is started again instead of typing into the bare shell.
                if s.command_type == req.command_type && !s.at_shell_prompt() {
                    if req.replay_history && !s.history.is_empty() {
                        (self.emit)("pty:data", json!({ "id": id, "data": s.history, "replay": true }));
                    }
                    drop(sessions);
                    self.resize(id, req.cols, req.rows);
                    return Ok(true);
                }
            }
        }
        self.kill(id);

        let size = PtySize { rows: req.rows, cols: req.cols, pixel_width: 0, pixel_height: 0 };
        let pair = native_pty_system().openpty(size).map_err(|e| e.to_string())?;
        let path = agents::enriched_path();
        let mut cmd = if cfg!(windows) {
            let mut c = CommandBuilder::new("powershell.exe");
            c.arg("-NoLogo");
            c
        } else {
            let fallback = if cfg!(target_os = "macos") { "/bin/zsh" } else { "/bin/bash" };
            let mut c = CommandBuilder::new(std::env::var("SHELL").unwrap_or_else(|_| fallback.into()));
            c.arg("-l");
            c
        };
        cmd.cwd(req.cwd);
        cmd.env("PATH", &path);
        cmd.env("TERM", "xterm-256color");
        cmd.env("COLORTERM", "truecolor");
        cmd.env("FORCE_COLOR", "3");
        let mut child = pair.slave.spawn_command(cmd).map_err(|e| e.to_string())?;
        drop(pair.slave);
        let mut reader = pair.master.try_clone_reader().map_err(|e| e.to_string())?;
        let writer = Arc::new(Mutex::new(pair.master.take_writer().map_err(|e| e.to_string())?));

        let startup = agents::startup_line(req.command_type, req.custom_command, req.session_command.as_deref(), cfg!(windows))
            .map(|line| if req.english && req.custom_command.trim().is_empty() { agents::in_english(line) } else { line });
        let installing = req.custom_command.trim().is_empty()
            && agents::find(req.command_type).is_some_and(|a| a.auto_install && agents::locate(a.binary, &path).is_none());
        let serial = self.serial.fetch_add(1, Ordering::Relaxed) + 1;
        let mut session = Session {
            serial,
            command_type: req.command_type.to_string(),
            master: pair.master,
            writer: writer.clone(),
            killer: child.clone_killer(),
            status: "idle",
            recent: String::new(),
            history: String::new(),
            held: String::new(),
            paused: false,
            installing,
            exited: false,
            started_at: None,
            size: (req.cols, req.rows),
        };
        self.set_status(&mut session, id, "running");
        self.sessions.lock().unwrap().insert(id.to_string(), session);

        let (me, key) = (self.clone(), id.to_string());
        thread::spawn(move || {
            let mut chunk = [0u8; 16 * 1024];
            let mut pending = Vec::new();
            while let Ok(n) = reader.read(&mut chunk) {
                if n == 0 {
                    break;
                }
                pending.extend_from_slice(&chunk[..n]);
                let text = take_utf8(&mut pending);
                if !text.is_empty() && !me.on_output(&key, serial, text) {
                    break;
                }
            }
        });
        let (me, key) = (self.clone(), id.to_string());
        thread::spawn(move || {
            let code = child.wait().map(|s| s.exit_code()).unwrap_or(1);
            me.on_exit(&key, serial, code);
        });
        if let Some(line) = startup {
            let line = if req.command_type == "shell" { line } else { agents::with_exit_marker(&line, cfg!(windows)) };
            let (me, key) = (self.clone(), id.to_string());
            thread::spawn(move || {
                thread::sleep(Duration::from_millis(350));
                if let Some(s) = me.sessions.lock().unwrap().get_mut(&key).filter(|s| s.serial == serial) {
                    s.started_at = Some(Instant::now());
                    s.recent.clear();
                }
                let _ = writer.lock().unwrap().write_all(format!("{line}{}", if cfg!(windows) { "\r\n" } else { "\n" }).as_bytes());
            });
        }
        Ok(false)
    }

    /// Returns false when the console was closed or replaced meanwhile.
    fn on_output(&self, id: &str, serial: u64, mut text: String) -> bool {
        let mut sessions = self.sessions.lock().unwrap();
        let Some(s) = sessions.get_mut(id).filter(|s| s.serial == serial) else { return false };
        // Windows asks where the cursor is before showing anything: answered here, so that a console
        // also starts when its window is not on screen yet.
        if cfg!(windows) && s.history.is_empty() && text.contains("\x1b[6n") {
            let _ = s.writer.lock().unwrap().write_all(b"\x1b[1;1R");
            text = text.replacen("\x1b[6n", "", 1);
        }
        push_capped(&mut s.history, &text, MAX_HISTORY);
        let mut from = s.history.len().saturating_sub(4096);
        while !s.history.is_char_boundary(from) {
            from += 1;
        }
        let tail = strip_ansi(&s.history[from..]);
        if tail.contains(agents::EXIT_MARKER) {
            s.exited = true;
        }
        if s.installing && agents::INSTALL_FINISHED.iter().any(|m| tail.contains(m)) {
            s.installing = false;
        }
        if s.paused {
            push_capped(&mut s.held, &text, MAX_PAUSED);
            return true;
        }
        (self.emit)("pty:data", json!({ "id": id, "data": text }));
        self.infer_status(s, id, &text);
        true
    }

    fn infer_status(&self, s: &mut Session, id: &str, text: &str) {
        push_capped(&mut s.recent, text, 2400);
        let plain = strip_ansi(&s.recent);
        let last = plain.rsplit('\n').next().unwrap_or("").trim();
        if CLI_PROMPT.is_match(last) && s.status != "waiting" {
            self.set_status(s, id, "waiting");
            (self.emit)("pty:prompt", json!({ "id": id }));
        }
    }

    fn on_exit(&self, id: &str, serial: u64, code: u32) {
        // The last lines are often read just after the process has ended.
        thread::sleep(Duration::from_millis(150));
        let mut sessions = self.sessions.lock().unwrap();
        if !sessions.get(id).is_some_and(|s| s.serial == serial) {
            return;
        }
        sessions.remove(id);
        (self.emit)("pty:exit", json!({ "id": id, "exitCode": code }));
        (self.emit)("pty:status", json!({ "id": id, "status": if code == 0 { "idle" } else { "error" } }));
    }

    pub fn write(&self, id: &str, data: &str) {
        let writer = {
            let mut sessions = self.sessions.lock().unwrap();
            let Some(s) = sessions.get_mut(id).filter(|s| !s.paused) else { return };
            if data.contains(['\r', '\n']) {
                s.recent.clear();
                self.set_status(s, id, "running");
            }
            s.writer.clone()
        };
        // Outside the lock: a full terminal must never freeze the other consoles.
        let mut writer = writer.lock().unwrap();
        let _ = writer.write_all(data.as_bytes()).and_then(|_| writer.flush());
    }

    pub fn resize(&self, id: &str, cols: u16, rows: u16) {
        let size = (cols.max(20), rows.max(5));
        if let Some(s) = self.sessions.lock().unwrap().get_mut(id) {
            // Windows repaints the whole screen on every resize, even to the same size.
            if s.size != size && s.master.resize(PtySize { cols: size.0, rows: size.1, pixel_width: 0, pixel_height: 0 }).is_ok() {
                s.size = size;
            }
        }
    }

    pub fn set_paused(&self, id: &str, paused: bool) -> bool {
        let mut sessions = self.sessions.lock().unwrap();
        let Some(s) = sessions.get_mut(id) else { return false };
        s.paused = paused;
        self.set_status(s, id, if paused { "waiting" } else { "running" });
        if !paused && !s.held.is_empty() {
            let held = std::mem::take(&mut s.held);
            (self.emit)("pty:data", json!({ "id": id, "data": held }));
            s.recent.clear();
            self.infer_status(s, id, &held);
        }
        paused
    }

    pub fn state(&self, id: &str) -> SessionState {
        match self.sessions.lock().unwrap().get(id) {
            Some(s) => SessionState {
                exists: true,
                at_shell_prompt: !s.installing && s.at_shell_prompt(),
                installing: s.installing,
                status: Some(s.status),
                mode: Some("rust-pty"),
            },
            None => SessionState::default(),
        }
    }

    pub fn kill(&self, id: &str) {
        // Removed first, so the last events of the dying process are ignored.
        let session = self.sessions.lock().unwrap().remove(id);
        if let Some(mut s) = session {
            let _ = s.killer.kill();
        }
    }

    pub fn kill_all(&self) {
        let ids: Vec<String> = self.sessions.lock().unwrap().keys().cloned().collect();
        ids.iter().for_each(|id| self.kill(id));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_split_character_waits_for_its_end() {
        let bytes = "é❯".as_bytes();
        let mut pending = bytes[..4].to_vec();
        assert_eq!(take_utf8(&mut pending), "é");
        pending.extend_from_slice(&bytes[4..]);
        assert_eq!(take_utf8(&mut pending), "❯");
        let mut invalid = vec![b'a', 0xff, b'b'];
        assert_eq!(take_utf8(&mut invalid), "a\u{fffd}b");
    }

    #[test]
    fn tells_a_shell_prompt_from_an_ai_prompt() {
        for p in [r"PS C:\Users\pote\projet>", r"C:\Users\pote>", "pote@pc:~/projet$"] {
            assert!(SHELL_PROMPT.is_match(p), "{p}");
        }
        for p in [">>>", ">", "❯", "Voici la réponse : utilise a > b"] {
            assert!(!SHELL_PROMPT.is_match(p), "{p}");
        }
        assert!(CLI_PROMPT.is_match("❯") && CLI_PROMPT.is_match("Continue? (y/n)"));
    }

    fn wait(what: &str, mut check: impl FnMut() -> bool) {
        let end = Instant::now() + Duration::from_secs(40);
        while !check() {
            assert!(Instant::now() < end, "timeout: {what}");
            thread::sleep(Duration::from_millis(100));
        }
    }

    /// Real shell (PowerShell on Windows): the AI runs, closes, and its console is never taken for a live AI.
    #[test]
    fn notices_a_closed_ai_in_a_real_terminal() {
        let seen = Arc::new(Mutex::new(String::new()));
        let log = seen.clone();
        let pty = PtyManager::new(Arc::new(move |channel, payload| {
            if channel == "pty:data" {
                log.lock().unwrap().push_str(payload["data"].as_str().unwrap());
            }
        }));
        let dir = tempfile::tempdir().unwrap();
        let sleep = if cfg!(windows) { "Start-Sleep -Seconds 4" } else { "sleep 4" };
        let custom = format!("echo hello-$(1+1 -as [string]); {sleep}");
        let custom = if cfg!(windows) { custom } else { format!("echo hello-$((1+1)); {sleep}") };
        let request = || SpawnRequest { command_type: "claude", custom_command: &custom, session_command: None, cwd: dir.path(), cols: 100, rows: 30, replay_history: false, english: false };
        assert!(!pty.spawn("a", request()).unwrap());
        wait("output", || strip_ansi(&seen.lock().unwrap()).contains("hello-2"));
        assert!(!pty.state("a").at_shell_prompt);
        assert!(pty.spawn("a", request()).unwrap(), "a live AI is reused");
        wait("closed AI", || pty.state("a").at_shell_prompt);
        assert!(!pty.spawn("a", request()).unwrap(), "a closed AI is started again");
        pty.kill_all();
        assert!(!pty.state("a").exists);
    }
}
