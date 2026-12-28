import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createCollection, type Collection } from './collection';
import { createBackup, deleteEverything, labelOf, readBackup, restoreBackup, storedCollections, type Collections } from './backup';

class Memory { private m = new Map<string, string>(); full = false; get length() { return this.m.size; } getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { if (this.full) throw new Error('full'); this.m.set(k, v); (this as Record<string, unknown>)[k] = v; } removeItem(k: string) { this.m.delete(k); delete (this as Record<string, unknown>)[k]; } }
const storage = () => { const s = new Memory(); Object.defineProperty(s, 'm', { enumerable: false }); Object.defineProperty(s, 'full', { enumerable: false, writable: true }); return s as unknown as Storage & { full: boolean }; };
interface Item { id: string; v: number }
let n = 0, all: Collections, store: Collection<Item>;
beforeEach(async () => { store = createCollection<Item>(`backup${n++}`, (x) => (typeof (x as Item)?.v === 'number' ? (x as Item) : null), { max: 9 }); all = { dataset: { label: 'Datasets', store: store as unknown as Collection<{ id: string }> } }; await store.ready(); });

describe('backup', () => {
  it('holds both stores, and brings both back', async () => {
    const s = storage(); s.setItem('riversight.notes.v1', '[]'); s.setItem('other', 'x'); await store.put({ id: 'a', v: 1 });
    const file = await createBackup(s, all, 't', '2026-12-25'), b = readBackup(file); if (!b.ok) throw new Error(b.error);
    expect(b.items).toEqual([['riversight.notes.v1', '[]']]);
    await deleteEverything(s, all);
    expect([s.getItem('riversight.notes.v1'), s.getItem('other'), store.getSnapshot()]).toEqual([null, 'x', []]);
    expect(await restoreBackup(s, all, b)).toEqual({ ok: true, rejected: 0 });
    expect([s.getItem('riversight.notes.v1'), store.getSnapshot()]).toEqual(['[]', [{ id: 'a', v: 1 }]]);
    expect((await storedCollections(all))[0]).toMatchObject({ label: 'Datasets', count: 1 });
  });
  it('leaves out items that fail their checks, and says how many', async () => { expect(await restoreBackup(storage(), all, { items: [], collections: { dataset: [{ id: 'a', v: 1 }, { id: 'b' }] }, createdAt: '' })).toEqual({ ok: true, rejected: 1 }); });
  it('puts everything back when there is no room', async () => {
    const s = storage(); s.setItem('riversight.notes.v1', 'old'); await store.put({ id: 'a', v: 1 });
    const set = s.setItem.bind(s); let first = true;
    s.setItem = (k: string, v: string) => { if (first) { first = false; throw new Error('full'); } set(k, v); };
    expect((await restoreBackup(s, all, { items: [['riversight.notes.v1', 'new']], collections: { dataset: [] }, createdAt: '' })).ok).toBe(false);
    expect([s.getItem('riversight.notes.v1'), store.getSnapshot()]).toEqual(['old', [{ id: 'a', v: 1 }]]);
  });
  it('reads a backup of the version before, and refuses others', () => {
    expect(readBackup('{"format":"riversight-backup-1","items":{"riversight.datasets.v1":"[]"}}')).toMatchObject({ ok: true, collections: {} });
    for (const bad of ['x', '{}', '{"format":"riversight-backup-2","items":{"evil":"1"}}', '{"format":"riversight-backup-2","items":{"riversight.a":"1"},"collections":{"dataset":3}}']) expect(readBackup(bad).ok).toBe(false);
  });
  it('every store has a label', () => { for (const k of ['rules.v1', 'event-handling.v1', 'analysis.v1', 'forecast.v1', 'mappings.v1', 'pressure.v1', 'workspace.v2']) expect(labelOf(`riversight.${k}`)).not.toMatch(/earlier version/); });
});
