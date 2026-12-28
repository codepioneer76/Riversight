'use client';
import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '@/lib/persistentStore';
import { DEMO_RULES, RULE_LIMITS, isDemoRule, readRule, ruleBook, type AlertRule, type RuleBook } from '@/lib/rules/rules';

/** The user's rules, which demonstration rules are off, and how repeats are folded. */
export interface RuleSettings { own: AlertRule[]; demoOff: string[]; quietHours: number }
const INITIAL: RuleSettings = { own: [], demoOff: [], quietHours: 0 };
export const QUIET = [0, 1, 3, 6, 12, 24] as const;

export function readRules(x: unknown): RuleSettings {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  const own = (Array.isArray(r.own) ? r.own : []).slice(0, RULE_LIMITS.rules).map(readRule).filter((v): v is AlertRule => v !== null);
  return { own, demoOff: Array.isArray(r.demoOff) ? DEMO_RULES.map((d) => d.id).filter((id) => (r.demoOff as unknown[]).includes(id)) : [], quietHours: QUIET.find((q) => q === r.quietHours) ?? 0 };
}
export const ruleStore = createPersistentStore<RuleSettings>('riversight.rules.v1', INITIAL, readRules);
export const useRules = () => useSyncExternalStore(ruleStore.subscribe, ruleStore.getSnapshot, ruleStore.getServerSnapshot);

/** Demonstration rules judge simulated data only. Imported data is judged only by rules the user wrote. */
export function bookFor(s: RuleSettings, data: 'simulated' | 'imported'): RuleBook {
  return ruleBook(data === 'imported' ? s.own : [...DEMO_RULES.filter((r) => !s.demoOff.includes(r.id)), ...s.own]);
}
export const allRules = (s: RuleSettings): AlertRule[] => [...s.own, ...DEMO_RULES.map((r) => ({ ...r, enabled: !s.demoOff.includes(r.id) }))];
export const saveRule = (rule: AlertRule) => ruleStore.set((s) => ({ ...s, own: s.own.some((r) => r.id === rule.id) ? s.own.map((r) => (r.id === rule.id ? rule : r)) : [...s.own, rule].slice(0, RULE_LIMITS.rules) }));
export const removeRule = (id: string) => ruleStore.set((s) => ({ ...s, own: s.own.filter((r) => r.id !== id) }));
export const switchRule = (rule: AlertRule, enabled: boolean) => ruleStore.set((s) => (isDemoRule(rule)
  ? { ...s, demoOff: enabled ? s.demoOff.filter((id) => id !== rule.id) : [...s.demoOff, rule.id] }
  : { ...s, own: s.own.map((r) => (r.id === rule.id ? { ...r, enabled } : r)) }));

/** Which events have been acknowledged or resolved. Kept for the record and for imported data, whose events come back every time. */
export interface Handled { acknowledged: string[]; resolved: string[] }
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(-3000) : []);
export const handledStore = createPersistentStore<Handled>('riversight.event-handling.v1', { acknowledged: [], resolved: [] }, (x) => {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  return { acknowledged: ids(r.acknowledged), resolved: ids(r.resolved) };
});
