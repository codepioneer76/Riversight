import { DEFAULT_PREFERENCE, THEME_KEY, readPreference, resolveTheme, type ResolvedTheme, type ThemePreference } from './theme';

export interface ThemeState { preference: ThemePreference; resolved: ResolvedTheme }

const SERVER: ThemeState = { preference: DEFAULT_PREFERENCE, resolved: resolveTheme(DEFAULT_PREFERENCE, false) };
const listeners = new Set<() => void>();
let state: ThemeState | null = null;

// One shared object: a listener can only be removed from the object it was added to.
let query: MediaQueryList | null = null;
const systemLight = () => (query ??= window.matchMedia('(prefers-color-scheme: light)'));

function stored(): ThemePreference {
  try { return readPreference(localStorage.getItem(THEME_KEY)); } catch { return DEFAULT_PREFERENCE; }
}

function apply(preference: ThemePreference) {
  const resolved = resolveTheme(preference, systemLight().matches);
  if (state?.preference === preference && state.resolved === resolved) return;
  state = { preference, resolved };
  document.documentElement.dataset.theme = resolved;
  listeners.forEach((l) => l());
}

const onSystemChange = () => apply(state?.preference ?? stored());
const onStorage = (e: StorageEvent) => { if (e.key === THEME_KEY || e.key === null) apply(stored()); };

export const themeStore = {
  getSnapshot(): ThemeState {
    if (!state) {
      const preference = stored();
      state = { preference, resolved: resolveTheme(preference, systemLight().matches) };
    }
    return state;
  },
  getServerSnapshot: () => SERVER,
  subscribe(listener: () => void) {
    if (listeners.size === 0) {
      systemLight().addEventListener('change', onSystemChange);
      window.addEventListener('storage', onStorage);
    }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size > 0) return;
      systemLight().removeEventListener('change', onSystemChange);
      window.removeEventListener('storage', onStorage);
    };
  },
  setPreference(preference: ThemePreference) {
    // If the browser refuses storage, the choice still holds until the page is closed.
    try { localStorage.setItem(THEME_KEY, preference); } catch { /* not saved */ }
    apply(preference);
  },
};
