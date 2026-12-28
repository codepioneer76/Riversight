/** Shelving: one measure at one station is set aside for a while, with a reason. Its events are still logged and exported. */
import type { ThresholdMetric } from '@/config/demoThresholds';
import { SENSOR_METRICS } from '@/lib/constants';
import type { LimitEvent } from './detect';

export interface Shelf {
  id: string;
  /** The readings it belongs to: 'live', 'data' for imported readings, or the key of a simulated record. */
  scope: string;
  stationId: string;
  metric: ThresholdMetric;
  /** On the clock of those readings, not the wall clock. */
  from: number; until: number;
  reason: string; by: string; createdAt: string;
}
export const ACTIONS = { acknowledged: 'Acknowledged', resolved: 'Resolved', shelved: 'Shelved', returned: 'Returned from shelf' } as const;
export interface LogEntry { id: string; at: string; action: keyof typeof ACTIONS; what: string; by: string; reason: string }
export const NOTIFY = { off: 'Off', critical: 'Critical only', all: 'Warning and critical' } as const;
export interface AlertLog { shelves: Shelf[]; log: LogEntry[]; /** Typed by the user, never checked. */ actor: string; notify: keyof typeof NOTIFY }
export const SHELF_LIMITS = { shelves: 100, log: 500, reason: 300, actor: 80 } as const;
export const EMPTY_LOG: AlertLog = { shelves: [], log: [], actor: '', notify: 'off' };

export const isShelved = (shelves: Shelf[], scope: string, e: Pick<LimitEvent, 'stationId' | 'metric' | 'timestamp'>) => shelves.some((s) => s.scope === scope && s.stationId === e.stationId && s.metric === e.metric && e.timestamp >= s.from && e.timestamp < s.until);
/** Events that still ask for someone's attention. */
export const isOpen = (e: LimitEvent) => !e.acknowledged && !e.shelved;

export function describeEvent(e: LimitEvent): string {
  const m = SENSOR_METRICS.find((x) => x.key === e.metric)!;
  const what = e.state === 'normal' ? 'returned to normal' : e.previous === 'critical' ? 'eased to warning' : `reached ${e.state}`;
  return `${m.shortLabel} ${what}: ${e.value.toFixed(m.decimals)} ${m.unit}, limit ${e.limit}`;
}

const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
const text = (v: unknown, most: number): v is string => typeof v === 'string' && v.length <= most;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export function readAlertLog(x: unknown): AlertLog {
  const r = rec(x), L = SHELF_LIMITS;
  const shelves = (Array.isArray(r.shelves) ? r.shelves : []).map(rec).filter((s) => text(s.id, 100) && text(s.scope, 400) && text(s.stationId, 100) && SENSOR_METRICS.some((m) => m.key === s.metric) && num(s.from) && num(s.until) && s.until > s.from && text(s.reason, L.reason) && text(s.by, L.actor) && text(s.createdAt, 40)) as unknown as Shelf[];
  const log = (Array.isArray(r.log) ? r.log : []).map(rec).filter((e) => text(e.id, 100) && text(e.at, 40) && typeof e.action === 'string' && Object.hasOwn(ACTIONS, e.action) && text(e.what, 600) && text(e.by, L.actor) && text(e.reason, L.reason)) as unknown as LogEntry[];
  return { shelves: shelves.slice(0, L.shelves), log: log.slice(0, L.log), actor: text(r.actor, L.actor) ? r.actor : '', notify: typeof r.notify === 'string' && Object.hasOwn(NOTIFY, r.notify) ? (r.notify as AlertLog['notify']) : 'off' };
}
