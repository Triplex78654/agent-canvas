import { describe, expect, it } from 'vitest';
import { updateButtonLabel } from '../src/lib/appUpdate';

describe('updateButtonLabel', () => {
  it('describes every auto-update state', () => {
    expect(updateButtonLabel(null, '1.4.1')).toBe('Mises à jour');
    expect(updateButtonLabel({ state: 'up-to-date' }, '1.4.1')).toBe('À jour ✓ (v1.4.1)');
    expect(updateButtonLabel({ state: 'downloading', percent: 42 }, '1.4.0')).toBe('Téléchargement 42 %');
    expect(updateButtonLabel({ state: 'ready', version: '1.4.1' }, '1.4.0')).toBe('v1.4.1 prête · Redémarrer');
    expect(updateButtonLabel({ state: 'error', message: 'x' }, '1.4.0')).toBe('Erreur de mise à jour');
  });
});
