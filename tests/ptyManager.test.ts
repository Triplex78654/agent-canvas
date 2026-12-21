import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'module';
import os from 'os';
import fs from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);
const { PtyManager, resolveWorkingDirectory, looksLikeShellPrompt, buildSmartStartupCommand, isBinaryOnPath, withExitMarker } = require('../electron/ptyManager.cjs');

/** Minimal stand-in for node-pty: lets a test push output and see writes/resizes. */
function makeFakePty() {
  const procs: any[] = [];
  return {
    procs,
    spawn: () => {
      const p: any = { writes: [] as string[], resizes: [] as number[][], killed: false };
      p.onData = (cb: (d: string) => void) => (p.emitData = cb);
      p.onExit = (cb: (e: { exitCode: number }) => void) => (p.emitExit = cb);
      p.write = (d: string) => p.writes.push(d);
      p.resize = (c: number, r: number) => p.resizes.push([c, r]);
      p.kill = () => (p.killed = true);
      procs.push(p);
      return p;
    },
  };
}

describe('PtyManager', () => {
  let sent: [string, any][];
  let fake: ReturnType<typeof makeFakePty>;
  let mgr: any;
  beforeEach(() => {
    vi.useFakeTimers();
    sent = [];
    fake = makeFakePty();
    mgr = new PtyManager((ch: string, payload: any) => sent.push([ch, payload]), { ptyBackend: fake });
  });
  afterEach(() => vi.useRealTimers());
  const dataEvents = () => sent.filter(([ch]) => ch === 'pty:data').map(([, p]) => p);

  it('forwards output and detects a CLI prompt as "waiting"', () => {
    mgr.spawnSession('c1', { commandType: 'shell' });
    fake.procs[0].emitData('Rome\r\n❯');
    expect(dataEvents().map((p) => p.data)).toContain('Rome\r\n❯');
    expect(sent).toContainEqual(['pty:status', { id: 'c1', status: 'waiting' }]);
  });

  it('replays history only when asked, flagged as replay', () => {
    mgr.spawnSession('c1', { commandType: 'shell' });
    fake.procs[0].emitData('ancien');
    sent = [];
    mgr.spawnSession('c1', { commandType: 'shell' });
    vi.advanceTimersByTime(100);
    expect(dataEvents()).toEqual([]);
    mgr.spawnSession('c1', { commandType: 'shell', replayHistory: true });
    vi.advanceTimersByTime(100);
    expect(dataEvents()).toEqual([{ id: 'c1', data: 'ancien', replay: true }]);
  });

  it('ignores events from a killed process that was replaced', () => {
    mgr.spawnSession('c1', { commandType: 'shell' });
    mgr.spawnSession('c1', { commandType: 'shell', forceRestart: true });
    const [old, current] = fake.procs;
    expect(old.killed).toBe(true);
    sent = [];
    old.emitData('fantôme');
    old.emitExit({ exitCode: 1 });
    expect(sent).toEqual([]);
    expect(mgr.sessions.has('c1')).toBe(true);
    current.emitData('ok');
    expect(dataEvents()).toEqual([{ id: 'c1', data: 'ok' }]);
  });

  it('knows the AI has exited even behind a customised shell prompt', () => {
    mgr.spawnSession('c1', { commandType: 'claude' });
    vi.advanceTimersByTime(400);
    const typed = fake.procs[0].writes[0];
    fake.procs[0].emitData(typed); // the shell echoes the command: not an exit
    vi.advanceTimersByTime(2000);
    expect(mgr.getSessionState('c1').atShellPrompt).toBe(false);
    fake.procs[0].emitData('\r\n[Agent Canvas] Retour au terminal\r\n~/projet main ❯ ');
    expect(mgr.getSessionState('c1').atShellPrompt).toBe(true);
    // The next mission relaunches the AI instead of typing into the shell.
    expect(mgr.spawnSession('c1', { commandType: 'claude' }).reused).toBeUndefined();
  });

  it('never prints the exit marker as such in the typed command', () => {
    for (const win of [true, false]) expect(withExitMarker('claude', win)).not.toContain('Retour au terminal');
  });

  it('buffers output while paused and flushes it on resume', () => {
    mgr.spawnSession('c1', { commandType: 'shell' });
    mgr.setPaused('c1', true);
    fake.procs[0].emitData('pendant la pause');
    expect(dataEvents()).toEqual([]);
    expect(mgr.writeToSession('c1', 'x')).toBe(false);
    mgr.setPaused('c1', false);
    expect(dataEvents()).toEqual([{ id: 'c1', data: 'pendant la pause' }]);
  });

  it('skips same-size resizes (ConPTY would repaint old text)', () => {
    mgr.spawnSession('c1', { commandType: 'shell', cols: 100, rows: 30 });
    mgr.resizeSession('c1', 100, 30);
    mgr.resizeSession('c1', 120, 30);
    expect(fake.procs[0].resizes).toEqual([[120, 30]]);
  });
});

