'use client';
import { useSyncExternalStore } from 'react';
import { EMPTY_LOG, SHELF_LIMITS, readAlertLog, type AlertLog, type LogEntry, type Shelf } from '@/lib/events/shelf';
import { createPersistentStore } from '@/lib/persistentStore';

export const alertLogStore = createPersistentStore<AlertLog>('riversight.alert-log.v1', EMPTY_LOG, readAlertLog);
export const useAlertLog = () => useSyncExternalStore(alertLogStore.subscribe, alertLogStore.getSnapshot, alertLogStore.getServerSnapshot);
export const changeAlertLog = (change: Partial<Pick<AlertLog, 'actor' | 'notify'>>) => alertLogStore.set((s) => ({ ...s, ...change }));

const entry = (s: AlertLog, action: LogEntry['action'], what: string, reason = ''): LogEntry[] => [{ id: crypto.randomUUID(), at: new Date().toISOString(), action, what: what.slice(0, 600), by: s.actor, reason }, ...s.log].slice(0, SHELF_LIMITS.log);
export const logHandling = (action: LogEntry['action'], what: string) => alertLogStore.set((s) => ({ ...s, log: entry(s, action, what) }));
/** False when there is no room. `what` names the station and measure for the log. */
export function shelve(s: Omit<Shelf, 'id' | 'by' | 'createdAt'>, what: string): boolean {
  if (alertLogStore.getSnapshot().shelves.length >= SHELF_LIMITS.shelves) return false;
  alertLogStore.set((l) => ({ ...l, shelves: [{ ...s, id: crypto.randomUUID(), by: l.actor, createdAt: new Date().toISOString() }, ...l.shelves], log: entry(l, 'shelved', what, s.reason) }));
  return true;
}
/** Ends a shelf at a time on its own clock, so that events before then stay set aside. One that would become empty is removed. */
export const returnShelf = (id: string, now: number, what: string) => alertLogStore.set((l) => ({ ...l, shelves: l.shelves.flatMap((s) => (s.id !== id ? [s] : now > s.from ? [{ ...s, until: Math.min(s.until, now) }] : [])), log: entry(l, 'returned', what) }));
export const clearLog = () => alertLogStore.set((s) => ({ ...s, log: [] }));
