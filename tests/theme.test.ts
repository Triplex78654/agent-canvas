import { describe, expect, it } from 'vitest';
import { parseTheme } from '../src/lib/theme';

describe('parseTheme', () => {
  it('keeps the classic choice and falls back to glass', () => {
    expect(parseTheme('classic')).toBe('classic');
    expect(parseTheme('glass')).toBe('glass');
    expect(parseTheme(null)).toBe('glass');
    expect(parseTheme('???')).toBe('glass');
  });
});
