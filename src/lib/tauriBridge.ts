import { t } from '../i18n';
import type { AgentCanvasBridge, StorageLoadResult, StorageSaveResult } from '../types';

/** True in the Rust (Tauri) version of the desktop app. */
export const isTauri = () => '__TAURI_INTERNALS__' in window;

/** Gives the interface the same bridge as the Electron preload script, backed by the Rust commands. */
export async function installTauriBridge() {
  const [{ invoke }, { listen }] = await Promise.all([import('@tauri-apps/api/core'), import('@tauri-apps/api/event')]);
  const env = await invoke<{ platform: string; version: string; desktopGlass: { supported: boolean; active: boolean } }>('app_env');

  const on = <T>(event: string) => (cb: (payload: T) => void) => {
    const stop = listen<T>(event, (e) => cb(e.payload));
    return () => void stop.then((off) => off());
  };
  const folders = <T>(action: string, projectPath: string, branch?: string, force?: boolean) =>
    invoke<T>('agent_folders', { action, projectPath, branch, force });
  // Writes are sent one after the other: two quick keystrokes must never arrive swapped.
  let writes: Promise<unknown> = Promise.resolve();

  const bridge: AgentCanvasBridge = {
    platform: env.platform,
    desktopGlass: env.desktopGlass,
    setDesktopGlass: (enabled) => invoke('set_desktop_glass', { enabled }),
    getClaudeUsage: (sessionId) => invoke('claude_usage', { sessionId }),
    notify: (title, body) => invoke('notify', { title, body }),
    listAgentFolders: (projectPath) => folders('list', projectPath),
    diffAgentFolder: (projectPath, branch) => folders('diff', projectPath, branch),
    mergeAgentFolder: (projectPath, branch) => folders('merge', projectPath, branch),
    removeAgentFolder: (projectPath, branch, force) => folders('remove', projectPath, branch, force),
    spawnPty: (id, options) => invoke('pty_spawn', { id, options }),
    writePty: (id, data) => {
      writes = writes.then(() => invoke('pty_write', { id, data })).catch(() => {});
    },
    resizePty: (id, cols, rows) => void invoke('pty_resize', { id, cols, rows }).catch(() => {}),
    pausePty: (id, paused) => invoke('pty_pause', { id, paused }),
    killPty: (id) => invoke('pty_kill', { id }),
    getPtyState: (id) => invoke('pty_state', { id }),
    loadCanvasState: () => invoke<StorageLoadResult>('storage_load'),
    saveCanvasState: (state) => invoke<StorageSaveResult>('storage_save', { state }),
    getStoragePath: async () => (await invoke<StorageLoadResult>('storage_load')).filePath,
    getGitStatus: (projectPath) => invoke('git_status', { projectPath }),
    pickFolder: () => invoke('pick_folder'),
    detectClis: () => invoke('detect_clis'),
    getAppInfo: async () => ({ version: env.version, packaged: true, platform: env.platform }),
    checkUpdate: async () => ({ state: 'unavailable', message: t('La version d\'essai en Rust ne se met pas encore à jour toute seule.') }),
    onPtyData: on('pty:data'),
    onPtyStatus: on('pty:status'),
    onPtyPrompt: on('pty:prompt'),
    onPtyExit: on('pty:exit'),
  };
  window.agentCanvasAPI = bridge;

  // Links open in the user's browser, never in the app.
  const openExternal = (url: string) => void invoke('open_external', { url });
  window.open = (url) => {
    if (url) openExternal(String(url));
    return null;
  };
  document.addEventListener('click', (e) => {
    const link = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (link && /^(https:|mailto:)/i.test(link.href)) {
      e.preventDefault();
      openExternal(link.href);
    }
  });
}
