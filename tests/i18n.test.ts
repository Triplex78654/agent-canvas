import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { translate } from '../src/i18n';
import { EN } from '../src/i18n/en';

const holes = (text: string) => [...new Set(text.match(/\{\d\}/g) || [])].sort();

describe('English interface', () => {
  it('fills the holes and falls back to French', () => {
    expect(translate('en', '{0} a fini', ['Claude'])).toBe('Claude has finished');
    expect(translate('fr', '{0} a fini', ['Claude'])).toBe('Claude a fini');
    expect(translate('en', 'Texte inconnu')).toBe('Texte inconnu');
  });
  it('never uses a hole the French text does not fill', () => {
    for (const [fr, en] of Object.entries(EN)) expect(holes(en), fr).satisfy((h: string[]) => h.every((x) => holes(fr).includes(x)));
  });
  it('has a translation for every French text of the code', () => {
    const missing: string[] = [];
    const visit = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) visit(file);
        else if (/\.tsx?$/.test(entry.name) && !dir.endsWith('i18n')) {
          for (const [, raw] of fs.readFileSync(file, 'utf8').matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) {
            const key = JSON.parse(`"${raw.replace(/\\'/g, "'").replace(/\\x1b/g, '\\u001b').replace(/"/g, '\\"')}"`);
            if (!(key in EN)) missing.push(`${entry.name}: ${key}`);
          }
        }
      }
    };
    visit(path.join(__dirname, '../src'));
    expect(missing).toEqual([]);
  });
});
