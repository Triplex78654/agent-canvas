const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('agentCanvasAPI', {
  platform: process.platform,
  desktopGlass: {
    supported: process.argv.includes('--desktop-glass-supported'),
    active: process.argv.includes('--desktop-glass-active'),
  },
  setDesktopGlass: (enabled) => ipcRenderer.invoke('window:setDesktopGlass', enabled),
  getClaudeUsage: (sessionId) => ipcRenderer.invoke('usage:claude', sessionId),
  notify: (title, body) => ipcRenderer.invoke('app:notify', { title, body }),
  relaunchApp: () => ipcRenderer.invoke('app:relaunch'),
  listAgentFolders: (projectPath) => ipcRenderer.invoke('worktree:list', { projectPath }),
  diffAgentFolder: (projectPath, branch) => ipcRenderer.invoke('worktree:diff', { projectPath, branch }),
  mergeAgentFolder: (projectPath, branch) => ipcRenderer.invoke('worktree:merge', { projectPath, branch }),
  removeAgentFolder: (projectPath, branch, force) => ipcRenderer.invoke('worktree:remove', { projectPath, branch, force }),
  spawnPty: (id, options) => ipcRenderer.invoke('pty:spawn', { id, options }),
  writePty: (id, data) => ipcRenderer.send('pty:write', { id, data }),
  resizePty: (id, cols, rows) => ipcRenderer.send('pty:resize', { id, cols, rows }),
  pausePty: (id, paused) => ipcRenderer.invoke('pty:pause', { id, paused }),
  killPty: (id) => ipcRenderer.invoke('pty:kill', { id }),
  getPtyState: (id) => ipcRenderer.invoke('pty:state', { id }),

  loadCanvasState: () => ipcRenderer.invoke('storage:load'),
  saveCanvasState: (state) => ipcRenderer.invoke('storage:save', state),
  getStoragePath: () => ipcRenderer.invoke('storage:getPath'),
  getGitStatus: (projectPath) => ipcRenderer.invoke('git:status', projectPath),
  pickFolder: () => ipcRenderer.invoke('dialog:pickFolder'),
  detectClis: () => ipcRenderer.invoke('cli:detect'),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  installUpdate: () => ipcRenderer.invoke('app:installUpdate'),
  checkUpdate: () => ipcRenderer.invoke('app:checkUpdate'),
  onAppUpdate: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('app:update', listener);
    return () => ipcRenderer.removeListener('app:update', listener);
  },

  onPtyData: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('pty:data', listener);
    return () => ipcRenderer.removeListener('pty:data', listener);
  },
  onPtyStatus: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('pty:status', listener);
    return () => ipcRenderer.removeListener('pty:status', listener);
  },
  onPtyPrompt: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('pty:prompt', listener);
    return () => ipcRenderer.removeListener('pty:prompt', listener);
  },
  onPtyExit: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('pty:exit', listener);
    return () => ipcRenderer.removeListener('pty:exit', listener);
  },
});
