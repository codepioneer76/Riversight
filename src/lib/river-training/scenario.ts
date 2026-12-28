/**
 * A scenario records the site and its data, with a source for every value.
 * Site data is stored as entered and is not matched to any method input until a
 * methodology defines what it needs.
 */
import { isUnit, type Unit } from './units';

export const SCENARIO_SCHEMA = 1;

export interface SiteDatum {
  id: string;
  name: string;
  value: number;
  unit: Unit;
  source: string;
}

export interface Scenario {
  id: string;
  name: string;
  river: string;
  reach: string;
  notes: string;
  data: SiteDatum[];
  /** Datasets this case draws on, by id. */
  datasets: string[];
  /** The method this case is meant for, if one was chosen. */
  methodId: string | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export const LIMITS = { scenarios: 50, data: 200, shortText: 200, notes: 5000 } as const;

export function createScenario(name: string, id: string, now: string): Scenario {
  return { id, name, river: '', reach: '', notes: '', data: [], datasets: [], methodId: null, archived: false, createdAt: now, updatedAt: now };
}

export interface DatumDraft { name: string; value: string; unit: string; source: string }

/** Checks a hand-typed value. Returns messages by field, or the clean datum. */
export function parseDatum(d: DatumDraft, id: string): { ok: true; datum: SiteDatum } | { ok: false; errors: Partial<Record<keyof DatumDraft, string>> } {
  const errors: Partial<Record<keyof DatumDraft, string>> = {};
  const [name, source, text] = [d.name.trim(), d.source.trim(), d.value.trim()];
  if (!name) errors.name = 'Enter what was measured.';
  else if (name.length > LIMITS.shortText) errors.name = `Use ${LIMITS.shortText} characters or fewer.`;
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(text) || !Number.isFinite(Number(text))) errors.value = 'Enter a number, using a point for decimals.';
  if (!isUnit(d.unit)) errors.unit = 'Choose a unit.';
  if (!source) errors.source = 'Enter where the value comes from.';
  else if (source.length > LIMITS.shortText) errors.source = `Use ${LIMITS.shortText} characters or fewer.`;
  if (Object.keys(errors).length > 0 || !isUnit(d.unit)) return { ok: false, errors };
  return { ok: true, datum: { id, name, value: Number(text), unit: d.unit, source } };
}

const isText = (x: unknown, max: number): x is string => typeof x === 'string' && x.length <= max;
const isDate = (x: unknown): x is string => isText(x, 40) && !Number.isNaN(Date.parse(x));

/** Rebuilds a scenario from untrusted JSON, or returns null. Unknown fields are dropped. */
export function readScenario(x: unknown): Scenario | null {
  if (typeof x !== 'object' || x === null) return null;
  const s = x as Record<string, unknown>;
  const S = LIMITS.shortText;
  if (!isText(s.id, S) || !s.id || !isText(s.name, S) || !s.name.trim() || !isText(s.river, S) || !isText(s.reach, S)) return null;
  if (!isText(s.notes, LIMITS.notes) || !isDate(s.createdAt) || !isDate(s.updatedAt)) return null;
  if (!Array.isArray(s.data) || s.data.length > LIMITS.data) return null;
  const data: SiteDatum[] = [];
  for (const raw of s.data as unknown[]) {
    if (typeof raw !== 'object' || raw === null) return null;
    const d = raw as Record<string, unknown>;
    if (!isText(d.id, S) || !d.id || !isText(d.name, S) || !d.name.trim() || !isText(d.source, S) || !isUnit(d.unit)) return null;
    if (typeof d.value !== 'number' || !Number.isFinite(d.value)) return null;
    data.push({ id: d.id, name: d.name, value: d.value, unit: d.unit, source: d.source });
  }
  if (new Set(data.map((d) => d.id)).size !== data.length) return null;
  return { id: s.id, name: s.name, river: s.river, reach: s.reach, notes: s.notes, data, datasets: (Array.isArray(s.datasets) ? s.datasets : []).filter((x): x is string => isText(x, S)).slice(0, 50), methodId: isText(s.methodId, S) ? s.methodId : null, archived: s.archived === true, createdAt: s.createdAt, updatedAt: s.updatedAt };
}

export function exportScenario(s: Scenario): string {
  return JSON.stringify({ format: 'riversight-scenario', schema: SCENARIO_SCHEMA, scenario: s }, null, 2);
}

export function importScenario(text: string): { ok: true; scenario: Scenario } | { ok: false; error: string } {
  let file: unknown;
  try { file = JSON.parse(text); } catch { return { ok: false, error: 'This file is not valid JSON.' }; }
  const f = (typeof file === 'object' && file !== null ? file : {}) as Record<string, unknown>;
  if (f.format !== 'riversight-scenario') return { ok: false, error: 'This is not a RIVERSIGHT scenario file.' };
  if (f.schema !== SCENARIO_SCHEMA) return { ok: false, error: 'This scenario file was made by a different version.' };
  const scenario = readScenario(f.scenario);
  return scenario ? { ok: true, scenario } : { ok: false, error: 'The scenario file is incomplete or damaged.' };
}
