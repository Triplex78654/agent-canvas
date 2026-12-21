/**
 * Drives the real desktop app (Electron, real terminals) on a throwaway project:
 * separate folders, detection of a closed AI, changes view, merge, see-through window.
 * Run with: npm run test:desktop
 * The Rust version is driven the same way on Windows: RUST_APP=<path of the debug .exe>
 */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { _electron, chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const shots = process.env.DESKTOP_TEST_SHOTS || path.join(os.tmpdir(), 'agent-canvas-shots');
const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'agent-canvas-desktop-')));
const project = path.join(tmp, 'project');
const userData = path.join(tmp, 'user-data');
const isWin = process.platform === 'win32';
const rustApp = process.env.RUST_APP;
fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(project);
fs.mkdirSync(userData);
const git = (...args) => execFileSync('git', args, { cwd: project, stdio: 'pipe' }).toString();
git('init', '-q');
git('config', 'user.name', 'Test');
git('config', 'user.email', 'test@example.com');
fs.writeFileSync(path.join(project, 'README.md'), 'hello\n');
// Stands in for an AI: works for a while, writes a file, then closes.
fs.writeFileSync(
  path.join(project, 'fake-ai.cjs'),
  "require('fs').writeFileSync('ai.txt', 'written by the AI\\n'); setTimeout(() => {}, 5000);\n"
);
// Two chatty AIs for the team modes: they answer each line they receive.
fs.writeFileSync(
  path.join(project, 'fake-team.cjs'),
  `const fs = require('fs'); const name = process.argv[2]; let reviews = 0;
const say = (t) => console.log(t + '\\n> ');
say('Bonjour, je suis ' + name);
require('readline').createInterface({ input: process.stdin }).on('line', (line) => {
  if (line.includes('[RELECTURE]')) return say(reviews++ ? 'Le correctif est bien en place. VERDICT VALIDÉ' : 'Il manque le correctif. VERDICT À CORRIGER : ajoute fix.txt');
  if (line.includes('[CORRECTIONS]')) { fs.writeFileSync('fix.txt', 'corrected'); return say('Le correctif demandé est ajouté dans fix.txt'); }
  if (line.trim()) { fs.writeFileSync('result.txt', 'version of ' + name + '\\n'); say('Mission terminée par ' + name + ', le fichier est écrit'); }
});
`
);
git('add', '.');
git('commit', '-qm', 'first');

const node = (id, type, x, extra) => ({ id, type, position: { x, y: 0 }, label: id, ...extra });
fs.writeFileSync(
  path.join(userData, 'canvas-state.json'),
  JSON.stringify({
    version: 3,
    updatedAt: new Date().toISOString(),
    nodes: [
      node('workspace-1', 'workspaceNode', 0, { width: 440, height: 600, projectPath: project, separateFolders: true }),
      node('console-1', 'consoleNode', 500, { width: 560, height: 420, label: 'Fausse IA', commandType: 'claude', customCommand: 'node fake-ai.cjs' }),
    ],
    edges: [],
  })
);

