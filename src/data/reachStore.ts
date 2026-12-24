'use client';
import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '@/lib/persistentStore';
import { REACH } from '@/lib/reach/syntheticReach';

/** What the 3D, section, depth and hydraulics workspaces are looking at, so they always agree. */
export interface ReachView { stage: number; station: number; channelWidth: number; draught: number; clearance: number }

export const STAGE_RANGE = [-3, 4] as const;
const INITIAL: ReachView = { stage: 0, station: 31, channelWidth: 60, draught: 2, clearance: 0.5 };
const clamp = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

const store = createPersistentStore<ReachView>('riversight.reach.v1', INITIAL, (x) => {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  return {
    stage: clamp(r.stage, STAGE_RANGE[0], STAGE_RANGE[1], INITIAL.stage),
    station: Math.round(clamp(r.station, 0, REACH.stations - 1, INITIAL.station)),
    channelWidth: clamp(r.channelWidth, 10, 200, INITIAL.channelWidth),
    draught: clamp(r.draught, 0.5, 6, INITIAL.draught),
    clearance: clamp(r.clearance, 0, 3, INITIAL.clearance),
  };
});

const setView = (change: Partial<ReachView>) => store.set((v) => ({ ...v, ...change }));

export function useReachView() {
  const view = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return { ...view, setView };
}
