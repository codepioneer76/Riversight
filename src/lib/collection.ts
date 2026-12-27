/**
 * A list of large items saved in the browser's database (IndexedDB), which has far more room than
 * local storage. `read` must accept anything and return a valid item or null, as in persistentStore.
 */
export interface Collection<T extends { id: string }> {
  subscribe: (l: () => void) => () => void;
  getSnapshot: () => T[];
  getServerSnapshot: () => T[];
  /** Resolves when the saved items have been read. */
  ready: () => Promise<void>;
  isReady: () => boolean;
  /** Adds or replaces. Resolves to false when the browser refused to save; the item is still used until the page closes. */
  put: (item: T) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
  /** Moves one item earlier (-1) or later (1) in the list. */
  move: (id: string, by: -1 | 1) => Promise<boolean>;
  /** Replaces the whole list, as when restoring a backup. */
  replace: (items: T[]) => Promise<boolean>;
  /** The check that every saved item must pass, for files that hold items of this kind. */
  check: (x: unknown) => T | null;
}

const DB = 'riversight', STORE = 'items', CHANNEL = 'riversight-collections';
let opening: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = null; }; resolve(r.result); };
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error('Another tab is using an older version of the database.'));
  }).catch((e) => { opening = null; throw e; });
  return opening;
}
async function transact<R>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<R> | void): Promise<R | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode), r = work(t.objectStore(STORE));
    t.oncomplete = () => resolve(r ? r.result : undefined);
    t.onerror = t.onabort = () => reject(t.error);
  });
}

interface Row { order: number; item: unknown }
interface Options<T> { max: number; /** Local storage key of an earlier version, moved here once. */ legacyKey?: string; sort?: (a: T, b: T) => number }

export function createCollection<T extends { id: string }>(name: string, read: (x: unknown) => T | null, o: Options<T>): Collection<T> {
  const NONE: T[] = [];
  let items = NONE, done = false, loading: Promise<void> | null = null, channel: BroadcastChannel | null = null;
  const listeners = new Set<() => void>(), order = new Map<string, number>();
  /** Counts changes made in this tab. Items that the browser had no room for stay in use until the page closes. */
  let writes = 0;
  const unsaved = new Map<string, T>();
  const range = () => IDBKeyRange.bound(`${name}/`, `${name}/\uffff`);
  const tell = () => listeners.forEach((l) => l());
  const announce = () => channel?.postMessage(name);

  async function fetchAll(): Promise<T[]> {
    const rows = ((await transact('readonly', (s) => s.getAll(range()))) ?? []) as Row[];
    order.clear();
    return rows.sort((a, b) => a.order - b.order).flatMap((r) => { const i = read(r.item); if (i) order.set(i.id, r.order); return i ? [i] : []; }).slice(0, o.max);
  }
  async function moveLegacy() {
    if (!o.legacyKey) return;
    const raw = localStorage.getItem(o.legacyKey);
    if (raw === null) return;
    let old: unknown;
    try { old = JSON.parse(raw); } catch { return; }
    const good = (Array.isArray(old) ? old : []).map(read).filter((x): x is T => x !== null);
    await transact('readwrite', (s) => { good.forEach((item, i) => s.put({ order: i - 1e6, item } satisfies Row, `${name}/${item.id}`)); });
    // Removed only after the new copy is safely written.
    localStorage.removeItem(o.legacyKey);
  }
  const load = () => (loading ??= (async () => {
    try { await moveLegacy(); await catchUp(); }
    catch { /* No database, as in some private windows. The list then lasts until the page closes. */ }
    done = true;
    if (typeof BroadcastChannel !== 'undefined' && typeof window !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = async (e) => { if (e.data !== name) return; try { await catchUp(); tell(); } catch { /* keep what is shown */ } };
    }
    tell();
  })());
  /** Reads what is saved, by this tab or another. A change made here meanwhile is not in it yet, so it is then read again. */
  async function catchUp() {
    for (;;) {
      const seen = writes, got = await fetchAll();
      if (seen !== writes) continue;
      items = [...got, ...[...unsaved.values()].filter((x) => !got.some((y) => y.id === x.id))]; return;
    }
  }
  const save = async (work: (s: IDBObjectStore) => void) => { writes++; try { await transact('readwrite', work); announce(); return true; } catch { return false; } };

  return {
    subscribe(l) { listeners.add(l); void load(); return () => { listeners.delete(l); }; },
    getSnapshot: () => items,
    check: read,
    getServerSnapshot: () => NONE,
    ready: load,
    isReady: () => done,
    async put(item) {
      const at = items.findIndex((x) => x.id === item.id);
      items = at < 0 ? [...items, item] : items.map((x, i) => (i === at ? item : x));
      tell();
      const n = order.get(item.id) ?? Math.max(0, ...order.values()) + 1;
      order.set(item.id, n);
      const ok = await save((s) => { s.put({ order: n, item } satisfies Row, `${name}/${item.id}`); });
      if (ok) unsaved.delete(item.id); else unsaved.set(item.id, item);
      return ok;
    },
    async remove(id) { items = items.filter((x) => x.id !== id); order.delete(id); unsaved.delete(id); tell(); return save((s) => { s.delete(`${name}/${id}`); }); },
    async move(id, by) {
      const i = items.findIndex((x) => x.id === id), j = i + by;
      if (i < 0 || j < 0 || j >= items.length) return true;
      const next = [...items], a = items[i], b = items[j];
      next[i] = b; next[j] = a; items = next; tell();
      // Trading the two order numbers leaves every other item as it was saved.
      const [m, n] = [order.get(a.id) ?? i, order.get(b.id) ?? j];
      order.set(a.id, n); order.set(b.id, m);
      return save((s) => { s.put({ order: n, item: a } satisfies Row, `${name}/${a.id}`); s.put({ order: m, item: b } satisfies Row, `${name}/${b.id}`); });
    },
    async replace(next) {
      items = next.slice(0, o.max); order.clear(); unsaved.clear(); items.forEach((x, i) => order.set(x.id, i)); tell();
      return save((s) => { s.delete(range()); items.forEach((item, i) => s.put({ order: i, item } satisfies Row, `${name}/${item.id}`)); });
    },
  };
}
