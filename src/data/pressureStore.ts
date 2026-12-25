'use client';
import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '@/lib/persistentStore';

/** Settings for one series. Numbers are kept as typed. An empty limit is no limit. */
export interface PressureSetup { baseline: string; limits: Array<{ name: string; value: string }>; mean: number }
export interface PressureBook { source: string; setups: Record<string, PressureSetup> }
export const SKETCH = 'sketch';
/** Values that came with the stored sketch. They have no cited source, and they are never offered for imported data. */
export const SKETCH_SETUP: PressureSetup = { baseline: '0', limits: [{ name: 'Warning', value: '20' }, { name: 'High', value: '50' }, { name: 'Alarm', value: '80' }], mean: 5 };
export const BLANK_SETUP: PressureSetup = { baseline: '', limits: [{ name: 'Limit 1', value: '' }, { name: 'Limit 2', value: '' }, { name: 'Limit 3', value: '' }], mean: 5 };

const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
const text = (v: unknown, max: number, d: string) => (typeof v === 'string' ? v.slice(0, max) : d);
const store = createPersistentStore<PressureBook>('riversight.pressure.v1', { source: SKETCH, setups: {} }, (x) => {
  const r = rec(x);
  return { source: text(r.source, 200, SKETCH), setups: Object.fromEntries(Object.entries(rec(r.setups)).slice(0, 100).map(([k, v]) => { const s = rec(v), l = Array.isArray(s.limits) ? s.limits.map(rec) : []; return [k, { baseline: text(s.baseline, 40, ''), mean: typeof s.mean === 'number' && s.mean >= 1 && s.mean <= 100 ? Math.round(s.mean) : 5, limits: BLANK_SETUP.limits.map((b, i) => ({ name: text(l[i]?.name, 40, b.name), value: text(l[i]?.value, 40, '') })) }]; })) };
});
export function usePressure() {
  const b = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const fresh = b.source === SKETCH ? SKETCH_SETUP : BLANK_SETUP;
  return { source: b.source, setup: b.setups[b.source] ?? fresh, choose: (source: string) => store.set((p) => ({ ...p, source })), change: (c: Partial<PressureSetup>) => store.set((p) => ({ ...p, setups: { ...p.setups, [p.source]: { ...(p.setups[p.source] ?? fresh), ...c } } })), restore: () => store.set((p) => ({ ...p, setups: Object.fromEntries(Object.entries(p.setups).filter(([k]) => k !== p.source)) })) };
}
