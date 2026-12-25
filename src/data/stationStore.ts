'use client';
import { useMemo, useSyncExternalStore } from 'react';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { mockStations } from '@/data/mockStations';
import { SENSOR_METRICS } from '@/lib/constants';
import { createPersistentStore } from '@/lib/persistentStore';
import type { Station, StationStatus, StationType } from '@/types/station';

export type UserStatus = Extract<StationStatus, 'active' | 'maintenance' | 'inactive'>;
export const STATUSES: Record<UserStatus, string> = { active: 'Active', maintenance: 'Under maintenance', inactive: 'Switched off' };
export const STATION_TYPES: Record<StationType, string> = { primary: 'Primary', secondary: 'Secondary', reference: 'Reference', temporary: 'Temporary' };

/** The details of a station that can be edited. */
export type StationDetails = Pick<Station, 'name' | 'code' | 'latitude' | 'longitude' | 'riverName' | 'type' | 'elevation' | 'description' | 'basis'>;
export interface StationChange { status?: UserStatus; off: ThresholdMetric[]; edit?: Partial<StationDetails> }
export const LOG_KINDS = { inspection: 'Inspection', calibration: 'Calibration', repair: 'Repair', note: 'Note' } as const;
export type LogKind = keyof typeof LOG_KINDS;
export interface LogEntry { id: string; stationId: string; kind: LogKind; text: string; at: string }
export interface StationBook { own: Station[]; changes: Record<string, StationChange>; archived: string[]; log: LogEntry[] }

export const STATION_LIMITS = { own: 100, name: 80, code: 16, river: 60, description: 500, basis: 300 } as const;
const EMPTY: StationBook = { own: [], changes: {}, archived: [], log: [] };
const METRICS = SENSOR_METRICS.map((m) => m.key);
const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
const str = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

const CODE = /^[A-Z0-9][A-Z0-9-]{1,15}$/;
export type StationErrors = Partial<Record<keyof StationDetails | 'sensors', string>>;
/** What is wrong with a station's details. `others` are the stations it must not clash with. */
export function checkStation(s: StationDetails & { sensors: ThresholdMetric[] }, others: Station[]): StationErrors {
  const e: StationErrors = {};
  const name = s.name.trim().toLowerCase();
  if (!name) e.name = 'Enter a name.';
  else if (others.some((o) => o.name.trim().toLowerCase() === name)) e.name = 'Another station has this name.';
  if (!CODE.test(s.code)) e.code = 'Use 2 to 16 capital letters, digits or hyphens, for example GNG-01.';
  else if (others.some((o) => o.code === s.code)) e.code = 'Another station has this code.';
  if (!Number.isFinite(s.latitude) || Math.abs(s.latitude) > 90) e.latitude = 'Enter decimal degrees from −90 to 90.';
  if (!Number.isFinite(s.longitude) || Math.abs(s.longitude) > 180) e.longitude = 'Enter decimal degrees from −180 to 180.';
  if (s.elevation !== null && (!Number.isFinite(s.elevation) || s.elevation < -500 || s.elevation > 9000)) e.elevation = 'Enter metres from −500 to 9000, or leave it blank.';
  if (s.sensors.length === 0) e.sensors = 'Choose at least one measure.';
  return e;
}

function readOwn(x: unknown): Station | null {
  const s = rec(x);
  if (!str(s.id, 100) || !s.id.startsWith('own-') || !str(s.name, STATION_LIMITS.name) || !str(s.code, STATION_LIMITS.code) || !str(s.riverName, STATION_LIMITS.river) || !str(s.description, STATION_LIMITS.description) || !str(s.installDate, 40)) return null;
  const { latitude, longitude, elevation } = s, sensors = METRICS.filter((m) => Array.isArray(s.sensors) && s.sensors.includes(m));
  if (typeof latitude !== 'number' || typeof longitude !== 'number' || !(elevation === null || typeof elevation === 'number')) return null;
  const type = typeof s.type === 'string' && Object.hasOwn(STATION_TYPES, s.type) ? (s.type as StationType) : 'secondary';
  const station: Station = { id: s.id, name: s.name, code: s.code, latitude, longitude, riverName: s.riverName, type, status: (Object.keys(STATUSES) as UserStatus[]).find((v) => v === s.status) ?? 'active', sensors, installDate: s.installDate, elevation, description: s.description, own: true, basis: str(s.basis, STATION_LIMITS.basis) ? s.basis : '' };
  return Object.keys(checkStation(station, [])).length ? null : station;
}
function readEdit(x: unknown): Partial<StationDetails> | undefined {
  const e = rec(x), out: Partial<StationDetails> = {};
  if (str(e.name, STATION_LIMITS.name) && e.name.trim()) out.name = e.name;
  if (str(e.code, STATION_LIMITS.code) && CODE.test(e.code)) out.code = e.code;
  if (str(e.riverName, STATION_LIMITS.river)) out.riverName = e.riverName;
  if (str(e.description, STATION_LIMITS.description)) out.description = e.description;
  if (typeof e.latitude === 'number' && Math.abs(e.latitude) <= 90) out.latitude = e.latitude;
  if (typeof e.longitude === 'number' && Math.abs(e.longitude) <= 180) out.longitude = e.longitude;
  return Object.keys(out).length ? out : undefined;
}

