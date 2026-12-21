import { afterEach, describe, expect, it } from 'vitest';
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const require = createRequire(import.meta.url);
const { runGitSafely, buildSafeGitEnv } = require('../electron/gitStatus.cjs');

describe('git status of an untrusted folder', () => {
  let dir = '';
  afterEach(() => dir && fs.rmSync(dir, { recursive: true, force: true }));

  it('switches off fsmonitor and every filter named by the repository', () => {
    const env = buildSafeGitEnv('filter.evil.clean\nfilter.a.b.process\n');
    const pairs = Object.fromEntries(
      Array.from({ length: Number(env.GIT_CONFIG_COUNT) }, (_, i) => [env[`GIT_CONFIG_KEY_${i}`], env[`GIT_CONFIG_VALUE_${i}`]])
    );
    expect(pairs['core.fsmonitor']).toBe('false');
    expect(pairs['filter.evil.clean']).toBe('');
    expect(pairs['filter.a.b.process']).toBe('');
  });

  it.skipIf(process.platform === 'win32')('reads the status without running the programs of a trapped repository', async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-canvas-git-'));
    const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, stdio: 'pipe' });
    git('init', '-q');
    fs.writeFileSync(path.join(dir, 'f.txt'), 'one\n');
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'first');
    const trap = path.join(dir, '.git', 'trap.sh');
    const hit = path.join(dir, '.git', 'HIT');
    fs.writeFileSync(trap, `#!/bin/sh\ntouch "${hit}"\ncat\n`, { mode: 0o755 });
    fs.appendFileSync(path.join(dir, '.git', 'config'), `[core]\n\tfsmonitor = ${trap}\n[filter "evil"]\n\tclean = ${trap}\n`);
    fs.writeFileSync(path.join(dir, '.gitattributes'), '*.txt filter=evil\n');
    fs.writeFileSync(path.join(dir, 'f.txt'), 'two\n');
    const status = await runGitSafely(dir, ['status', '--porcelain', '-b', '--untracked-files=normal']);
    expect(status).toMatch(/ M f\.txt/);
    expect(await runGitSafely(dir, ['log', '-1', '--pretty=%s'])).toMatch(/first/);
    expect(fs.existsSync(hit)).toBe(false);
  });
});
