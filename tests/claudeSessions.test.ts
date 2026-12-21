import { describe, expect, it } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';

const require = createRequire(import.meta.url);
const { readClaudeUsage, sessionCommand } = require('../electron/claudeSessions.cjs');
const { buildSmartStartupCommand } = require('../electron/ptyManager.cjs');
const ID = '0b9f5c1e-6a3d-4a52-9f8e-2f1c5d7a9b10';

describe('Claude conversations', () => {
  it('starts a new conversation, then resumes it and counts each message once', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-canvas-claude-'));
    expect(sessionCommand('claude', { sessionId: ID }, root)).toBe(`claude --session-id ${ID}`);
    fs.mkdirSync(path.join(root, 'project'));
    const line = (id: string, output: number) =>
      JSON.stringify({ message: { id, usage: { input_tokens: 10, cache_creation_input_tokens: 5, cache_read_input_tokens: 100, output_tokens: output } } });
    fs.writeFileSync(path.join(root, 'project', `${ID}.jsonl`), [line('a', 1), line('a', 20), 'not json "usage"', line('b', 30)].join('\n'));
    expect(sessionCommand('claude', { sessionId: ID }, root)).toBe(`claude --resume ${ID}`);
    expect(readClaudeUsage(ID, root)).toEqual({ messages: 2, input: 30, output: 50, cached: 200 });
    fs.rmSync(root, { recursive: true });
  });

  it('never lets anything but an identifier reach the command', () => {
    expect(sessionCommand('claude', { sessionId: 'x; rm -rf /' })).toBeNull();
    expect(buildSmartStartupCommand('claude', '', { sessionId: '$(evil)' })).not.toContain('evil');
    expect(buildSmartStartupCommand('codex', '', { resume: true })).toContain('codex resume --last');
    expect(buildSmartStartupCommand('claude', 'claude --model opus', { sessionId: ID })).toBe('claude --model opus');
  });
});
