/** Everything the application keeps in this browser, as one file. */
export const PREFIX = 'riversight';
export const FORMAT = 'riversight-backup-1';
export interface StoredItem { key: string; label: string; bytes: number }

const LABELS: Record<string, string> = {
  'riversight.workspace': 'Tabs, panels, pane sizes and layouts', 'riversight.timeline': 'Range, clock and scenario in use', 'riversight.datasets': 'Imported datasets', 'riversight.stations': 'Station changes and log',
  'riversight.river-scenarios': 'River scenarios', 'riversight.incidents': 'Incidents', 'riversight.methods': 'Typed-in methods', 'riversight.method-inputs': 'Values entered for methods', 'riversight.river-training': 'Engineering cases',
  'riversight.notes': 'Research notes', 'riversight.map': 'Map layers and drawings', 'riversight.reach': 'Reach, water level and channel', 'riversight.spurs': 'Sketched walls', 'riversight.report': 'Report settings',
};
const isOurs = (key: string) => key.startsWith(PREFIX);
/** The name before the version, so a later version of the same data keeps its label. */
export const labelOf = (key: string) => (key.includes('theme') ? 'Theme' : Object.entries(LABELS).sort((a, b) => b[0].length - a[0].length).find(([k]) => key.startsWith(`${k}.`))?.[1] ?? 'Data from an earlier version');

export function storedItems(storage: Storage): StoredItem[] {
  return Object.keys(storage).filter(isOurs).map((key) => ({ key, label: labelOf(key), bytes: 2 * (key.length + (storage.getItem(key)?.length ?? 0)) })).sort((a, b) => b.bytes - a.bytes);
}
export function createBackup(storage: Storage, version: string, at: string): string {
  return JSON.stringify({ format: FORMAT, version, createdAt: at, items: Object.fromEntries(Object.keys(storage).filter(isOurs).map((k) => [k, storage.getItem(k)])) }, null, 1);
}

export type BackupResult = { ok: true; items: Array<[string, string]>; createdAt: string } | { ok: false; error: string };
/** Reads a backup file. Each store checks its own data again when it loads, so a damaged item cannot break the application. */
export function readBackup(text: string): BackupResult {
  let file: unknown;
  try { file = JSON.parse(text); } catch { return { ok: false, error: 'This file is not JSON.' }; }
  const f = (typeof file === 'object' && file !== null ? file : {}) as Record<string, unknown>;
  if (f.format !== FORMAT || typeof f.items !== 'object' || f.items === null) return { ok: false, error: 'This is not a RIVERSIGHT backup.' };
  const items = Object.entries(f.items as Record<string, unknown>);
  if (items.length === 0 || !items.every((e): e is [string, string] => isOurs(e[0]) && typeof e[1] === 'string')) return { ok: false, error: 'The backup is damaged or holds data that is not from RIVERSIGHT.' };
  return { ok: true, items, createdAt: typeof f.createdAt === 'string' ? f.createdAt.slice(0, 10) : 'an unknown day' };
}
/** Replaces everything. If the browser runs out of room, what was there before is put back. */
export function restoreBackup(storage: Storage, items: Array<[string, string]>): boolean {
  const before = Object.keys(storage).filter(isOurs).map((k): [string, string] => [k, storage.getItem(k)!]);
  const clear = () => Object.keys(storage).filter(isOurs).forEach((k) => storage.removeItem(k));
  try { clear(); items.forEach(([k, v]) => storage.setItem(k, v)); return true; }
  catch { clear(); before.forEach(([k, v]) => storage.setItem(k, v)); return false; }
}
