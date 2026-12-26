'use client';
import { useSyncExternalStore } from 'react';
import { siteConfig } from '@/config/siteConfig';
import { createPersistentStore } from '@/lib/persistentStore';

/** Faults of the program itself, noticed in this browser. They stay here; nothing is sent to anyone. */
export interface Fault { at: string; message: string; page: string; version: string; times: number }
export const MAX_FAULTS = 50;
const NONE: Fault[] = [];
const text = (v: unknown, most: number): v is string => typeof v === 'string' && v.length <= most;
export const readFaults = (x: unknown): Fault[] => (Array.isArray(x) ? x : []).filter((f): f is Fault => typeof f === 'object' && f !== null && text(f.at, 40) && text(f.message, 400) && text(f.page, 200) && text(f.version, 40) && Number.isInteger(f.times) && f.times > 0).slice(0, MAX_FAULTS);
const store = createPersistentStore<Fault[]>('riversight.faults.v1', NONE, readFaults);
export const useFaults = () => useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
export const allFaults = () => store.getSnapshot();
export const clearFaults = () => store.set([]);

/** The same fault on the same page is counted, not repeated. An address keeps its path only, so no typed text is stored. */
export function noteFault(error: unknown, page: string) {
  const message = (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 400), at = new Date().toISOString();
  store.set((l) => { const old = l.find((f) => f.message === message && f.page === page && f.version === siteConfig.version); return [{ at, message, page, version: siteConfig.version, times: (old?.times ?? 0) + 1 }, ...l.filter((f) => f !== old)].slice(0, MAX_FAULTS); });
}
