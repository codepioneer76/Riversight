'use client';
import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '@/lib/persistentStore';
import { AS_DRAWN, SHAPE_FIELDS, type RecordShape } from '@/lib/simulation/record';

export interface RiverScenario { id: string; name: string; shape: RecordShape; builtIn?: boolean; notes?: string; archived?: boolean; createdAt?: string }
export const SCENARIO_FORMAT = 'riversight-river-scenarios-1';
export const BUILT_IN_SCENARIOS: RiverScenario[] = [
  { id: 'drawn', name: 'Record as drawn', shape: AS_DRAWN, builtIn: true },
  { id: 'larger', name: 'Larger floods', shape: { ...AS_DRAWN, flood: 1.35 }, builtIn: true },
  { id: 'dry', name: 'Dry season', shape: { flood: 0.35, sediment: 0.6, lowWater: 1.25, delay: 0 }, builtIn: true },
  { id: 'silt', name: 'Heavy sediment', shape: { ...AS_DRAWN, sediment: 1.6 }, builtIn: true },
];
export const MAX_SCENARIOS = 60;

export function readShape(x: unknown): RecordShape | null {
  if (typeof x !== 'object' || x === null) return null;
  const s = x as Record<string, unknown>;
  for (const [k, f] of Object.entries(SHAPE_FIELDS)) { const v = s[k]; if (typeof v !== 'number' || !(v >= f.min && v <= f.max)) return null; }
  return { flood: s.flood as number, sediment: s.sediment as number, lowWater: s.lowWater as number, delay: s.delay as number };
}
const NONE: RiverScenario[] = [];
export function readRiverScenario(v: unknown): RiverScenario | null {
  const r = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>, shape = readShape(r.shape);
  if (typeof r.id !== 'string' || typeof r.name !== 'string' || !r.name.trim() || !shape || BUILT_IN_SCENARIOS.some((b) => b.id === r.id)) return null;
  return { id: r.id, name: r.name.slice(0, 80), shape, ...(typeof r.notes === 'string' && r.notes && { notes: r.notes.slice(0, 2000) }), ...(r.archived === true && { archived: true }), ...(typeof r.createdAt === 'string' && { createdAt: r.createdAt.slice(0, 40) }) };
}
/** Scenarios from a file, with new ids so that they never replace one already here. */
export function importRiverScenarios(text: string): { ok: true; list: RiverScenario[] } | { ok: false; error: string } {
  let f: Record<string, unknown>;
  try { f = JSON.parse(text) as Record<string, unknown>; } catch { return { ok: false, error: 'This file is not JSON.' }; }
  if (typeof f !== 'object' || f === null || f.format !== SCENARIO_FORMAT || !Array.isArray(f.scenarios)) return { ok: false, error: 'This is not a file of RIVERSIGHT river scenarios.' };
  const list = f.scenarios.map((s) => readRiverScenario({ ...(s as object), id: crypto.randomUUID(), archived: false })).filter((s): s is RiverScenario => s !== null);
  return list.length ? { ok: true, list } : { ok: false, error: 'No scenario in this file is complete.' };
}
const store = createPersistentStore<RiverScenario[]>('riversight.river-scenarios.v1', NONE, (x) =>
  Array.isArray(x) ? x.slice(0, MAX_SCENARIOS).map(readRiverScenario).filter((s): s is RiverScenario => s !== null) : NONE);
export const setRiverScenarios = store.set;
export const allRiverScenarios = () => [...BUILT_IN_SCENARIOS, ...store.getSnapshot()];
export function useRiverScenarios(): RiverScenario[] {
  const own = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return [...BUILT_IN_SCENARIOS, ...own];
}