describe('CLI exited back to the system shell', () => {
  let fake: ReturnType<typeof makeFakePty>;
  let mgr: any;
  beforeEach(() => {
    vi.useFakeTimers();
    fake = makeFakePty();
    mgr = new PtyManager(() => {}, { ptyBackend: fake });
  });
  afterEach(() => vi.useRealTimers());

  const launch = (commandType: string) => {
    mgr.spawnSession('c1', { commandType });
    fake.procs[0].emitData('PS C:\\Users\\pote> ');
    vi.advanceTimersByTime(400); // startup command typed
    vi.advanceTimersByTime(2000); // grace period
  };

  it('relaunches the AI instead of reusing a console that fell back to PowerShell', () => {
    // Ollama already installed: a fake executable on the PATH.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ollama-'));
    fs.writeFileSync(path.join(dir, 'ollama'), '');
    const savedPath = process.env.PATH;
    process.env.PATH = `${dir}${path.delimiter}${savedPath}`;
    try {
      launch('ollama');
    } finally {
      process.env.PATH = savedPath;
    }
    expect(mgr.getSessionState('c1').installing).toBe(false);
    fake.procs[0].emitData('\r\n>>> /bye\r\n');
    expect(mgr.getSessionState('c1').atShellPrompt).toBe(false);
    fake.procs[0].emitData('\r\nPS C:\\Users\\pote> ');
    expect(mgr.getSessionState('c1').atShellPrompt).toBe(true);
    const res = mgr.spawnSession('c1', { commandType: 'ollama' });
    expect(res.reused).toBeUndefined();
    expect(fake.procs).toHaveLength(2);
    expect(fake.procs[0].killed).toBe(true);
  });

  it('keeps reusing a console whose AI is still running (free CLIs included)', () => {
    for (const [cmd, screen] of [
      ['deepseek', '>>> Send a message (/? for help)'],
      ['aider', 'architect> '],
      ['qwen', '│ > Type your message'],
      ['claude', '❯ '],
    ]) {
      fake.procs.length = 0;
      mgr.killAll();
      launch(cmd);
      fake.procs[0].emitData(`\r\n${screen}`);
      expect(mgr.getSessionState('c1').atShellPrompt).toBe(false);
      expect(mgr.spawnSession('c1', { commandType: cmd }).reused).toBe(true);
    }
  });

  it('never flags a plain shell console', () => {
    launch('shell');
    fake.procs[0].emitData('\r\nPS C:\\Users\\pote> ');
    expect(mgr.getSessionState('c1').atShellPrompt).toBe(false);
  });

  it('recognises PowerShell, cmd, bash and zsh prompts only', () => {
    expect(looksLikeShellPrompt('PS C:\\Users\\pote\\projet>')).toBe(true);
    expect(looksLikeShellPrompt('C:\\Users\\pote>')).toBe(true);
    expect(looksLikeShellPrompt('pote@pc:~/projet$')).toBe(true);
    expect(looksLikeShellPrompt('pote@MacBook projet %')).toBe(true);
    expect(looksLikeShellPrompt('>>>')).toBe(false);
    expect(looksLikeShellPrompt('>')).toBe(false);
    expect(looksLikeShellPrompt('❯')).toBe(false);
    expect(looksLikeShellPrompt('Voici la réponse : utilise a > b')).toBe(false);
  });
});

describe('automatic Ollama install', () => {
  let fake: ReturnType<typeof makeFakePty>;
  let mgr: any;
  let savedPath: string | undefined;
  beforeEach(() => {
    vi.useFakeTimers();
    fake = makeFakePty();
    mgr = new PtyManager(() => {}, { ptyBackend: fake });
    savedPath = process.env.PATH;
    process.env.PATH = '/dossier/sans/ollama';
  });
  afterEach(() => {
    process.env.PATH = savedPath;
    vi.useRealTimers();
  });

  it('installs Ollama when it is missing, then starts the model (Ollama and DeepSeek)', () => {
    for (const [type, model] of [['ollama', 'qwen2.5-coder'], ['deepseek', 'deepseek-r1']]) {
      const cmd = buildSmartStartupCommand(type, '');
      expect(cmd).toMatch(/install/i);
      expect(cmd).toContain(`ollama run ${model}`);
    }
    expect(buildSmartStartupCommand('claude', '')).not.toMatch(/winget install|install\.sh|brew install/);
  });

  it('blocks missions while installing and releases them when the install is over', () => {
    mgr.spawnSession('c1', { commandType: 'ollama' });
    expect(mgr.getSessionState('c1').installing).toBe(true);
    // The echo of the typed command must not end the install phase.
    fake.procs[0].emitData(buildSmartStartupCommand('ollama', ''));
    expect(mgr.getSessionState('c1').installing).toBe(true);
    fake.procs[0].emitData('\r\n✓ Ollama est installé. Premier lancement…\r\n');
    expect(mgr.getSessionState('c1').installing).toBe(false);
  });

  it('reports a failed install as "back on the shell" so nothing is typed there', () => {
    mgr.spawnSession('c1', { commandType: 'deepseek' });
    vi.advanceTimersByTime(2500);
    fake.procs[0].emitData("\r\n✗ Installation d'Ollama impossible ici.\r\nPS C:\\Users\\pote> ");
    const state = mgr.getSessionState('c1');
    expect(state.installing).toBe(false);
    expect(state.atShellPrompt).toBe(true);
  });

  it('does not install anything for a custom command', () => {
    mgr.spawnSession('c1', { commandType: 'ollama', customCommand: 'ollama run llama3' });
    expect(mgr.getSessionState('c1').installing).toBe(false);
  });

  it('finds executables on the PATH', () => {
    expect(isBinaryOnPath('node', savedPath)).toBe(true);
    expect(isBinaryOnPath('ollama-qui-n-existe-pas', savedPath)).toBe(false);
  });
});

describe('resolveWorkingDirectory', () => {
  it('falls back to the home folder when the project folder does not exist', () => {
    expect(resolveWorkingDirectory('/dossier/qui/n/existe/pas')).toBe(os.homedir());
    expect(resolveWorkingDirectory(os.tmpdir())).toBe(os.tmpdir());
  });
});
