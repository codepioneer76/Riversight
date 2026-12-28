'use client';
import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '@/lib/persistentStore';

/** The order of `sections` is the order in the report. Unknown names are dropped where they are used. */
export interface ReportSetup { title: string; author: string; remarks: string; sections: string[]; stationIds: string[] }
const INITIAL: ReportSetup = { title: 'River monitoring summary', author: '', remarks: '', sections: ['sources', 'statistics', 'chart', 'rules', 'events', 'quality', 'verification'], stationIds: ['STN-001', 'STN-002', 'STN-005'] };
const text = (v: unknown, max: number, d: string) => (typeof v === 'string' ? v.slice(0, max) : d);
const list = (v: unknown, d: string[]) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))].slice(0, 30) : d);

const store = createPersistentStore<ReportSetup>('riversight.report.v1', INITIAL, (x) => {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  return { title: text(r.title, 160, INITIAL.title), author: text(r.author, 160, ''), remarks: text(r.remarks, 8000, ''), sections: list(r.sections, INITIAL.sections), stationIds: list(r.stationIds, INITIAL.stationIds) };
});
export function useReportSetup() {
  const setup = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return { ...setup, change: (c: Partial<ReportSetup>) => store.set((s) => ({ ...s, ...c })) };
}
