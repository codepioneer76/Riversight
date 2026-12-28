'use client';
import { useMemo, useSyncExternalStore } from 'react';
import { between } from '@/lib/series/archive';
import type { TelemetryReading } from '@/types/telemetry';
import { telemetryStore } from './telemetryStore';

export type Trend = 'rising' | 'falling' | 'stable';

/** Last value against the one four readings earlier, with a 1 % dead band. */
export function computeTrend(values: number[]): Trend {
  if (values.length < 3) return 'stable';
  const recent = values.slice(-5);
  const diff = recent[recent.length - 1] - recent[0];
  if (Math.abs(diff) <= 0.01 * Math.abs(recent[0])) return 'stable';
  return diff > 0 ? 'rising' : 'falling';
}

const useStore = () => useSyncExternalStore(telemetryStore.subscribe, telemetryStore.getSnapshot, telemetryStore.getServerSnapshot);
const NONE: TelemetryReading[] = [], NOTHING: Record<string, TelemetryReading[]> = {};

export function useTelemetry(stationId: string) {
  const { history: all, ...rest } = useStore();
  const history = all[stationId] ?? NONE;
  return { ...rest, all, history, current: history.length > 0 ? history[history.length - 1] : null, setIsLive: telemetryStore.setLive };
}

export const useTelemetryState = useStore;
/** Everything but the clock, the readings up to it and their events. A component that uses this is not redrawn while the clock plays. */
export const useTelemetryFrame = () => useSyncExternalStore(telemetryStore.subscribe, telemetryStore.getFrame, telemetryStore.getServerFrame);
/** Only the clock. For small parts that follow it, so that what is around them need not redraw. */
export const useCursor = () => useSyncExternalStore(telemetryStore.subscribe, () => telemetryStore.getSnapshot().cursor, () => telemetryStore.getServerSnapshot().cursor);

/** Readings that charts and statistics cover: the chosen range, or the last minutes of the live feed. */
export function useRangeReadings(): Record<string, TelemetryReading[]> {
  const { mode, stations, archive, from, to } = useTelemetryFrame();
  const history = useSyncExternalStore(telemetryStore.subscribe, () => { const s = telemetryStore.getSnapshot(); return s.mode === 'live' ? s.history : NOTHING; }, () => NOTHING);
  const range = useMemo(() => (mode === 'live' ? null : Object.fromEntries(stations.filter((s) => s.status === 'active').map((s) => [s.id, between(archive.rows(s.id), from, to)]))), [mode, stations, archive, from, to]);
  return range ?? history;
}

/** What the readings on screen are, for the heading of a workspace. */
export function useDataLabel(simulated: string): { kind: 'simulated' | 'imported'; text: string } {
  const { mode, stations, archive } = useTelemetryFrame();
  if (mode !== 'data') return { kind: 'simulated', text: simulated };
  const sources = stations.flatMap((s) => archive.sources(s.id)), natures = new Set(sources.map((s) => s.nature));
  const said = natures.size === 1 ? { observed: 'stated by you to be observations', model: 'stated by you to be model output', simulated: 'simulated, not observations', unstated: 'with nothing stated about how they were made' }[sources[0].nature] : 'of more than one kind; see each station';
  return { kind: 'imported', text: `${stations.length} station${stations.length === 1 ? '' : 's'}, ${sources.length} dataset${sources.length === 1 ? '' : 's'}, ${said}. Not checked by RIVERSIGHT.` };
}
