import { EN } from './en';

export type Lang = 'fr' | 'en';
const STORAGE_KEY = 'agent-canvas:lang';

function detectLang(): Lang {
  if (typeof document === 'undefined') return 'fr';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'fr' || saved === 'en') return saved;
  } catch (_) {}
  return navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

/** Read once at startup: changing the language reloads the page (running consoles are attached again). */
export const LANG = detectLang();

export function changeLang(lang: Lang) {
  localStorage.setItem(STORAGE_KEY, lang);
  window.location.reload();
}

/** The French text is the key. A text without translation stays in French. {0}, {1}… are replaced by `values`. */
export function translate(lang: Lang, text: string, values: unknown[] = []): string {
  const found = lang === 'en' ? EN[text] ?? text : text;
  return values.length ? found.replace(/\{(\d)\}/g, (hole, i) => (Number(i) < values.length ? String(values[Number(i)]) : hole)) : found;
}

export const t = (text: string, ...values: unknown[]): string => translate(LANG, text, values);

/** Messages coming from the engine (Electron or Rust), which only speaks French. */
export function tError(message: string | undefined): string | undefined {
  if (!message || LANG === 'fr') return message;
  if (EN[message]) return EN[message];
  const [start, ...detail] = message.split(' : ');
  return EN[start] ? `${EN[start]}: ${detail.join(' : ')}` : message;
}

/** Plural mark: French uses the singular for 0, English does not. */
export const s = (n: number): string => ((LANG === 'en' ? n !== 1 : n > 1) ? 's' : '');
