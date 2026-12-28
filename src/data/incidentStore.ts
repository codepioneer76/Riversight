'use client';
import { useSyncExternalStore } from 'react';
import { alertLogStore } from './alertLogStore';
import { createPersistentStore } from '@/lib/persistentStore';

export const INCIDENT_STATUS = { open: 'Open', investigating: 'Investigating', resolved: 'Resolved' } as const;
export type IncidentStatus = keyof typeof INCIDENT_STATUS;
export interface IncidentNote { id: string; text: string; at: string; by?: string }
export interface IncidentEvent { id: string; stationId: string; text: string; time: string }
export interface Incident {
  id: string;
  title: string;
  status: IncidentStatus;
  severity: 'warning' | 'critical';
  owner: string;
  stationId: string | null;
  events: IncidentEvent[];
  notes: IncidentNote[];
  /** What was behind it, and what was done. Both are asked for before it is closed. */
  cause: string;
  outcome: string;
  /** Day of the next look, as YYYY-MM-DD, or empty. */
  reviewOn: string;
  createdAt: string;
  updatedAt: string;
}
export const INCIDENT_LIMITS = { incidents: 200, title: 160, owner: 80, note: 4000, summary: 2000, notes: 200, events: 100 } as const;

const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;

export function readIncident(x: unknown): Incident | null {
  const r = rec(x), L = INCIDENT_LIMITS;
  if (!text(r.id, 100) || !text(r.title, L.title) || !r.title.trim() || !text(r.owner, L.owner) || !text(r.createdAt, 40) || !text(r.updatedAt, 40)) return null;
  if (typeof r.status !== 'string' || !Object.hasOwn(INCIDENT_STATUS, r.status) || (r.severity !== 'warning' && r.severity !== 'critical')) return null;
  const events = (Array.isArray(r.events) ? r.events : []).slice(0, L.events).map(rec).filter((e) => text(e.id, 200) && text(e.stationId, 40) && text(e.text, 300) && text(e.time, 60)) as unknown as IncidentEvent[];
  const notes = (Array.isArray(r.notes) ? r.notes : []).slice(0, L.notes).map(rec).filter((n) => text(n.id, 100) && text(n.text, L.note) && text(n.at, 40)) as unknown as IncidentNote[];
  return { id: r.id, title: r.title, status: r.status as IncidentStatus, severity: r.severity, owner: r.owner, stationId: text(r.stationId, 40) ? r.stationId : null, createdAt: r.createdAt, updatedAt: r.updatedAt, notes: notes.map(({ id, text: t, at, by }) => ({ id, text: t, at, ...(text(by, L.owner) && by && { by }) })), cause: text(r.cause, L.summary) ? r.cause : '', outcome: text(r.outcome, L.summary) ? r.outcome : '', reviewOn: typeof r.reviewOn === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.reviewOn) ? r.reviewOn : '', events: events.map(({ id, stationId, text: t, time }) => ({ id, stationId, text: t, time })) };
}
const NONE: Incident[] = [];
const store = createPersistentStore<Incident[]>('riversight.incidents.v1', NONE, (x) => (Array.isArray(x) ? x.slice(0, INCIDENT_LIMITS.incidents).map(readIncident).filter((i): i is Incident => i !== null) : NONE));
export const useIncidents = () => useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
export const allIncidents = () => store.getSnapshot();

export function openIncident(title: string, severity: Incident['severity'], events: IncidentEvent[]): string | null {
  if (store.getSnapshot().length >= INCIDENT_LIMITS.incidents) return null;
  const now = new Date().toISOString(), id = crypto.randomUUID();
  const stations = new Set(events.map((e) => e.stationId));
  store.set((l) => [{ id, title: title.slice(0, INCIDENT_LIMITS.title), status: 'open', severity, owner: '', cause: '', outcome: '', reviewOn: '', stationId: stations.size === 1 ? [...stations][0] : null, events: events.slice(0, INCIDENT_LIMITS.events), notes: events.length > INCIDENT_LIMITS.events ? [{ id: crypto.randomUUID(), text: `Holds the first ${INCIDENT_LIMITS.events} of the ${events.length} events that were shown.`, at: now }] : [], createdAt: now, updatedAt: now }, ...l]);
  return id;
}
/** Adds events that the incident does not hold yet, and says how many were added. */
export function addToIncident(id: string, events: IncidentEvent[]): number {
  const i = store.getSnapshot().find((x) => x.id === id);
  if (!i) return 0;
  const fresh = events.filter((e) => !i.events.some((x) => x.id === e.id)).slice(0, INCIDENT_LIMITS.events - i.events.length);
  if (fresh.length === 0) return 0;
  const at = new Date().toISOString(), all = [...i.events, ...fresh], stations = new Set(all.map((e) => e.stationId));
  changeIncident(id, { events: all, stationId: stations.size === 1 ? i.stationId : null, notes: [{ id: crypto.randomUUID(), text: `${fresh.length} event${fresh.length === 1 ? '' : 's'} added.`, at }, ...i.notes].slice(0, INCIDENT_LIMITS.notes) });
  return fresh.length;
}
/** One incident as a plain text record. */
export const incidentText = (i: Incident, station: (id: string) => string) => [i.title, `Status: ${INCIDENT_STATUS[i.status]}. Severity: ${i.severity}. Responsible: ${i.owner || 'nobody yet'}`, `Opened ${i.createdAt}, last changed ${i.updatedAt}${i.reviewOn ? `, next look ${i.reviewOn}` : ''}`, `Cause: ${i.cause || 'not stated'}`, `What was done: ${i.outcome || 'not stated'}`, '', 'Events', ...i.events.map((e) => `${e.time}, ${station(e.stationId)}: ${e.text}`), '', 'Log, newest first', ...i.notes.map((n) => `${n.at}${n.by ? `, ${n.by}` : ''}: ${n.text}`), ''].join('\n');
export const changeIncident = (id: string, change: Partial<Omit<Incident, 'id'>>) => store.set((l) => l.map((i) => (i.id === id ? { ...i, ...change, updatedAt: new Date().toISOString() } : i)));
/** Changes an incident and writes one line about it in its log. */
export function logIncident(i: Incident, change: Partial<Omit<Incident, 'id' | 'notes'>>, text: string) {
  const by = alertLogStore.getSnapshot().actor.trim();
  changeIncident(i.id, { ...change, notes: [{ id: crypto.randomUUID(), text, at: new Date().toISOString(), ...(by && { by }) }, ...i.notes].slice(0, INCIDENT_LIMITS.notes) });
}
/** Open, with a day for the next look that has come. */
export const isDue = (i: Incident, today: string) => i.status !== 'resolved' && i.reviewOn !== '' && i.reviewOn <= today;
export const removeIncident = (id: string) => store.set((l) => l.filter((i) => i.id !== id));
