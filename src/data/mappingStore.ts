'use client';
import { useSyncExternalStore } from 'react';
import { SENSOR_METRICS } from '@/lib/constants';
import type { Field } from '@/lib/datasets/dataset';
import { TIME_FORMATS, type SeriesOptions, type TimeFormat } from '@/lib/datasets/timeSeries';
import { createPersistentStore } from '@/lib/persistentStore';

/** How one kind of file is read, saved so that the next file with the same columns needs no work. */
export interface Mapping {
  id: string;
  name: string;
  time: string;
  /** Measure and unit by column name. A column that is not here is left out. */
  fields: Record<string, Field>;
  format: TimeFormat;
  offset: number | null;
  missing: string[];
  duplicates: SeriesOptions['duplicates'];
  malformed: SeriesOptions['malformed'];
  sort: boolean;
}
const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
const text = (v: unknown, max = 100): v is string => typeof v === 'string' && v.length <= max;

function readMapping(x: unknown): Mapping | null {
  const r = rec(x);
  if (!text(r.id) || !text(r.name) || !text(r.time, 300) || typeof r.format !== 'string' || !Object.hasOwn(TIME_FORMATS, r.format)) return null;
  const fields = Object.fromEntries(Object.entries(rec(r.fields)).slice(0, 40).map(([k, v]) => { const f = rec(v); return [k, { metric: SENSOR_METRICS.find((m) => m.key === f.metric)?.key ?? null, unit: text(f.unit, 40) ? f.unit : '' }]; }));
  return {
    id: r.id, name: r.name, time: r.time, fields, format: r.format as TimeFormat, offset: typeof r.offset === 'number' && Math.abs(r.offset) <= 900 ? r.offset : null, missing: (Array.isArray(r.missing) ? r.missing : []).filter((m): m is string => text(m, 20)).slice(0, 10),
    duplicates: (['first', 'last', 'mean'] as const).find((d) => d === r.duplicates) ?? 'refuse', malformed: r.malformed === 'skip' ? 'skip' : 'refuse', sort: r.sort === true,
  };
}
const NONE: Mapping[] = [];
const store = createPersistentStore<Mapping[]>('riversight.mappings.v1', NONE, (x) => (Array.isArray(x) ? x.slice(0, 40).map(readMapping).filter((m): m is Mapping => m !== null) : NONE));
export const useMappings = () => useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
export const saveMapping = (m: Mapping) => store.set((l) => [...l.filter((x) => x.name !== m.name), m].slice(-40));
export const removeMapping = (id: string) => store.set((l) => l.filter((m) => m.id !== id));
/** The saved mapping whose columns are all in this file. */
export const mappingFor = (header: string[], all: Mapping[]) => all.findLast((m) => header.includes(m.time) && Object.keys(m.fields).every((c) => header.includes(c)));
export function optionsFrom(m: Mapping, header: string[]): SeriesOptions {
  const time = header.indexOf(m.time);
  return { time, use: header.map((_, i) => i).filter((i) => i !== time && Object.hasOwn(m.fields, header[i])), format: m.format, offset: m.offset, missing: m.missing, duplicates: m.duplicates, malformed: m.malformed, sort: m.sort };
}
