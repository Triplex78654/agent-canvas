# Agent Canvas

**English** · [Français](README.fr.md)

[![Tests](https://github.com/Triplex78654/agent-canvas/actions/workflows/ci.yml/badge.svg)](https://github.com/Triplex78654/agent-canvas/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/Triplex78654/agent-canvas)](https://github.com/Triplex78654/agent-canvas/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

An infinite canvas to run **several command-line AIs at the same time** (Claude Code, Codex, Gemini CLI, Antigravity, Ollama, Qwen, Aider, OpenCode…), group them into teams and make them work together.

![Choosing the match mode and writing one mission for two AIs](docs/demo.gif)

The interface is in **English and French** (menu **More > Language**), and follows your system at first launch.

## What it does

- **Consoles**: each card is a real terminal running an AI, or a plain PowerShell.
- **Teams**: send one mission to several AIs and choose how they work:

| Mode | What happens |
|---|---|
| Split | A lead AI divides the mission, each AI does its part, then the results are assembled |
| Relay | The first AI's answer is passed to the second, and so on |
| Match | Every AI does the same task in its own copy of the project. Compare the changes side by side and keep the best |
| Review | One AI codes, another reads the changes, runs the tests and asks for corrections (two rounds at most) |
| Debate, Parallel | The AIs challenge each other, or simply all get the same mission |

- **Project**: pick your project folder. Consoles start there and the panel shows its real git status.
- **Command bar**: type `@` to message one AI, a team or everyone.
- **One folder per AI** (optional): each AI works in its own git worktree. Read its changes, then merge or delete them.
- **Three themes**: black and white glass, see-through glass that blurs your desktop (Windows 11, macOS), or classic.
- **Pick up where you left off**: the canvas is restored at the next start. No AI restarts by itself, and one click resumes the conversation (Claude Code, Codex, OpenCode).
- **Notifications** when an AI has finished or is waiting for you while you do something else.
- **Real usage**: the tokens shown for Claude Code are read from its own session files.

Agent Canvas contains **no AI** and gives no free access to any: it drives the tools already installed on your PC, with **your** accounts and quotas.

## Install

Everything is in the [latest release](https://github.com/Triplex78654/agent-canvas/releases/latest). The app is not code-signed, so each system may warn you the first time.

| System | File | First launch |
|---|---|---|
| Windows | `Agent-Canvas-Setup-x.y.z.exe` | "Windows protected your PC": click **More info**, then **Run anyway** |
| macOS (new) | `…-mac-arm64.dmg` (Apple chip) or `…-mac-x64.dmg` (Intel) | If macOS blocks it: **System Settings > Privacy & Security > Open Anyway** |
| Linux (new) | `….AppImage` or `….deb` | AppImage: make the file executable, then run it |

The Mac and Linux versions pass automatic tests but have not been used much by real people yet: [tell us what breaks](https://github.com/Triplex78654/agent-canvas/issues).

On first launch, a screen shows which AIs are installed and how to add the others.

Updates are downloaded inside the app on Windows and with the Linux AppImage. On a Mac, download the new version by hand.

### Install at least one AI

| AI | Command | Account |
|---|---|---|
| Claude Code | `npm install -g @anthropic-ai/claude-code` | Paid Claude plan or API key |
| Codex | `npm install -g @openai/codex` | ChatGPT plan or API key |
| Gemini CLI | `npm install -g @google/gemini-cli` | Google API key |
| Ollama (local, free) | Installed automatically the first time you start an Ollama console | None |

The `npm` commands need [Node.js](https://nodejs.org) LTS.

## First mission

1. Click **Project** and choose your project folder.
2. Create two consoles (**New console**), choose an AI for each, select both and click **Group**.
3. In the orchestrator, choose a mode, write your mission and start it.
4. In a new folder, some AIs first ask whether you trust it. Answer in the console and the mission continues.

## Read this before using it

- AIs can **read, change and delete files** and run commands in their folder. Some do it without asking in their automatic mode.
- Keep your project under **git**, and never start an AI in a folder that holds passwords or keys.
- In a team, one AI's mistake can be passed to the next. Review the result before accepting it.
- Missions, relays and `@all` messages are sent **only to AIs**, never to a plain shell console, which would run the text as commands.
- A match runs the same task several times, so it uses the quota of every AI in it.

## Reuse the terminal reader

[`agent-terminal-text`](packages/agent-terminal-text) is the part that turns raw terminal output into a clean answer and detects blocked, working or failed CLIs. It has no dependency and can be used in other projects.

## Development

```bash
npm install
npm run dev        # Vite + Electron
npm run build      # type check + interface build
npm test           # unit tests
npm run test:desktop  # drives the real app
npm run dist:win   # installer in release/ (also dist:linux, dist:mac)
```

### Rust version (preview)

`src-tauri/` holds the same app with its engine rewritten in Rust (Tauri): the installer is about 3 MB instead of 130 MB. Test builds are published as [pre-releases](https://github.com/Triplex78654/agent-canvas/releases) and update themselves inside the app. Building it needs [Rust](https://rustup.rs).

```bash
npm run rust:dev
npm run test:rust
npm run rust:build
```

Built with Electron, Rust (Tauri), React, TypeScript, Vite, Tailwind, React Flow, xterm.js and node-pty. Bugs and ideas: [open an issue](https://github.com/Triplex78654/agent-canvas/issues).

## License

[MIT](LICENSE)
