import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { THEME_KEY, THEME_SCRIPT, readPreference, resolveTheme } from './theme';

function runScript(stored: string | null | Error, systemLight: boolean): string {
  const document = { documentElement: { dataset: {} as Record<string, string> } };
  runInNewContext(THEME_SCRIPT, {
    document,
    matchMedia: () => ({ matches: systemLight }),
    localStorage: { getItem: (k: string) => { if (stored instanceof Error) throw stored; return k === THEME_KEY ? stored : null; } },
  });
  return document.documentElement.dataset.theme;
}

describe('theme script run before first paint', () => {
  it.each([null, 'dark', 'light', 'system', 'purple', ''])('agrees with the application for a stored value of %j', (stored) => {
    for (const light of [true, false]) expect(runScript(stored, light)).toBe(resolveTheme(readPreference(stored), light));
  });
  it('falls back to dark when storage is blocked', () => expect(runScript(new Error('blocked'), true)).toBe('dark'));
  it('follows the system only when asked to', () => {
    expect(resolveTheme('system', true)).toBe('light');
    expect(resolveTheme('system', false)).toBe('dark');
    expect(resolveTheme('dark', true)).toBe('dark');
  });
});
