'use client';
import { createPersistentStore } from '@/lib/persistentStore';
import { MEASURES, type Measure, type RuleText } from '@/lib/reach/zones';

const EMPTY: RuleText = { change: 'risen', measure: 'mean', limit: '', least: '', basis: '' };
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
/** The user's own rule for zones of change. It begins empty, because no general limit exists. */
export const zoneRuleStore = createPersistentStore<RuleText>('riversight.zone-rule.v1', EMPTY, (x) => {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  return { change: r.change === 'lowered' ? 'lowered' : 'risen', measure: typeof r.measure === 'string' && Object.hasOwn(MEASURES, r.measure) ? (r.measure as Measure) : 'mean', limit: text(r.limit, 20), least: text(r.least, 20), basis: text(r.basis, 300) };
});
