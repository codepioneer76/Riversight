'use client';
import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '@/lib/persistentStore';
import { AS_DRAWN, SHAPE_FIELDS, type RecordShape } from '@/lib/simulation/record';

export interface RiverScenario { id: string; name: string; shape: RecordShape; builtIn?: boolean }
export const BUILT_IN_SCENARIOS: RiverScenario[] = [
  { id: 'drawn', name: 'Record as drawn', shape: AS_DRAWN, builtIn: true },
  { id: 'larger', name: 'Larger floods', shape: { ...AS_DRAWN, flood: 1.35 }, builtIn: true },
  { id: 'dry', name: 'Dry season', shape: { flood: 0.35, sediment: 0.6, lowWater: 1.25, delay: 0 }, builtIn: true },
  { id: 'silt', name: 'Heavy sediment', shape: { ...AS_DRAWN, sediment: 1.6 }, builtIn: true },
];
export const MAX_SCENARIOS = 20;

export function readShape(x: unknown): RecordShape | null {
  if (typeof x !== 'object' || x === null) return null;
  const s = x as Record<string, unknown>;
  for (const [k, f] of Object.entries(SHAPE_FIELDS)) { const v = s[k]; if (typeof v !== 'number' || !(v >= f.min && v <= f.max)) return null; }
  return { flood: s.flood as number, sediment: s.sediment as number, lowWater: s.lowWater as number, delay: s.delay as number };
}
const NONE: RiverScenario[] = [];
const store = createPersistentStore<RiverScenario[]>('riversight.river-scenarios.v1', NONE, (x) =>
  Array.isArray(x) ? x.slice(0, MAX_SCENARIOS).flatMap((v): RiverScenario[] => {
    const r = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>, shape = readShape(r.shape);
    return typeof r.id === 'string' && typeof r.name === 'string' && r.name.trim() && shape ? [{ id: r.id, name: r.name.slice(0, 80), shape }] : [];
  }) : NONE);
export const setRiverScenarios = store.set;
export const allRiverScenarios = () => [...BUILT_IN_SCENARIOS, ...store.getSnapshot()];
export function useRiverScenarios(): RiverScenario[] {
  const own = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return [...BUILT_IN_SCENARIOS, ...own];
}
