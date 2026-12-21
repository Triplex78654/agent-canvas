//! The command-line AIs the app can start, and the shell line that starts each of them.
use std::env;
use std::path::{Path, PathBuf};

pub struct Agent {
    pub id: &'static str,
    pub binary: &'static str,
    pub cmd: &'static str,
    pub install_hint: &'static str,
    pub title: &'static str,
    pub auto_install: bool,
}

const fn agent(id: &'static str, binary: &'static str, cmd: &'static str, install_hint: &'static str, title: &'static str, auto_install: bool) -> Agent {
    Agent { id, binary, cmd, install_hint, title, auto_install }
}

pub const AGENTS: &[Agent] = &[
    agent("agy", "agy", "agy --model gemini-4-argon-medium", "agy install", "Google Antigravity CLI (Gemini 4 Argon)", false),
    agent("claude", "claude", "claude", "npm install -g @anthropic-ai/claude-code", "Claude Code CLI", false),
    agent("codex", "codex", "codex", "npm install -g @openai/codex", "OpenAI Codex CLI", false),
    agent("gemini", "gemini", "gemini", "npm install -g @google/gemini-cli", "Google Gemini CLI (clé API requise)", false),
    agent("qwen", "qwen", "qwen", "npm install -g @qwen-code/qwen-code", "Qwen Code CLI", false),
    agent("ollama", "ollama", "ollama run qwen2.5-coder", "winget install Ollama.Ollama", "Ollama Local AI (100% Gratuit & Hors-ligne)", true),
    agent("kimi", "kimi", "kimi", "pip install kimi-cli", "Kimi K2 CLI (Moonshot AI)", false),
    agent("deepseek", "ollama", "ollama run deepseek-r1", "winget install Ollama.Ollama", "DeepSeek R1 Local via Ollama (100% Gratuit)", true),
    agent("aider", "aider", "aider", "python -m pip install aider-install && aider-install", "Aider AI Pair Programmer", false),
    agent("opencode", "opencode", "opencode", "npm install -g opencode-ai", "OpenCode CLI", false),
];

pub fn find(id: &str) -> Option<&'static Agent> {
    AGENTS.iter().find(|a| a.id == id)
}

pub fn is_known(id: &str) -> bool {
    id == "shell" || find(id).is_some()
}

/// PATH for the terminals: folders of user-level installs are not always in the app's own PATH.
pub fn enriched_path() -> String {
    let home = dirs::home_dir().unwrap_or_default();
    let mut paths: Vec<PathBuf> = if cfg!(windows) {
        [r".local\bin", r"AppData\Local\Programs\Ollama", r"AppData\Roaming\npm", r"AppData\Local\nodejs"].iter().map(|p| home.join(p)).collect()
    } else {
        vec![home.join(".local/bin"), "/usr/local/bin".into(), "/opt/homebrew/bin".into()]
    };
    if let Some(current) = env::var_os("PATH") {
        paths.extend(env::split_paths(&current));
    }
    env::join_paths(paths).map(|p| p.to_string_lossy().into_owned()).unwrap_or_default()
}

pub fn locate(binary: &str, path: &str) -> Option<PathBuf> {
    let extensions: &[&str] = if cfg!(windows) { &[".exe", ".cmd", ".bat"] } else { &[""] };
    env::split_paths(path)
        .filter(|dir| dir.is_absolute())
        .flat_map(|dir| extensions.iter().map(move |ext| dir.join(format!("{binary}{ext}"))))
        .find(|file: &PathBuf| Path::is_file(file))
}

/// Printed by the shell as soon as the AI ends. Recognising the shell prompt is not enough: with a customised
/// prompt, a closed AI went unnoticed and the next mission would have been run as system commands.
/// Assembled at run time, so the echo of the typed command never matches.
pub const EXIT_MARKER: &str = "[Agent Canvas] Terminal";

