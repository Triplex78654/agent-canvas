import { describe, expect, it } from 'vitest';
import { nextTheme, parseTheme } from '../src/lib/theme';

describe('parseTheme', () => {
  it('keeps the classic choice and falls back to glass', () => {
    expect(parseTheme('classic')).toBe('classic');
    expect(parseTheme('glass')).toBe('glass');
    expect(parseTheme(null)).toBe('glass');
    expect(parseTheme('???')).toBe('glass');
  });
});

describe('nextTheme', () => {
  it('offers the see-through theme only where the system supports it', () => {
    expect(nextTheme('glass', true)).toBe('desktop');
    expect(nextTheme('glass', false)).toBe('classic');
    expect(nextTheme('desktop', false)).toBe('classic');
    expect(nextTheme('classic', true)).toBe('glass');
  });
});
