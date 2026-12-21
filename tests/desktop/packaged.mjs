/** Starts the packaged app (macOS, Linux) and checks that it stays open with its terminal module in place. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const mac = process.platform === 'darwin';
const base = mac ? 'release/mac-arm64/Agent Canvas.app/Contents' : 'release/linux-unpacked';
const exe = path.resolve(base, mac ? 'MacOS/Agent Canvas' : 'agent-canvas');
const pty = path.join(base, mac ? 'Resources' : 'resources', 'app.asar.unpacked/node_modules/node-pty');
const native = mac ? 'prebuilds/darwin-arm64/spawn-helper' : 'build/Release/pty.node';
assert.ok(fs.existsSync(path.join(pty, native)), `missing ${native}`);
if (mac) fs.accessSync(path.join(pty, native), fs.constants.X_OK);

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-canvas-packaged-'));
const args = [`--user-data-dir=${userData}`, ...(mac ? [] : ['--no-sandbox'])];
const child = mac
  ? spawn(exe, args, { stdio: 'inherit' })
  : spawn('xvfb-run', ['-a', exe, ...args], { stdio: 'inherit', detached: true });
const end = Date.now() + 40_000;
let saved = false;
// The canvas is saved by the interface itself: the file proves that the page and the engine work together.
while (Date.now() < end && !saved && child.exitCode === null) {
  await new Promise((r) => setTimeout(r, 500));
  saved = fs.existsSync(path.join(userData, 'canvas-state.json'));
}
const alive = child.exitCode === null;
if (mac) child.kill();
else if (alive) process.kill(-child.pid);
assert.ok(alive, `the app closed by itself (code ${child.exitCode})`);
assert.ok(saved, 'the interface never saved the canvas');
console.log('PACKAGED APP OK');
