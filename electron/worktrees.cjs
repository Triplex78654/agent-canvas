/**
 * One working folder per AI: each console gets its own git worktree and branch of the project, so two AIs
 * never overwrite each other's files. The user reads the changes, then brings them into the project or drops them.
 */
const { execFile } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const MAX_DIFF = 400 * 1024;
const hash = (text) => crypto.createHash('sha256').update(text).digest('hex').slice(0, 8);

/** Settings that keep a project's own .git/config from starting programs (hooks, fsmonitor, local filters). */
async function safeEnv(cwd) {
  const pairs = [
    ['core.fsmonitor', 'false'],
    ['core.hooksPath', path.join(cwd, '.agent-canvas-no-hooks')],
    ['core.longpaths', 'true'],
    ['commit.gpgSign', 'false'],
    ['log.showSignature', 'false'],
    ['diff.external', ''],
  ];
  const listed = await exec(cwd, ['config', '--local', '--name-only', '--get-regexp', '^(filter|merge)\\.']);
  for (const key of listed.out.split(/\r?\n/)) {
    if (/^filter\..+\.(clean|smudge|process)$/i.test(key)) pairs.push([key, '']);
    if (/^filter\..+\.required$/i.test(key)) pairs.push([key, 'false']);
    if (/^merge\..+\.driver$/i.test(key)) pairs.push([key, 'false']);
  }
  const env = { GIT_CONFIG_COUNT: String(pairs.length), GIT_TERMINAL_PROMPT: '0', GIT_EDITOR: 'true' };
  pairs.forEach(([k, v], i) => {
    env[`GIT_CONFIG_KEY_${i}`] = k;
    env[`GIT_CONFIG_VALUE_${i}`] = v;
  });
  return env;
}

function exec(cwd, args, env = {}) {
  return new Promise((resolve) => {
    execFile(
      'git',
      args,
      { cwd, env: { ...process.env, ...env }, windowsHide: true, timeout: 120_000, maxBuffer: 32 * 1024 * 1024 },
      (err, stdout, stderr) => resolve({ ok: !err, out: String(stdout || ''), err: String(stderr || err?.message || '').trim() })
    );
  });
}

async function git(cwd, ...args) {
  return exec(cwd, args, await safeEnv(cwd));
}

const fail = (error) => ({ ok: false, error });

async function openProject(baseDir, projectPath) {
  const top = await git(projectPath, 'rev-parse', '--show-toplevel');
  if (!top.ok) return fail("Ce dossier n'est pas un dépôt git : lance « git init » puis fais un premier commit.");
  if (!(await git(projectPath, 'rev-parse', '--verify', 'HEAD')).ok) {
    return fail('Fais un premier commit dans ce projet : les dossiers séparés partent du dernier commit.');
  }
  const root = fs.realpathSync(top.out.trim());
  const name = path.basename(root).replace(/[^\w.-]+/g, '-').slice(0, 40) || 'projet';
  return { ok: true, root, dir: path.join(baseDir, `${name}-${hash(root)}`) };
}

