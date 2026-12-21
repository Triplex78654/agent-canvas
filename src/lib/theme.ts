/** Interface theme ("glass" or "classic"), remembered on this computer. */
export type AppTheme = 'glass' | 'classic';

const THEME_STORAGE_KEY = 'agent-canvas:theme';

/** Anything unknown (first launch, corrupted value) falls back to the glass theme. */
export function parseTheme(raw: string | null | undefined): AppTheme {
  return raw === 'classic' ? 'classic' : 'glass';
}

export function loadTheme(): AppTheme {
  try {
    return parseTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch (_) {
    return 'glass';
  }
}

export function applyTheme(theme: AppTheme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (_) {}
}