export function readStationBook(x: unknown): StationBook {
  const r = rec(x), changes: StationBook['changes'] = {};
  for (const s of mockStations) {
    const c = rec(rec(r.changes)[s.id]);
    const status = (['active', 'maintenance', 'inactive'] as const).find((v) => v === c.status);
    const off = Array.isArray(c.off) ? s.sensors.filter((m) => (c.off as unknown[]).includes(m)) : [];
    const edit = readEdit(c.edit);
    if (status || off.length || edit) changes[s.id] = { ...(status && { status }), off, ...(edit && { edit }) };
  }
  const own: Station[] = [];
  for (const o of (Array.isArray(r.own) ? r.own : []).slice(0, STATION_LIMITS.own)) { const s = readOwn(o); if (s && !own.some((p) => p.id === s.id || p.code === s.code)) own.push(s); }
  const known = new Set([...mockStations, ...own].map((s) => s.id));
  const archived = (Array.isArray(r.archived) ? r.archived : []).filter((id): id is string => typeof id === 'string' && known.has(id));
  // One demonstration station always stays, so that the simulated views have something to show.
  if (mockStations.every((s) => archived.includes(s.id))) archived.splice(archived.indexOf(mockStations[0].id), 1);
  const log = (Array.isArray(r.log) ? r.log : []).slice(0, 500).flatMap((e): LogEntry[] => {
    const { id, stationId, kind, text, at } = rec(e);
    return typeof id === 'string' && typeof stationId === 'string' && known.has(stationId) && typeof kind === 'string' && Object.hasOwn(LOG_KINDS, kind) && str(text, 2000) && typeof at === 'string'
      ? [{ id, stationId, kind: kind as LogKind, text, at }] : [];
  });
  return { own, changes, archived, log };
}

export const stationStore = createPersistentStore<StationBook>('riversight.stations.v1', EMPTY, readStationBook);
export const useStationBook = () => useSyncExternalStore(stationStore.subscribe, stationStore.getSnapshot, stationStore.getServerSnapshot);

/** The demonstration stations with the user's changes applied. A switched-off sensor is absent. */
export const applyChanges = (changes: StationBook['changes']): Station[] => mockStations.map((s) => {
  const c = changes[s.id];
  return c ? { ...s, ...c.edit, status: c.status ?? s.status, sensors: s.sensors.filter((m) => !c.off.includes(m)) } : s;
});
/** Every station that is not archived: the demonstration ones first, then the user's. */
export const listStations = (b: StationBook): Station[] => [...applyChanges(b.changes), ...b.own].filter((s) => !b.archived.includes(s.id));
export const listArchived = (b: StationBook): Station[] => [...applyChanges(b.changes), ...b.own].filter((s) => b.archived.includes(s.id));
export function useAllStations(): Station[] { const b = useStationBook(); return useMemo(() => listStations(b), [b]); }
/** Finds a station by id, archived ones included, so that old events and incidents keep their names. */
export const findStation = (id: string | null | undefined): Station | undefined => { const b = stationStore.getSnapshot(); return b.own.find((s) => s.id === id) ?? applyChanges(b.changes).find((s) => s.id === id); };

export const saveStation = (s: Station) => stationStore.set((b) => ({ ...b, own: b.own.some((o) => o.id === s.id) ? b.own.map((o) => (o.id === s.id ? s : o)) : [...b.own, s] }));
/** Changes one demonstration station. A change that leaves it as it was is forgotten. */
export const changeDemo = (id: string, c: Partial<StationChange>) => stationStore.set((b) => {
  const original = mockStations.find((s) => s.id === id)!, next: StationChange = { ...(b.changes[id] ?? { off: [] }), ...c };
  const edit = Object.fromEntries(Object.entries(next.edit ?? {}).filter(([k, v]) => v !== original[k as keyof Station]));
  const kept: StationChange = { off: next.off, ...(next.status && next.status !== original.status && { status: next.status }), ...(Object.keys(edit).length && { edit }) };
  const rest = Object.fromEntries(Object.entries(b.changes).filter(([k]) => k !== id));
  return { ...b, changes: kept.off.length || kept.status || kept.edit ? { ...rest, [id]: kept } : rest };
});
/** True when it was archived. The last demonstration station cannot be. */
export function archiveStation(id: string, archive: boolean): boolean {
  const b = stationStore.getSnapshot();
  if (archive && mockStations.some((s) => s.id === id) && mockStations.filter((s) => !b.archived.includes(s.id)).length <= 1) return false;
  stationStore.set({ ...b, archived: archive ? [...new Set([...b.archived, id])] : b.archived.filter((x) => x !== id) });
  return true;
}
/** Removes one of the user's stations and its log for good. */
export const deleteStation = (id: string) => stationStore.set((b) => ({ ...b, own: b.own.filter((s) => s.id !== id), archived: b.archived.filter((x) => x !== id), log: b.log.filter((e) => e.stationId !== id) }));
