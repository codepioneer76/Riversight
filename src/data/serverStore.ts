'use client';
/**
 * Readings that loggers and scripts sent to the server this page came from. While it is in use, the page asks
 * for new ones every few seconds and shows them in "Your data", beside imported datasets and never beside simulated values.
 */
import { useSyncExternalStore } from 'react';
import type { SnapshotInfo, StorageState, StoredSeries } from '@/lib/api/storageTypes';
import { SENSOR_METRICS } from '@/lib/constants';
import { newDataset, type Dataset } from '@/lib/datasets/dataset';
import { createPersistentStore } from '@/lib/persistentStore';
import { listStations, stationStore } from './stationStore';

export type ServerStatus = 'unknown' | 'unreachable' | 'locked' | Exclude<StorageState, 'ready'> | 'ready';
export interface ServerState { status: ServerStatus; /** Whether "Your data" shows what the server holds. */ on: boolean; series: StoredSeries[]; bytes: number; checkedAt: number | null }
export const POLL = 10_000;
/** Readings kept in the page. The newest of each series come first. */
const ROOM = 400_000, PER_SERIES = 50_000;

const saved = createPersistentStore<{ on: boolean }>('riversight.server.v1', { on: false }, (x) => ({ on: (x as { on?: unknown } | null)?.on === true }));
const EMPTY: ServerState = { status: 'unknown', on: false, series: [], bytes: 0, checkedAt: null };
let state = EMPTY, datasets: Dataset[] = [], seq = -1, timer: ReturnType<typeof setTimeout> | null = null, begun = false, asking: Promise<void> | null = null;
let held = new Map<number, Array<[number, number]>>();
const listeners = new Set<() => void>();
const publish = (c: Partial<ServerState>) => { state = { ...state, ...c }; listeners.forEach((l) => l()); };

export class ServerProblem extends Error { constructor(readonly status: number, message: string) { super(message); } }
/** Asks the server. Throws a message that can be shown. */
export async function ask<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let r: Response;
  try { r = await fetch(`/api/v1/${path}`, { method: init?.method ?? 'GET', cache: 'no-store', signal: AbortSignal.timeout(60_000), ...(init?.body !== undefined && { body: JSON.stringify(init.body), headers: { 'Content-Type': 'application/json' } }) }); }
  catch { throw new ServerProblem(0, 'The server did not answer.'); }
  const b = (await r.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
  if (!r.ok || !b) throw new ServerProblem(r.status, b?.error?.message ?? `The server answered with status ${r.status}.`);
  return b;
}

const labelOf = (s: StoredSeries) => SENSOR_METRICS.find((m) => m.key === s.metric)?.label ?? s.metric;
function build() {
  const stations = listStations(stationStore.getSnapshot());
  datasets = state.series.flatMap((s): Dataset[] => {
    const rows = held.get(s.id), station = stations.find((x) => x.code === s.station);
    if (!rows?.length || !station) return [];
    return [{ ...newDataset({ id: `server:${s.id}`, name: `${s.station} ${labelOf(s).toLowerCase()}, on the server`, kind: 'time-series', source: s.source, columns: ['time', `${labelOf(s)} (${s.unit})`], rows, fields: [{ metric: s.metric, unit: s.unit }], stationId: station.id, nature: s.nature, history: [] }), revision: rows.length + rows[rows.length - 1][0] }];
  });
}
const byTime = (a: [number, number], b: [number, number]) => a[0] - b[0];

