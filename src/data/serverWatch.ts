'use client';
import type { HealthReport, SenderInfo, ServerEvent, ServerRule, Watch, WriteLogEntry } from '@/lib/api/storageTypes';
import type { AlertRule } from '@/lib/rules/rules';
import type { Station } from '@/types/station';
import { ask } from './serverStore';

export interface ServerRules { rules: ServerRule[]; watches: Watch[]; savedAt: number | null; passesOn: boolean }
export interface ServerWatchState extends ServerRules { events: ServerEvent[]; silent: Array<{ station: string; since: number }>; writes: WriteLogEntry[]; senders: SenderInfo[]; reports: HealthReport[] }

export async function loadWatch(): Promise<ServerWatchState> {
  const [rules, seen, log, who, devices] = await Promise.all([ask<ServerRules>('rules'), ask<Pick<ServerWatchState, 'events' | 'silent'>>('events?limit=300'), ask<Pick<ServerWatchState, 'writes'>>('log?limit=200'), ask<Pick<ServerWatchState, 'senders'>>('senders'), ask<Pick<ServerWatchState, 'reports'>>('health')]);
  return { ...rules, ...seen, writes: log.writes, senders: who.senders, reports: devices.reports };
}
export const saveWatch = (rules: ServerRule[], watches: Watch[]) => ask<ServerRules>('rules', { method: 'PUT', body: { rules, watches } });
/** The key is in this answer and nowhere else. */
export const makeSender = (name: string, station: string | null) => ask<{ key: string }>('senders', { method: 'POST', body: { name, station } });
export const endSender = (id: number) => ask(`senders/${id}`, { method: 'DELETE' });

/** The user's rules with station codes in place of the ids of this browser. Rules whose stations are all gone are left out and named. */
export function toServerRules(rules: readonly AlertRule[], stations: readonly Pick<Station, 'id' | 'code'>[]): { rules: ServerRule[]; left: string[] } {
  const code = new Map(stations.map((s) => [s.id, s.code])), left: string[] = [];
  const out = rules.flatMap(({ stationIds, ...r }): ServerRule[] => {
    const codes = stationIds === null ? null : stationIds.flatMap((id) => code.get(id) ?? []);
    if (codes?.length === 0) { left.push(r.name); return []; }
    return [{ ...r, stations: codes }];
  });
  return { rules: out, left };
}
/** The same rules in the same order, whatever the order of their parts. */
export const sameRules = (a: readonly ServerRule[], b: readonly ServerRule[]) => { const key = (r: ServerRule) => JSON.stringify([r.id, r.name, r.metric, r.stations, r.side, r.value, r.severity, r.hold, r.enabled, r.basis]); return a.length === b.length && a.every((r, i) => key(r) === key(b[i])); };