const vite = rustApp ? null : spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--port', '5173', '--strictPort'], { cwd: root, stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(what, check, timeout = 40_000) {
  const end = Date.now() + timeout;
  for (;;) {
    if (await check().catch(() => false)) return console.log('ok -', what);
    if (Date.now() > end) throw new Error(`timeout: ${what}`);
    await wait(300);
  }
}
async function launchRust() {
  const child = spawn(rustApp, [], {
    env: { ...process.env, AGENT_CANVAS_DATA_DIR: userData, AGENT_CANVAS_DEBUG_PORT: '9333', WEBVIEW2_USER_DATA_FOLDER: path.join(tmp, 'webview') },
    stdio: 'inherit',
  });
  await until('the Rust window answers', async () => (await fetch('http://127.0.0.1:9333/json/version')).ok);
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
  await until('the page is there', async () => browser.contexts()[0]?.pages().length > 0);
  const page = browser.contexts()[0].pages()[0];
  await until('the interface is loaded', async () => page.evaluate(() => Boolean(window.agentCanvasAPI)));
  const close = async () => {
    await browser.close().catch(() => {});
    // Closed like the user would, then waited for.
    execFileSync('taskkill', ['/PID', String(child.pid)], { stdio: 'ignore' });
    await until('the app has closed', async () => child.exitCode !== null, 15_000);
  };
  return { app: { close }, page };
}
async function launch(...extra) {
  if (rustApp) {
    const started = await launchRust();
    await started.page.evaluate(() => {
      localStorage.setItem('agent-canvas:tutorial-seen:v1', '1');
      localStorage.setItem('agent-canvas:lang', 'fr');
    });
    await started.page.reload();
    started.page.on('dialog', (d) => d.accept().catch(() => {}));
    await started.page.locator('.react-flow__node').first().waitFor({ timeout: 40_000 });
    return started;
  }
  const app = await _electron.launch({
    executablePath: require('electron'),
    args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), `--user-data-dir=${userData}`, root, ...extra],
    cwd: root,
  });
  page = await app.firstWindow();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.evaluate(() => {
    localStorage.setItem('agent-canvas:tutorial-seen:v1', '1');
    localStorage.setItem('agent-canvas:lang', 'fr');
  });
  await page.reload();
  page.on('dialog', (d) => d.accept().catch(() => {}));
  await page.locator('.react-flow__node').first().waitFor({ timeout: 40_000 });
  return { app, page };
}