async function refresh() {
  try {
    const st = await ask<{ storage: StorageState; allowed: boolean }>('status'), status: ServerStatus = st.storage === 'ready' ? (st.allowed ? 'ready' : 'locked') : st.storage;
    if (status !== 'ready') { held = new Map(); seq = -1; datasets = []; publish({ status, series: [], checkedAt: Date.now() }); return; }
    const { series, bytes } = await ask<{ series: StoredSeries[]; bytes: number }>('series');
    let changed = series.length !== state.series.length;
    if (state.on) {
      const each = Math.min(PER_SERIES, Math.floor(ROOM / Math.max(1, series.length))), fresh = series.filter((s) => !held.has(s.id));
      for (const id of [...held.keys()]) if (!series.some((s) => s.id === id)) { held.delete(id); changed = true; }
      const first = seq < 0;
      for (const s of fresh) { const r = await ask<{ readings: Array<[number, number]>; seq: number }>(`observations?series=${s.id}&limit=${each}`); held.set(s.id, r.readings); if (first) seq = seq < 0 ? r.seq : Math.min(seq, r.seq); changed = true; }
      for (let more = seq >= 0; more;) {
        const r = await ask<{ readings: Array<[number, number, number]>; seq: number; more: boolean }>(`changes?after=${seq}`), add = Map.groupBy(r.readings, (x) => x[0]);
        for (const [id, list] of add) { const old = held.get(id); if (!old) continue; const known = new Set(old.map((x) => x[0])), news = list.flatMap(([, t, v]): Array<[number, number]> => (known.has(t) ? [] : [[t, v]])); if (news.length) { held.set(id, [...old, ...news].sort(byTime).slice(-each)); changed = true; } }
        seq = r.seq; more = r.more;
      }
    } else if (held.size) { held = new Map(); seq = -1; changed = true; }
    state = { ...state, series, bytes, status: 'ready', checkedAt: Date.now() };
    if (changed) build();
    publish({});
  } catch (e) { publish({ status: e instanceof ServerProblem && e.status === 401 ? 'locked' : 'unreachable', checkedAt: Date.now() }); }
}
function schedule() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (listeners.size && state.on) timer = setTimeout(() => { if (document.visibilityState === 'visible') void serverStore.refresh(); else schedule(); }, POLL);
}

export const serverStore = {
  getSnapshot: () => state,
  getServerSnapshot: () => EMPTY,
  /** Time series made from what the server holds. The same list until something changes. */
  datasets: () => datasets,
  subscribe(l: () => void) {
    if (!begun) { begun = true; state = { ...state, on: saved.getSnapshot().on }; if (state.on) void serverStore.refresh(); }
    listeners.add(l); if (!timer) schedule();
    return () => { listeners.delete(l); if (!listeners.size && timer) { clearTimeout(timer); timer = null; } };
  },
  /** One request at a time. */
  refresh: () => (asking ??= refresh().finally(() => { asking = null; schedule(); })),
  /** Stations were added or their codes changed. */
  rebuild() { if (held.size) { build(); publish({}); } },
  async setOn(on: boolean) { saved.set({ on }); publish({ on }); await asking; await serverStore.refresh(); },
  /** Returns what went wrong, or null. */
  async signIn(token: string): Promise<string | null> { try { await ask('session', { method: 'POST', body: { token } }); await asking; await serverStore.refresh(); return null; } catch (e) { return (e as Error).message; } },
  async signOut() { try { await ask('session', { method: 'DELETE' }); } finally { await serverStore.setOn(false); } },
  async removeSeries(id: number): Promise<string | null> { try { await ask(`series/${id}`, { method: 'DELETE' }); await asking; await serverStore.refresh(); return null; } catch (e) { return (e as Error).message; } },
};
export const useServer = () => useSyncExternalStore(serverStore.subscribe, serverStore.getSnapshot, serverStore.getServerSnapshot);

export const listCopies = async () => (await ask<{ snapshots: SnapshotInfo[] }>('snapshots')).snapshots;
export const saveCopy = (name: string, version: string, body: string) => ask<{ id: string }>('snapshots', { method: 'POST', body: { name, version, body } });
export const readCopy = async (id: string) => (await ask<{ body: string }>(`snapshots/${id}`)).body;
export const removeCopy = (id: string) => ask(`snapshots/${id}`, { method: 'DELETE' });
