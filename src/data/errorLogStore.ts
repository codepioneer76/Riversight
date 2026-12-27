'use client';
import { useSyncExternalStore } from 'react';
import { siteConfig } from '@/config/siteConfig';
import type { ServerFault } from '@/lib/api/storageTypes';
import { createPersistentStore } from '@/lib/persistentStore';
import { ask } from './serverStore';

/** Faults of the program itself, noticed in this browser. They stay here unless the user has them sent to the server of this page. `unsent`: times not sent yet. */
export interface Fault { at: string; message: string; page: string; version: string; times: number; unsent?: number }
export const MAX_FAULTS = 50;
const NONE: Fault[] = [];
const text = (v: unknown, most: number): v is string => typeof v === 'string' && v.length <= most;
export const readFaults = (x: unknown): Fault[] => (Array.isArray(x) ? x : []).filter((f): f is Fault => typeof f === 'object' && f !== null && text(f.at, 40) && text(f.message, 400) && text(f.page, 200) && text(f.version, 40) && Number.isInteger(f.times) && f.times > 0 && (f.unsent === undefined || (Number.isInteger(f.unsent) && f.unsent >= 0))).slice(0, MAX_FAULTS);
const store = createPersistentStore<Fault[]>('riversight.faults.v1', NONE, readFaults);
export const useFaults = () => useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
export const allFaults = () => store.getSnapshot();
export const clearFaults = () => store.set([]);

/** The same fault on the same page is counted, not repeated. An address keeps its path only, so no typed text is stored. */
export function noteFault(error: unknown, page: string) {
  const message = (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 400), at = new Date().toISOString();
  store.set((l) => { const old = l.find((f) => f.message === message && f.page === page && f.version === siteConfig.version); return [{ at, message, page, version: siteConfig.version, times: (old?.times ?? 0) + 1, unsent: (old?.unsent ?? old?.times ?? 0) + 1 }, ...l.filter((f) => f !== old)].slice(0, MAX_FAULTS); });
  void sendFaults();
}

/* ---------- to the user's own server, only when switched on ---------- */

const sending = createPersistentStore<{ on: boolean }>('riversight.faults.send.v1', { on: false }, (x) => ({ on: (x as { on?: unknown } | null)?.on === true }));
export const useSendsFaults = () => useSyncExternalStore(sending.subscribe, sending.getSnapshot, sending.getServerSnapshot).on;
/** Family and system of a browser, without the many other numbers that could tell one person from another. */
export function browserName(agent: string): string {
  const b = /(Edg|OPR|Firefox|Chrome)\/(\d+)/.exec(agent) ?? /(Version)\/(\d+).*Safari/.exec(agent), os = /Windows|Android|iPhone|iPad|Mac OS X|CrOS|Linux/.exec(agent)?.[0];
  const edge = /(Edg|OPR)\/(\d+)/.exec(agent) ?? b, name = { Edg: 'Edge', OPR: 'Opera', Firefox: 'Firefox', Chrome: 'Chrome', Version: 'Safari' }[edge?.[1] ?? ''];
  return `${name ? `${name} ${edge![2]}` : 'Another browser'}${os ? ` on ${os.replace('Mac OS X', 'macOS')}` : ''}`;
}
let busy = false;
/** Sends what was not sent yet. What does not arrive stays marked and goes with the next one. Returns what went wrong, or null. */
export async function sendFaults(): Promise<string | null> {
  const list = sending.getSnapshot().on && !busy ? store.getSnapshot().filter((f) => (f.unsent ?? f.times) > 0) : [];
  if (!list.length) return null;
  busy = true;
  try {
    await ask('faults', { method: 'POST', body: { browser: browserName(navigator.userAgent), faults: list.map((f) => ({ message: f.message, page: f.page.split(/[?#]/)[0] || '/', version: f.version, times: f.unsent ?? f.times })) } });
    store.set((now) => now.map((f) => { const sent = list.find((x) => x.message === f.message && x.page === f.page && x.version === f.version); return sent ? { ...f, unsent: f.times - sent.times } : f; }));
    return null;
  } catch (e) { return e instanceof Error ? e.message : 'The faults could not be sent.'; } finally { busy = false; }
}
export async function setSendsFaults(on: boolean): Promise<string | null> { sending.set({ on }); return on ? sendFaults() : null; }
export const serverFaults = async () => (await ask<{ faults: ServerFault[] }>('faults')).faults;
export const clearServerFaults = () => ask('faults', { method: 'DELETE' });
