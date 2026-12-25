'use client';
import { useSyncExternalStore } from 'react';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { mockStations } from '@/data/mockStations';
import { createPersistentStore } from '@/lib/persistentStore';
import type { Station, StationStatus } from '@/types/station';

export interface StationChange { status?: Extract<StationStatus, 'active' | 'maintenance' | 'inactive'>; off: ThresholdMetric[] }
export const LOG_KINDS = { inspection: 'Inspection', calibration: 'Calibration', repair: 'Repair', note: 'Note' } as const;
export type LogKind = keyof typeof LOG_KINDS;
export interface LogEntry { id: string; stationId: string; kind: LogKind; text: string; at: string }
export interface StationBook { changes: Record<string, StationChange>; log: LogEntry[] }

const EMPTY: StationBook = { changes: {}, log: [] };
const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;

export function readStationBook(x: unknown): StationBook {
  const r = rec(x), changes: StationBook['changes'] = {};
  for (const s of mockStations) {
    const c = rec(rec(r.changes)[s.id]);
    const status = (['active', 'maintenance', 'inactive'] as const).find((v) => v === c.status);
    const off = Array.isArray(c.off) ? s.sensors.filter((m) => (c.off as unknown[]).includes(m)) : [];
    if (status || off.length) changes[s.id] = { ...(status && { status }), off };
  }
  const log = (Array.isArray(r.log) ? r.log : []).slice(0, 500).flatMap((e): LogEntry[] => {
    const { id, stationId, kind, text, at } = rec(e);
    return typeof id === 'string' && mockStations.some((s) => s.id === stationId) && typeof kind === 'string' && Object.hasOwn(LOG_KINDS, kind) && typeof text === 'string' && text.length <= 2000 && typeof at === 'string'
      ? [{ id, stationId: stationId as string, kind: kind as LogKind, text, at }] : [];
  });
  return { changes, log };
}

export const stationStore = createPersistentStore<StationBook>('riversight.stations.v1', EMPTY, readStationBook);
export const useStationBook = () => useSyncExternalStore(stationStore.subscribe, stationStore.getSnapshot, stationStore.getServerSnapshot);

/** The demonstration stations with the user's changes applied. A switched-off sensor is absent. */
export const applyChanges = (changes: StationBook['changes']): Station[] => mockStations.map((s) => {
  const c = changes[s.id];
  return c ? { ...s, status: c.status ?? s.status, sensors: s.sensors.filter((m) => !c.off.includes(m)) } : s;
});
