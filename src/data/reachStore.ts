'use client';
import { useSyncExternalStore } from 'react';
import { allDatasets, useDatasets } from '@/data/datasetStore';
import { createPersistentStore } from '@/lib/persistentStore';
import { SYNTHETIC, SYNTHETIC_ID, levelAt, surveyReach, type Reach } from '@/lib/reach/reach';

/** What the 3D, section, depth and design workspaces are looking at, so they always agree. */
export interface ReachView { reachId: string; /** Level at the first section, m. */ stage: number; /** Fall of the water surface, m in each km. */ fall: number; station: number; channelWidth: number; draught: number; clearance: number }

/** Steeper than this, a river is a mountain stream and none of these tools fits it. */
export const MOST_FALL = 10;
const INITIAL: ReachView = { reachId: SYNTHETIC_ID, stage: 0, fall: 0, station: 31, channelWidth: 60, draught: 2, clearance: 0.5 };
const clamp = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

// The water level and section are fitted to the reach when they are used, because a survey can be removed.
const store = createPersistentStore<ReachView>('riversight.reach.v1', INITIAL, (x) => {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  return {
    reachId: typeof r.reachId === 'string' ? r.reachId : SYNTHETIC_ID,
    stage: clamp(r.stage, -1000, 10_000, INITIAL.stage),
    fall: clamp(r.fall, 0, MOST_FALL, 0),
    station: Math.round(clamp(r.station, 0, 10_000, INITIAL.station)),
    channelWidth: clamp(r.channelWidth, 10, 200, INITIAL.channelWidth),
    draught: clamp(r.draught, 0.5, 6, INITIAL.draught),
    clearance: clamp(r.clearance, 0, 3, INITIAL.clearance),
  };
});

const setView = (change: Partial<Omit<ReachView, 'reachId'>>) => store.set((v) => ({ ...v, ...change }));
export function selectReach(id: string) {
  const d = allDatasets().find((x) => x.id === id && x.kind === 'reach-survey'), reach = d ? surveyReach(d) : SYNTHETIC;
  store.set((v) => ({ ...v, reachId: reach.id, stage: reach.start, fall: 0, station: Math.floor(reach.stations.length / 4) }));
}

export function useReachView() {
  const view = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const survey = useDatasets().find((d) => d.id === view.reachId && d.kind === 'reach-survey');
  const reach: Reach = survey ? surveyReach(survey) : SYNTHETIC;
  const stage = clamp(view.stage, ...reach.stage, reach.start), station = Math.min(view.station, reach.stations.length - 1), here = levelAt(reach.stations, reach.stations[station], stage, view.fall);
  /** Sets the water level as read at the chosen section. */
  const setHere = (v: number) => setView({ stage: clamp(v + stage - here, ...reach.stage, stage) });
  return { ...view, reach, stage, station, here, setHere, setView };
}
