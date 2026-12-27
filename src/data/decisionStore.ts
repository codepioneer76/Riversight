'use client';
import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '@/lib/persistentStore';
import { LIMITS, NO_SCALE, readDecision, readRisk, readScale, type Decision, type Risk, type RiskScale } from '@/lib/decisions';

export interface DecisionBook { decisions: Decision[]; scale: RiskScale; risks: Risk[] }
const EMPTY: DecisionBook = { decisions: [], scale: NO_SCALE, risks: [] };
const list = (x: unknown) => (Array.isArray(x) ? x : []);
/** Questions, criteria and the scale of risk, all written by the user. It begins empty and offers nothing to start from. */
export const decisionStore = createPersistentStore<DecisionBook>('riversight.decisions.v1', EMPTY, (x) => {
  const r = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  return { decisions: list(r.decisions).slice(0, LIMITS.decisions).flatMap((d) => readDecision(d) ?? []), scale: readScale(r.scale), risks: list(r.risks).slice(0, LIMITS.risks).flatMap((d) => readRisk(d) ?? []) };
});
export const useDecisions = () => useSyncExternalStore(decisionStore.subscribe, decisionStore.getSnapshot, decisionStore.getServerSnapshot);
export const allDecisions = () => decisionStore.getSnapshot();
export const changeDecision = (id: string, c: Partial<Decision>) => decisionStore.set((b) => ({ ...b, decisions: b.decisions.map((d) => (d.id === id ? { ...d, ...c, updatedAt: new Date().toISOString() } : d)) }));
