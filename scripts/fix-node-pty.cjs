// node-pty ships its macOS helper without the right to run it: every terminal would fail to open.
const fs = require('fs');
const path = require('path');

for (const arch of ['darwin-arm64', 'darwin-x64']) {
  const helper = path.join(__dirname, '../node_modules/node-pty/prebuilds', arch, 'spawn-helper');
  if (fs.existsSync(helper)) fs.chmodSync(helper, 0o755);
}
