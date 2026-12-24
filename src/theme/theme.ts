export type ThemePreference = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

export const THEME_KEY = 'riversight.theme';
/** Dark-first: used until the person chooses something else. */
export const DEFAULT_PREFERENCE: ThemePreference = 'dark';

export function readPreference(x: unknown): ThemePreference {
  return x === 'dark' || x === 'light' || x === 'system' ? x : DEFAULT_PREFERENCE;
}

export function resolveTheme(p: ThemePreference, systemPrefersLight: boolean): ResolvedTheme {
  return p === 'system' ? (systemPrefersLight ? 'light' : 'dark') : p;
}

/**
 * Runs in <head> before the first paint, so the page never shows the wrong theme.
 * It repeats the two functions above because it must not wait for the bundle;
 * theme.test.ts checks that both always agree.
 */
export const THEME_SCRIPT = `(function(){var p;try{p=localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){}
if(p!=="dark"&&p!=="light"&&p!=="system")p=${JSON.stringify(DEFAULT_PREFERENCE)};
document.documentElement.dataset.theme=p==="system"?(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):p})()`;