let app;
let page;
try {
  if (!rustApp) await until('dev server is up', async () => (await fetch('http://localhost:5173')).ok);
  ({ app, page } = await launch());
  const onboarding = page.getByText("J'ai compris les coûts et les risques.");
  if (await onboarding.isVisible().catch(() => false)) {
    await onboarding.click();
    await page.getByRole('button', { name: 'Commencer' }).click();
  }
  await page.getByText('Un dossier par IA').waitFor();
  await page.getByTitle('Démarrer claude', { exact: true }).click();

  const state = () => page.evaluate(() => window.agentCanvasAPI.getPtyState('console-1'));
  const list = () => page.evaluate((p) => window.agentCanvasAPI.listAgentFolders(p), project);
  await until('the AI wrote in its own folder', async () => (await list()).items?.[0]?.changedFiles === 1);
  assert.equal(fs.existsSync(path.join(project, 'ai.txt')), false, 'the project itself must stay untouched');
  assert.equal((await state()).atShellPrompt, false, 'the AI is still running');
  console.log('terminal mode:', (await state()).mode);
  if (isWin) assert.equal((await state()).mode, rustApp ? 'rust-pty' : 'node-pty');
  await until('the closed AI is noticed', async () => (await state()).atShellPrompt === true);

  const row = page.locator('.react-flow__node-workspaceNode').getByTitle('Voir ce que cette IA a changé');
  await row.waitFor({ timeout: 20_000 });
  await page.screenshot({ path: path.join(shots, '1-folders.png') });
  await row.click();
  await page.getByText('+written by the AI').waitFor();
  await page.screenshot({ path: path.join(shots, '2-changes.png') });
  await page.getByTitle('Fermer', { exact: true }).click();
  await page.getByTitle('Ajouter ce travail à mon projet').click();
  await until('the work reached the project', async () => fs.existsSync(path.join(project, 'ai.txt')));
  await until('the merge is complete', async () => git('status', '--porcelain').trim() === '');
  await page.evaluate(() => window.agentCanvasAPI.killPty('console-1'));
  await app.close();

  // Teams: a match (the best version is kept), then a review with one correction.
  const member = (id, x) =>
    node(id, 'consoleNode', x, { parentId: 'team-1', teamId: 'team-1', width: 490, height: 344, position: { x, y: 64 }, label: id, commandType: 'claude', customCommand: `node fake-team.cjs ${id}` });
  const teamState = (collabMode) => ({
    version: 3,
    updatedAt: new Date().toISOString(),
    nodes: [
      node('workspace-1', 'workspaceNode', 0, { width: 440, height: 600, projectPath: project, separateFolders: false }),
      node('team-1', 'teamNode', 900, { width: 1060, height: 432, label: 'Équipe', teamNumber: 1 }),
      node('orch-1', 'orchestratorNode', 500, { teamId: 'team-1', teamLabel: 'Équipe', collabMode }),
      member('Alpha', 24),
      member('Beta', 536),
    ],
    edges: [],
  });
  const play = async (mode, mission) => {
    fs.writeFileSync(path.join(userData, 'canvas-state.json'), JSON.stringify(teamState(mode)));
    ({ app, page } = await launch());
    await page.getByRole('button', { name: mode === 'match' ? 'Match' : 'Relecture', exact: true, pressed: true }).waitFor();
    await page.getByLabel("Mission de l'équipe").fill(mission);
    await page.getByLabel("Mission de l'équipe").press('Enter');
  };

  await play('match', 'Écris result.txt');
  await until('the comparison opens by itself', () => page.getByText('Quelle version gardes-tu ?').isVisible(), 120_000);
  await until('both versions are shown', async () => (await page.getByText(/^\+version of (Alpha|Beta)$/).count()) === 2);
  await page.screenshot({ path: path.join(shots, '6-match.png') });
  assert.equal(fs.existsSync(path.join(project, 'result.txt')), false);
  await page.locator('section', { hasText: 'version of Beta' }).getByRole('button', { name: 'Garder' }).click();
  await until('the chosen version is in the project', async () => fs.readFileSync(path.join(project, 'result.txt'), 'utf8').includes('Beta'));
  await until('both match folders are gone', async () => (await list()).items.every((f) => !['Alpha', 'Beta'].includes(f.label)));
  await app.close();

  await play('review', 'Écris result.txt');
  await until('the reviewer approved after one correction', () => page.getByText('Validé par Beta').isVisible(), 180_000);
  await page.screenshot({ path: path.join(shots, '7-review.png') });
  assert.equal(fs.readFileSync(path.join(project, 'fix.txt'), 'utf8'), 'corrected');
  await page.evaluate(() => Promise.all(['Alpha', 'Beta'].map((id) => window.agentCanvasAPI.killPty(id))));
  await app.close();

  // English: the same project, one switch in the menu.
  ({ app, page } = await launch());
  await page.locator('.app-top-bar').getByText('Plus', { exact: true }).click();
  await page.getByText('Language / Langue').click();
  await page.getByText('New console').waitFor();
  await page.screenshot({ path: path.join(shots, '8-english.png') });
  await app.close();

  // See-through window: opens, shows the page, survives maximise and restore.
  ({ app, page } = await launch('--desktop-glass'));
  const glass = await page.evaluate(() => window.agentCanvasAPI.desktopGlass);
  console.log('desktop glass:', JSON.stringify(glass));
  if (glass.supported) {
    await page.evaluate(() => localStorage.setItem('agent-canvas:theme', 'desktop'));
    await page.reload();
    await page.locator('.react-flow__node').first().waitFor();
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgba(0, 0, 0, 0)');
    const capture = async (name) => {
      await wait(1500);
      await page.screenshot({ path: path.join(shots, `${name}-page.png`) });
      if (!isWin) return;
      const file = path.join(shots, `${name}-screen.png`).replaceAll("'", "''");
      execFileSync('powershell.exe', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object Drawing.Bitmap $b.Width,$b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[Drawing.Point]::Empty,$b.Size); $i.Save('${file}')`]);
    };
    const win = async (fn) => !rustApp && app.evaluate(({ BrowserWindow }, f) => BrowserWindow.getAllWindows()[0][f](), fn);
    await capture('3-glass');
    await win('maximize');
    await capture('4-glass-max');
    await win('unmaximize');
    await capture('5-glass-restored');
  }
  await app.close();
  console.log('DESKTOP TEST PASSED');
} catch (err) {
  console.error(err);
  await page?.screenshot({ path: path.join(shots, 'failure.png') }).catch(() => {});
  console.error(await page?.evaluate(() => [...document.querySelectorAll('.xterm-rows')].map((t) => t.innerText).join('\n=====\n')).catch(() => ''));
  process.exitCode = 1;
  await app?.close().catch(() => {});
} finally {
  vite?.kill();
  try {
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch (_) {}
}
process.exit();
