/**
 * A small external store saved in the browser. `read` must accept anything and
 * return a valid value, so damaged or old data can never break the application.
 */
export interface PersistentStore<T> {
  subscribe: (l: () => void) => () => void;
  getSnapshot: () => T;
  getServerSnapshot: () => T;
  /** Returns false when the browser refused to save. The value is still used until the page closes. */
  set: (next: T | ((prev: T) => T)) => boolean;
}

export function createPersistentStore<T>(key: string, initial: T, read: (x: unknown) => T): PersistentStore<T> {
  let state: T | undefined;
  const listeners = new Set<() => void>();
  const load = (): T => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? initial : read(JSON.parse(raw));
    } catch { return initial; }
  };
  const get = () => (state === undefined ? (state = load()) : state);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== key && e.key !== null) return;
    state = load();
    listeners.forEach((l) => l());
  };
  return {
    getSnapshot: get,
    getServerSnapshot: () => initial,
    subscribe(l) {
      if (listeners.size === 0) window.addEventListener('storage', onStorage);
      listeners.add(l);
      return () => { listeners.delete(l); if (listeners.size === 0) window.removeEventListener('storage', onStorage); };
    },
    set(next) {
      state = typeof next === 'function' ? (next as (p: T) => T)(get()) : next;
      let saved = true;
      try { localStorage.setItem(key, JSON.stringify(state)); } catch { saved = false; }
      listeners.forEach((l) => l());
      return saved;
    },
  };
}
