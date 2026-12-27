/** Everything the application keeps in this browser, as one file. */
import type { Collection } from './collection';

export const PREFIX = 'riversight';
export const FORMAT = 'riversight-backup-2', OLD_FORMAT = 'riversight-backup-1';
export interface StoredItem { key: string; label: string; bytes: number; count?: number }
export type Collections = Record<string, { label: string; store: Collection<{ id: string }> }>;

const LABELS: Record<string, string> = {
  'riversight.workspace': 'Tabs, panels, pane sizes and layouts', 'riversight.timeline': 'Range, clock and scenario in use', 'riversight.datasets': 'Datasets from an earlier version', 'riversight.stations': 'Stations, their changes and log',
  'riversight.river-scenarios': 'River scenarios', 'riversight.incidents': 'Incidents', 'riversight.decisions': 'Decisions, criteria and risks', 'riversight.methods': 'Typed-in methods', 'riversight.method-inputs': 'Values entered for methods', 'riversight.river-training': 'Engineering cases',
  'riversight.notes': 'Research notes', 'riversight.map': 'Map settings and drawings', 'riversight.reach': 'Reach, water level and channel', 'riversight.spurs': 'Sketched walls', 'riversight.report': 'Report settings',
  'riversight.rules': 'Alert rules', 'riversight.zone-rule': 'Your rule for zones of change', 'riversight.alert-log': 'Handling log and shelves', 'riversight.boards': 'Your boards', 'riversight.faults': 'Faults of the program noticed here', 'riversight.server': 'Use of storage on the server', 'riversight.event-handling': 'Acknowledged and resolved events', 'riversight.analysis': 'Choices in Telemetry and history', 'riversight.forecast': 'Forecast settings', 'riversight.mappings': 'Remembered import choices', 'riversight.pressure': 'Pressure analysis settings',
};
const isOurs = (key: string) => key.startsWith(PREFIX);
/** The name before the version, so a later version of the same data keeps its label. */
export const labelOf = (key: string) => (key.includes('theme') ? 'Theme' : Object.entries(LABELS).sort((a, b) => b[0].length - a[0].length).find(([k]) => key.startsWith(`${k}.`))?.[1] ?? 'Data from an earlier version');

export function storedItems(storage: Storage): StoredItem[] {
  return Object.keys(storage).filter(isOurs).map((key) => ({ key, label: labelOf(key), bytes: 2 * (key.length + (storage.getItem(key)?.length ?? 0)) })).sort((a, b) => b.bytes - a.bytes);
}
/** Items in the browser's database, with their size as text. The browser's own bookkeeping is not counted. */
export async function storedCollections(all: Collections): Promise<StoredItem[]> {
  return Promise.all(Object.entries(all).map(async ([key, c]) => { await c.store.ready(); const items = c.store.getSnapshot(); return { key, label: c.label, bytes: items.length ? JSON.stringify(items).length : 0, count: items.length }; }));
}

export async function createBackup(storage: Storage, all: Collections, version: string, at: string): Promise<string> {
  const collections: Record<string, unknown[]> = {};
  for (const [name, c] of Object.entries(all)) { await c.store.ready(); collections[name] = c.store.getSnapshot(); }
  return JSON.stringify({ format: FORMAT, version, createdAt: at, items: Object.fromEntries(Object.keys(storage).filter(isOurs).map((k) => [k, storage.getItem(k)])), collections });
}

export interface Backup { items: Array<[string, string]>; collections: Record<string, unknown[]>; createdAt: string }
export type BackupResult = ({ ok: true } & Backup) | { ok: false; error: string };
/** Reads a backup file, also one from an earlier version. Each store checks its own data again, so a damaged item cannot break the application. */
export function readBackup(text: string): BackupResult {
  let file: unknown;
  try { file = JSON.parse(text); } catch { return { ok: false, error: 'This file is not JSON.' }; }
  const f = (typeof file === 'object' && file !== null ? file : {}) as Record<string, unknown>;
  if ((f.format !== FORMAT && f.format !== OLD_FORMAT) || typeof f.items !== 'object' || f.items === null) return { ok: false, error: 'This is not a RIVERSIGHT backup.' };
  const items = Object.entries(f.items as Record<string, unknown>), collections = f.format === FORMAT ? f.collections : {};
  const damaged = { ok: false as const, error: 'The backup is damaged or holds data that is not from RIVERSIGHT.' };
  if (!items.every((e): e is [string, string] => isOurs(e[0]) && typeof e[1] === 'string')) return damaged;
  if (typeof collections !== 'object' || collections === null || !Object.values(collections).every(Array.isArray)) return damaged;
  if (items.length === 0 && Object.values(collections).every((l) => (l as unknown[]).length === 0)) return damaged;
  return { ok: true, items, collections: collections as Record<string, unknown[]>, createdAt: typeof f.createdAt === 'string' ? f.createdAt.slice(0, 10) : 'an unknown day' };
}

const clear = (storage: Storage) => Object.keys(storage).filter(isOurs).forEach((k) => storage.removeItem(k));
/**
 * Replaces everything. If the browser runs out of room, what was there before is put back.
 * `rejected` counts database items that failed their checks and were left out.
 */
export async function restoreBackup(storage: Storage, all: Collections, b: Backup): Promise<{ ok: boolean; rejected: number }> {
  const before = Object.keys(storage).filter(isOurs).map((k): [string, string] => [k, storage.getItem(k)!]);
  const old: Record<string, Array<{ id: string }>> = {};
  for (const [name, c] of Object.entries(all)) { await c.store.ready(); old[name] = c.store.getSnapshot(); }
  let rejected = 0;
  try {
    clear(storage); b.items.forEach(([k, v]) => storage.setItem(k, v));
    for (const [name, c] of Object.entries(all)) {
      const good = (b.collections[name] ?? []).map(c.store.check).filter((x): x is { id: string } => x !== null);
      rejected += (b.collections[name]?.length ?? 0) - good.length;
      if (!(await c.store.replace(good))) throw new Error('No room.');
    }
    return { ok: true, rejected };
  } catch {
    clear(storage); before.forEach(([k, v]) => storage.setItem(k, v));
    for (const [name, c] of Object.entries(all)) await c.store.replace(old[name]);
    return { ok: false, rejected: 0 };
  }
}
export async function deleteEverything(storage: Storage, all: Collections) { for (const c of Object.values(all)) await c.store.replace([]); clear(storage); }
