import type { ThresholdMetric } from '@/config/demoThresholds';
import { DEMO_BOOK, judge, type AlertRule, type KnownState, type RuleBook } from '@/lib/rules/rules';
import type { Station } from '@/types/station';
import type { TelemetryReading } from '@/types/telemetry';

export { HOLD_READINGS } from '@/lib/rules/rules';

export interface LimitEvent {
  id: string;
  stationId: string;
  metric: ThresholdMetric;
  state: KnownState;
  previous: KnownState;
  value: number;
  /** The limit that was crossed, and the rule it belongs to. */
  limit: number;
  ruleId: string;
  timestamp: number;
  acknowledged: boolean;
  resolved?: boolean;
  /** Set aside for a while by the user. */
  shelved?: boolean;
  /** Further crossings of the same kind folded into this one. */
  repeats?: number;
}

export type ConfirmedStates = Readonly<Record<string, KnownState>>;
export const stateKey = (stationId: string, metric: ThresholdMetric) => `${stationId}:${metric}`;

/** Readings in a row needed to accept a state. Going back to normal takes the longest hold of the rules. */
const needed = (rules: AlertRule[], state: KnownState, rule: AlertRule | null) => (state !== 'normal' && rule ? rule.hold : Math.max(...rules.map((r) => r.hold)));

function event(stationId: string, metric: ThresholdMetric, rules: AlertRule[], state: KnownState, previous: KnownState, rule: AlertRule | null, r: TelemetryReading): LimitEvent {
  // A worse state names the limit it reached; a better one names the limit it left.
  const left = rules.find((x) => x.severity === previous);
  const by = state === 'normal' || (state === 'warning' && previous === 'critical') ? (left ?? rule ?? rules[0]) : (rule ?? rules[0]);
  return { id: `${stateKey(stationId, metric)}:${r.timestamp}`, stationId, metric, state, previous, value: r[metric], limit: by.value, ruleId: by.id, timestamp: r.timestamp, acknowledged: state === 'normal' };
}

/** Updates the confirmed state of each measure from the latest readings, oldest first, and reports changes at the last one. */
export function detectEvents(station: Station, recent: TelemetryReading[], confirmed: ConfirmedStates, book: RuleBook = DEMO_BOOK): { confirmed: ConfirmedStates; events: LimitEvent[] } {
  const last = recent[recent.length - 1];
  if (!last) return { confirmed, events: [] };
  let next: Record<string, KnownState> | null = null;
  const events: LimitEvent[] = [];
  for (const metric of station.sensors) {
    const rules = book.for(station.id, metric);
    const { state, rule } = judge(rules, last[metric]);
    if (state === 'unknown' || state === 'unset') continue;
    const key = stateKey(station.id, metric), previous = confirmed[key] ?? 'normal';
    if (state === previous) continue;
    let run = 0;
    for (let i = recent.length - 1; i >= 0; i--) { const s = judge(rules, recent[i][metric]).state; if (s === 'unknown') continue; if (s !== state) break; run++; }
    if (run < needed(rules, state, rule)) continue;
    next ??= { ...confirmed };
    next[key] = state;
    events.push(event(station.id, metric, rules, state, previous, rule, last));
  }
  return { confirmed: next ?? confirmed, events };
}

/** Every change in a whole series, in one pass. Missing readings are passed over: they neither hold nor break a state. */
export function scanEvents(station: Station, rows: TelemetryReading[], book: RuleBook): LimitEvent[] {
  const events: LimitEvent[] = [];
  for (const metric of station.sensors) {
    const rules = book.for(station.id, metric);
    if (rules.length === 0) continue;
    let confirmed: KnownState = 'normal', state: KnownState = 'normal', run = 0;
    for (const r of rows) {
      const j = judge(rules, r[metric]);
      if (j.state === 'unknown' || j.state === 'unset') continue;
      run = j.state === state ? run + 1 : 1;
      state = j.state;
      if (state !== confirmed && run >= needed(rules, state, j.rule)) { events.push(event(station.id, metric, rules, state, confirmed, j.rule, r)); confirmed = state; }
    }
  }
  return events.sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * Folds a crossing into the last one of the same station, measure and state when it comes within `quiet` ms of it.
 * The return to normal between the two is dropped with it. Input and output are oldest first.
 */
export function mergeRepeats(events: LimitEvent[], quiet: number): LimitEvent[] {
  if (quiet <= 0) return events;
  const out: Array<LimitEvent | null> = [];
  const last = new Map<string, { index: number; at: number; between: number[] }>();
  for (const e of events) {
    const key = stateKey(e.stationId, e.metric), p = last.get(key);
    const first = p && out[p.index];
    if (p && first && e.state !== 'normal' && e.state === first.state && e.timestamp - p.at <= quiet) {
      p.between.forEach((i) => { out[i] = null; });
      out[p.index] = { ...first, repeats: (first.repeats ?? 0) + 1 };
      p.at = e.timestamp; p.between = [];
      continue;
    }
    out.push(e);
    if (e.state === 'normal') p?.between.push(out.length - 1);
    else last.set(key, { index: out.length - 1, at: e.timestamp, between: [] });
  }
  return out.filter((e): e is LimitEvent => e !== null);
}
