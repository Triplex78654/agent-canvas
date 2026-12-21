import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const require = createRequire(import.meta.url);
const wt = require('../electron/worktrees.cjs');

describe('one folder per AI', { timeout: 60_000 }, () => {
  let tmp = '';
  let project = '';
  let base = '';
  const git = (...args: string[]) => execFileSync('git', args, { cwd: project, stdio: 'pipe' }).toString();
  const read = (dir: string, name: string) => fs.readFileSync(path.join(dir, name), 'utf8').replace(/\r\n/g, '\n');
  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-canvas-wt-'));
    project = path.join(tmp, 'mon projet');
    base = path.join(tmp, 'data');
    fs.mkdirSync(project);
    git('init', '-q');
    git('config', 'user.name', 'Test');
    git('config', 'user.email', 'test@example.com');
    fs.writeFileSync(path.join(project, 'a.txt'), 'one\n');
    git('add', '.');
    git('commit', '-qm', 'first');
  });
  afterEach(() => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));

  it('accepts simultaneous requests, even twice for the same AI', async () => {
    const ids = ['console-1', 'console-1', 'console-2', 'console-3', 'console-2'];
    const all = await Promise.all(ids.map((id) => wt.prepareWorktree(base, project, id, 'claude', id)));
    expect(all.map((r) => r.error)).toEqual(ids.map(() => undefined));
    expect(new Set(all.map((r) => r.path)).size).toBe(3);
  });

  it('keeps two AIs apart, shows their changes and merges them one by one', async () => {
    const one = await wt.prepareWorktree(base, project, 'console-1', 'claude', 'Claude Architect');
    const two = await wt.prepareWorktree(base, project, 'console-2', 'codex');
    expect(one.ok && two.ok).toBe(true);
    expect(one.path).not.toBe(two.path);
    expect((await wt.prepareWorktree(base, project, 'console-1', 'claude')).path).toBe(one.path);

    fs.writeFileSync(path.join(one.path, 'new.txt'), 'from one\n');
    fs.writeFileSync(path.join(two.path, 'a.txt'), 'two\n');
    expect(read(project, 'a.txt')).toBe('one\n');

    const { items } = await wt.listWorktrees(base, project);
    expect(items).toContainEqual({ branch: one.branch, consoleId: 'console-1', label: 'Claude Architect', changedFiles: 1 });
    expect((await wt.diffWorktree(base, project, one.branch)).diff).toContain('+from one');

    expect((await wt.mergeWorktree(base, project, one.branch)).ok).toBe(true);
    expect((await wt.mergeWorktree(base, project, two.branch)).ok).toBe(true);
    expect(read(project, 'new.txt')).toBe('from one\n');
    expect(read(project, 'a.txt')).toBe('two\n');
    expect((await wt.removeWorktree(base, project, one.branch)).ok).toBe(true);
    expect(fs.existsSync(one.path)).toBe(false);
  });

  it('brings a folder with no work of its own up to date with the project', async () => {
    const one = await wt.prepareWorktree(base, project, 'c1', 'claude');
    fs.writeFileSync(path.join(project, 'later.txt'), 'later\n');
    git('add', '.');
    git('commit', '-qm', 'later');
    await wt.prepareWorktree(base, project, 'c1', 'claude');
    expect(read(one.path, 'later.txt')).toBe('later\n');
  });

  it('leaves the project untouched on a conflict', async () => {
    const one = await wt.prepareWorktree(base, project, 'c1', 'claude');
    fs.writeFileSync(path.join(one.path, 'a.txt'), 'AI version\n');
    fs.writeFileSync(path.join(project, 'a.txt'), 'my version\n');
    expect((await wt.mergeWorktree(base, project, one.branch)).error).toMatch(/pas encore commitées/);
    git('commit', '-qam', 'mine');
    expect((await wt.mergeWorktree(base, project, one.branch)).error).toMatch(/Conflit/);
    expect(read(project, 'a.txt')).toBe('my version\n');
    expect(git('status', '--porcelain').trim()).toBe('');
  });

  it('never drops unsaved work without being told to', async () => {
    const one = await wt.prepareWorktree(base, project, 'c1', 'claude');
    fs.writeFileSync(path.join(one.path, 'b.txt'), 'work\n');
    expect(await wt.removeWorktree(base, project, one.branch)).toMatchObject({ ok: false, needsForce: true });
    expect(fs.existsSync(path.join(one.path, 'b.txt'))).toBe(true);
    expect((await wt.removeWorktree(base, project, one.branch, true)).ok).toBe(true);
  });

  it('refuses other branches, folders without git and projects without a commit', async () => {
    expect((await wt.removeWorktree(base, project, '../../x', true)).ok).toBe(false);
    expect((await wt.removeWorktree(base, project, 'main', true)).ok).toBe(false);
    const empty = path.join(tmp, 'empty');
    fs.mkdirSync(empty);
    execFileSync('git', ['init', '-q'], { cwd: empty });
    expect((await wt.prepareWorktree(base, empty, 'c', 'claude')).error).toMatch(/premier commit/);
  });
});
