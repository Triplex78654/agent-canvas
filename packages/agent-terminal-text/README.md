# agent-terminal-text

Read what AI coding CLIs print in a terminal. Extracted from [Agent Canvas](https://github.com/Triplex78654/agent-canvas). No dependency.

```bash
npm install agent-terminal-text
```

```js
import { extractReply, detectScreenState, toSingleLine } from 'agent-terminal-text';

// Raw PTY output + the prompt you typed → the answer only
extractReply(rawOutput, prompt); // { text: 'Canberra is…', failure: null }

// From the text currently visible on screen
detectScreenState(screen); // 'blocked' | 'downloading' | 'working' | 'idle'

// Interactive CLIs submit at each newline, so flatten prompts first
pty.write(toSingleLine(prompt) + '\r');
```

| Function | Purpose |
|---|---|
| `extractReply(raw, prompt)` | Removes escape codes, the echoed prompt, boxes and hints. `failure` is `no-credits`, `auth`, `rate-limit`, `api-error` or `null` |
| `detectScreenState(screen)` | Is the CLI waiting for you, downloading a model, working or idle? |
| `detectFailure(reply)` | Tells an account or API error from a real answer |
| `stripAnsi(text)` | Like other strippers, but keeps the spaces that Codex and Windows ConPTY draw with cursor moves |
| `stripEchoedPrompt`, `cleanReplyText`, `toSingleLine` | The individual steps |

Detection relies on English text patterns seen in Claude Code, Codex, Gemini CLI and Ollama. A CLI update can change them. If your CLI has a structured output mode, prefer it.

MIT
