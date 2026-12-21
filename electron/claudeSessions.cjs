/** Claude Code keeps each conversation in ~/.claude/projects/<folder>/<id>.jsonl: used to resume it and count its tokens. */
const fs = require('fs');
const os = require('os');
const path = require('path');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function findClaudeSession(id, root = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects')) {
  if (!UUID_RE.test(String(id))) return null;
  try {
    for (const dir of fs.readdirSync(root)) {
      const file = path.join(root, dir, `${id}.jsonl`);
      if (fs.existsSync(file)) return file;
    }
  } catch (_) {}
  return null;
}

/** Real tokens written by Claude Code. A streamed message is logged several times: only its last line counts. */
function sumUsage(jsonl) {
  const byMessage = new Map();
  for (const line of jsonl.split('\n')) {
    if (!line.includes('"usage"')) continue;
    try {
      const { message } = JSON.parse(line);
      if (message?.usage && message.id) byMessage.set(message.id, message.usage);
    } catch (_) {}
  }
  const total = { messages: byMessage.size, input: 0, output: 0, cached: 0 };
  for (const u of byMessage.values()) {
    total.input += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0);
    total.output += u.output_tokens || 0;
    total.cached += u.cache_read_input_tokens || 0;
  }
  return total;
}

function readClaudeUsage(id, root) {
  const file = findClaudeSession(id, root);
  if (!file) return null;
  try {
    if (fs.statSync(file).size > 200 * 1024 * 1024) return null;
    return sumUsage(fs.readFileSync(file, 'utf8'));
  } catch (_) {
    return null;
  }
}

/** Command that starts an AI, continuing its last conversation when asked. */
function sessionCommand(commandType, { sessionId, resume } = {}, root) {
  if (commandType === 'claude' && UUID_RE.test(String(sessionId))) {
    return findClaudeSession(sessionId, root) ? `claude --resume ${sessionId}` : `claude --session-id ${sessionId}`;
  }
  if (resume && commandType === 'codex') return 'codex resume --last';
  if (resume && commandType === 'opencode') return 'opencode --continue';
  return null;
}

module.exports = { findClaudeSession, sumUsage, readClaudeUsage, sessionCommand };
