/** Reading the git status of a folder the user picked, without running anything that folder asks for. */
const { execFile } = require('child_process');

function run(cwd, args, extraEnv = {}) {
  return new Promise((resolve) => {
    execFile(
      'git',
      args,
      { cwd, env: { ...process.env, ...extraEnv }, windowsHide: true, timeout: 8000, maxBuffer: 2 * 1024 * 1024 },
      (err, stdout) => resolve(err ? null : String(stdout))
    );
  });
}

/**
 * A repository's own .git/config can name programs that a simple "git status" or "git log" starts
 * (core.fsmonitor, filter.<name>.clean/process, gpg.program…). A project received as a .zip could use it to
 * run code as soon as its folder is chosen. These overrides (git's GIT_CONFIG_* variables) switch them off.
 * `configKeys` is the output of "git config --name-only", which only reads the file.
 */
function buildSafeGitEnv(configKeys = '') {
  const overrides = [
    ['core.fsmonitor', 'false'],
    ['log.showSignature', 'false'],
  ];
  const filters = new Set();
  for (const key of configKeys.split(/\r?\n/)) {
    const match = key.match(/^filter\.(.+)\.(?:clean|smudge|process|required)$/i);
    if (match) filters.add(match[1]);
  }
  for (const name of filters) {
    overrides.push([`filter.${name}.clean`, ''], [`filter.${name}.process`, ''], [`filter.${name}.required`, 'false']);
  }
  const env = { GIT_CONFIG_COUNT: String(overrides.length), GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' };
  overrides.forEach(([key, value], i) => {
    env[`GIT_CONFIG_KEY_${i}`] = key;
    env[`GIT_CONFIG_VALUE_${i}`] = value;
  });
  return env;
}

/** Runs a read-only git command in a folder that is not trusted. */
async function runGitSafely(cwd, args) {
  const keys = await run(cwd, ['config', '--name-only', '--get-regexp', '^filter\\.']);
  return run(cwd, args, buildSafeGitEnv(keys || ''));
}

module.exports = { runGitSafely, buildSafeGitEnv };
