/** Interface theme, remembered on this computer. "desktop" is the glass theme with a see-through window. */
export type AppTheme = 'glass' | 'desktop' | 'classic';

const THEME_STORAGE_KEY = 'agent-canvas:theme';

/** Anything unknown (first launch, corrupted value) falls back to the glass theme. */
export function parseTheme(raw: string | null | undefined): AppTheme {
  return raw === 'classic' || raw === 'desktop' ? raw : 'glass';
}

export function loadTheme(): AppTheme {
  try {
    return parseTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch (_) {
    return 'glass';
  }
}

/** The see-through theme is only offered where the system can blur what is behind the window. */
export function nextTheme(theme: AppTheme, desktopGlassSupported: boolean): AppTheme {
  if (theme === 'glass') return desktopGlassSupported ? 'desktop' : 'classic';
  return theme === 'desktop' ? 'classic' : 'glass';
}

export function applyTheme(theme: AppTheme) {
  const root = document.documentElement;
  root.dataset.theme = theme === 'classic' ? 'classic' : 'glass';
  // The page is only see-through when the window itself was opened that way (otherwise it would be black).
  root.toggleAttribute('data-desktop-glass', theme === 'desktop' && Boolean(window.agentCanvasAPI?.desktopGlass?.active));
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (_) {}
}