/** Folder of a console, created from the project's last commit on first use, then reused. */
async function prepareWorktree(baseDir, projectPath, consoleId, commandType, label = '') {
  const project = await openProject(baseDir, projectPath);
  if (!project.ok) return project;
  const slug = `${commandType}-${hash(consoleId)}`;
  const dir = path.join(project.dir, slug);
  const branch = `agent/${slug}`;
  if (fs.existsSync(path.join(dir, '.git'))) {
    // Nothing of its own left in the folder: it follows the project's latest commit.
    if (!(await git(dir, 'status', '--porcelain')).out.trim()) {
      const head = (await git(project.root, 'rev-parse', 'HEAD')).out.trim();
      await git(dir, 'merge', '--ff-only', head);
    }
    return { ok: true, path: dir, branch };
  }
  fs.mkdirSync(project.dir, { recursive: true });
  await git(project.root, 'worktree', 'prune');
  const exists = (await git(project.root, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`)).ok;
  const added = exists
    ? await git(project.root, 'worktree', 'add', dir, branch)
    : await git(project.root, 'worktree', 'add', '-b', branch, dir, 'HEAD');
  if (!added.ok) return fail(`Création du dossier séparé impossible : ${added.err.slice(0, 300)}`);
  await git(project.root, 'config', `branch.${branch}.agentCanvasConsole`, consoleId);
  if (label) await git(project.root, 'config', `branch.${branch}.description`, label.replace(/\s+/g, ' ').slice(0, 80));
  return { ok: true, path: dir, branch };
}

/** The renderer only names a branch; its folder is always worked out here, never received. */
async function resolveWorktree(baseDir, projectPath, branch) {
  if (typeof branch !== 'string' || !/^agent\/[\w-]{1,60}$/.test(branch)) return fail('Branche invalide.');
  const project = await openProject(baseDir, projectPath);
  if (!project.ok) return project;
  const dir = path.join(project.dir, branch.slice('agent/'.length));
  if (!fs.existsSync(path.join(dir, '.git'))) return fail("Ce dossier séparé n'existe plus.");
  return { ok: true, root: project.root, dir };
}

async function mergeBase(root, branch) {
  return (await git(root, 'merge-base', 'HEAD', branch)).out.trim() || 'HEAD';
}

async function listWorktrees(baseDir, projectPath) {
  const project = await openProject(baseDir, projectPath);
  if (!project.ok) return project;
  const items = [];
  const names = fs.existsSync(project.dir) ? fs.readdirSync(project.dir) : [];
  for (const slug of names) {
    const dir = path.join(project.dir, slug);
    const branch = `agent/${slug}`;
    if (!/^[\w-]{1,60}$/.test(slug) || !fs.existsSync(path.join(dir, '.git'))) continue;
    const base = await mergeBase(project.root, branch);
    const tracked = (await git(dir, 'diff', '--name-only', '--no-ext-diff', base)).out.split('\n').filter(Boolean);
    const untracked = (await git(dir, 'ls-files', '--others', '--exclude-standard')).out.split('\n').filter(Boolean);
    const label = (await git(project.root, 'config', '--get', `branch.${branch}.description`)).out.trim();
    const consoleId = (await git(project.root, 'config', '--get', `branch.${branch}.agentCanvasConsole`)).out.trim();
    items.push({ branch, consoleId, label: label || slug, changedFiles: new Set([...tracked, ...untracked]).size });
  }
  return { ok: true, items };
}

/** Everything the AI changed since it started, new files included. */
async function diffWorktree(baseDir, projectPath, branch) {
  const wt = await resolveWorktree(baseDir, projectPath, branch);
  if (!wt.ok) return wt;
  // "Intent to add" makes new files visible in the diff without committing anything.
  await git(wt.dir, 'add', '--intent-to-add', '--all');
  const res = await git(wt.dir, 'diff', '--no-color', '--no-ext-diff', '--no-textconv', await mergeBase(wt.root, branch));
  if (!res.ok) return fail(res.err.slice(0, 300));
  return { ok: true, diff: res.out.slice(0, MAX_DIFF), truncated: res.out.length > MAX_DIFF };
}

/** Commits the AI's work on its branch and merges it into the project. On a conflict, nothing changes in the project. */
async function mergeWorktree(baseDir, projectPath, branch) {
  const wt = await resolveWorktree(baseDir, projectPath, branch);
  if (!wt.ok) return wt;
  const dirty = await git(wt.root, 'status', '--porcelain', '--untracked-files=no');
  if (!dirty.ok) return fail(dirty.err.slice(0, 300));
  if (dirty.out.trim()) return fail("Ton projet a des modifications pas encore commitées : commite-les d'abord, pour ne rien mélanger.");
  const who = (await git(wt.root, 'config', 'user.email')).out.trim()
    ? []
    : ['-c', 'user.name=Agent Canvas', '-c', 'user.email=agent-canvas@localhost'];
  await git(wt.dir, 'add', '--all');
  if ((await git(wt.dir, 'status', '--porcelain')).out.trim()) {
    const done = await git(wt.dir, ...who, 'commit', '--no-verify', '-m', `Travail de ${branch}`);
    if (!done.ok) return fail(done.err.slice(0, 300));
  }
  const merged = await git(wt.root, ...who, 'merge', '--no-ff', '--no-verify', '-m', `Récupère ${branch}`, branch);
  if (!merged.ok) {
    await git(wt.root, 'merge', '--abort');
    return fail("Conflit : cette IA a modifié les mêmes lignes que ton projet. Rien n'a été changé dans ton projet.");
  }
  return { ok: true, nothing: /already up to date/i.test(merged.out) };
}

/** Removes the folder and its branch. Refuses when work would be lost, unless force is asked. */
async function removeWorktree(baseDir, projectPath, branch, force = false) {
  const wt = await resolveWorktree(baseDir, projectPath, branch);
  if (!wt.ok) return wt;
  if (!force) {
    const pending = (await git(wt.dir, 'status', '--porcelain')).out.trim();
    const isMerged = (await git(wt.root, 'merge-base', '--is-ancestor', branch, 'HEAD')).ok;
    if (pending || !isMerged) return { ok: false, needsForce: true, error: "Du travail n'a pas été récupéré." };
  }
  const removed = await git(wt.root, 'worktree', 'remove', '--force', wt.dir);
  if (!removed.ok) return fail("Dossier encore utilisé : arrête la console de cette IA, puis réessaie.");
  await git(wt.root, 'branch', '-D', branch);
  return { ok: true };
}

/**
 * Git refuses two of these at once in the same project (locked files), and a console asks for its folder twice
 * when a mission opens it: one at a time, in order.
 */
let queue = Promise.resolve();
const inTurn =
  (fn) =>
  (...args) => {
    const run = queue.then(() => fn(...args));
    queue = run.catch(() => {});
    return run;
  };

module.exports = {
  prepareWorktree: inTurn(prepareWorktree),
  mergeWorktree: inTurn(mergeWorktree),
  removeWorktree: inTurn(removeWorktree),
  listWorktrees,
  diffWorktree,
};