pub fn with_exit_marker(command: &str, windows: bool) -> String {
    if windows {
        format!(r#"try {{ {command} }} finally {{ [Console]::WriteLine("[Agent Canvas] Term" + "inal") }}"#)
    } else {
        format!(r#"{command}; printf "\n[Agent Canvas] Term%s\n" "inal""#)
    }
}

/// Printed once an automatic install is over (also assembled at run time by the shell).
pub const INSTALL_FINISHED: [&str; 4] =
    ["Ollama est installé", "Installation d'Ollama impossible", "Ollama is installed", "Ollama could not be installed"];

fn ollama_line(run: &str, windows: bool) -> String {
    if windows {
        return format!(
            "if (Get-Command ollama -ErrorAction SilentlyContinue) {{ {run} }} else {{ \
             Write-Host 'Ollama n''est pas encore installé : installation automatique (gratuit, officiel)...' -ForegroundColor Yellow; \
             if (Get-Command winget -ErrorAction SilentlyContinue) {{ winget install --id Ollama.Ollama -e --silent --accept-package-agreements --accept-source-agreements }}; \
             if (Get-Command ollama -ErrorAction SilentlyContinue) {{ Write-Host ('Ollama est ' + 'installé. Le modèle se télécharge (quelques Go)...') -ForegroundColor Green; \
             try {{ Invoke-RestMethod http://127.0.0.1:11434/api/version -TimeoutSec 2 | Out-Null }} catch {{ Start-Process ollama -ArgumentList 'serve' -WindowStyle Hidden; Start-Sleep -Seconds 3 }}; {run} }} \
             else {{ Write-Host ('Installation d''Ollama ' + 'impossible ici. Installe-le depuis https://ollama.com/download puis relance la console.') -ForegroundColor Red }} }}"
        );
    }
    let installer = if cfg!(target_os = "macos") {
        "if command -v brew >/dev/null 2>&1; then brew install ollama; fi"
    } else {
        "curl -fsSL https://ollama.com/install.sh | sh"
    };
    format!(
        r#"if command -v ollama >/dev/null 2>&1; then {run}; else echo "Ollama n'est pas encore installé : installation automatique (gratuit, officiel)..."; {installer}; if command -v ollama >/dev/null 2>&1; then printf "Ollama est %s\n" "installé. Le modèle se télécharge (quelques Go)..."; (curl -s http://127.0.0.1:11434/api/version >/dev/null 2>&1 || (ollama serve >/dev/null 2>&1 &)); sleep 3; {run}; else printf "Installation d'Ollama %s\n" "impossible ici. Installe-le depuis https://ollama.com/download puis relance la console."; fi; fi"#
    )
}

/// The line typed in the shell: the user's own command, or the AI when it is installed, or how to install it.
pub fn startup_line(id: &str, custom: &str, session: Option<&str>, windows: bool) -> Option<String> {
    let custom = custom.trim();
    if !custom.is_empty() {
        return Some(custom.to_string());
    }
    let a = find(id)?;
    if a.auto_install {
        return Some(ollama_line(a.cmd, windows));
    }
    let cmd = session.unwrap_or(a.cmd);
    Some(if windows {
        format!(
            "if (Get-Command {} -ErrorAction SilentlyContinue) {{ {} }} else {{ Write-Host '{} : pas encore installé.' -ForegroundColor Yellow; Write-Host 'Pour l''installer : {}' }}",
            a.binary, cmd, a.title, a.install_hint
        )
    } else {
        format!(
            "if command -v {} >/dev/null 2>&1; then {}; else printf '%s\\n' '{} : pas encore installé.' 'Installation : {}'; fi",
            a.binary, cmd, a.title, a.install_hint
        )
    })
}

/// What the app itself prints in the console, in English.
const CONSOLE_EN: &[(&str, &str)] = &[
    ("Ollama n''est pas encore installé : installation automatique (gratuit, officiel)", "Ollama is not installed yet: installing it now (free, official)"),
    ("Ollama n'est pas encore installé : installation automatique (gratuit, officiel)", "Ollama is not installed yet: installing it now (free, official)"),
    ("Ollama est ", "Ollama is "),
    ("installé. Le modèle se télécharge (quelques Go)", "installed. The model is downloading (a few GB)"),
    ("Installation d''Ollama ", "Ollama could not be "),
    ("Installation d'Ollama ", "Ollama could not be "),
    ("impossible ici. Installe-le depuis https://ollama.com/download puis relance la console.", "installed here. Install it from https://ollama.com/download, then restart the console."),
    (" : pas encore installé.", " is not installed yet."),
    ("Pour l''installer : ", "To install it: "),
    ("Installation : ", "To install it: "),
    ("(clé API requise)", "(API key needed)"),
];

pub fn in_english(line: String) -> String {
    CONSOLE_EN.iter().fold(line, |l, (fr, en)| l.replace(fr, en))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_typed_line_never_contains_the_markers() {
        for a in AGENTS {
            for windows in [true, false] {
                let line = with_exit_marker(&startup_line(a.id, "", None, windows).unwrap(), windows);
                assert!(!line.contains(EXIT_MARKER));
                assert!(INSTALL_FINISHED.iter().all(|m| !line.contains(m)), "{line}");
                assert!(!line.contains('\n'));
                let english = in_english(line);
                assert!(INSTALL_FINISHED.iter().all(|m| !english.contains(m)), "{english}");
                assert!(!english.contains("nstallé"), "{english}");
            }
        }
        assert_eq!(startup_line("claude", "  claude --resume ", None, true).unwrap(), "claude --resume");
        assert!(startup_line("shell", "", None, true).is_none());
    }
}
