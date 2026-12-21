# Contributing to Agent Canvas

Issues and pull requests are welcome in **English or French**.

## Setup

You need Node.js 22 and git. The app runs on Windows, macOS and Linux.

```bash
git clone https://github.com/Triplex78654/agent-canvas
cd agent-canvas
npm install
npm run dev:vite   # interface only, http://localhost:5173
npm run dev        # full app with real terminals
npm test
```

## Where things are

| Folder | Content |
|---|---|
| `src/App.tsx` | The canvas |
| `src/hooks/useTeamActions.ts` | Team modes: split, relay, match, review, debate, parallel |
| `src/services/teamCollabBus.ts` | Task splitting, relay prompts, messages between AIs |
| `src/lib/` | Small pure functions, each with a test |
| `src/i18n/` | Texts: `t('texte français')` in the code, English in `en.ts`. A test fails when a translation is missing |
| `packages/agent-terminal-text/` | Reading CLI output, usable on its own |
| `electron/` | Window, terminals, separate folders, updates |
| `tests/desktop/` | Drives the real app from start to finish |

## Pull requests

1. For anything bigger than a small fix, open an issue first.
2. Keep one subject per pull request.
3. Run `npm run build` and `npm test`. Add a test when you fix a bug in `src/lib` or `packages`.
4. Say how you checked it, with a screenshot for interface changes.

AI-assisted code is fine if you have read it, understood it and tested it.

## Two rules that must not be broken

- Automatic text is never sent to a plain shell console.
- No key, token or personal path in code, logs, tests or screenshots.

Security problem? Do not open a public issue: use **Security > Report a vulnerability** on GitHub.
