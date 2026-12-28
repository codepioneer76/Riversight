/**
 * Corrections of single readings in a time series. A reading is left out or replaced, always with a reason, and the
 * value that stood there before is kept with the correction. Nothing is corrected by the program itself.
 */
import { checkQuality, QUALITY_DEFAULTS, type QualityFlag } from '@/lib/analysis/quality';
import { usualStep } from '@/lib/series/archive';
import type { Dataset } from './dataset';

export interface Correction { at: string; time: number; column: string; /** Null for a missing reading. */ was: number | null; now: number | null; reason: string }
export const CORRECTION_LIMITS = { kept: 5000, reason: 300 } as const;

export interface Choice { from: number; to: number; above: number | null; below: number | null }
/** Row numbers with a value in one column, within a period and, if wanted, only above or below a value. */
export function pickRows(d: Pick<Dataset, 'rows'>, column: number, p: Choice): number[] {
  return d.rows.flatMap((r, i) => { const v = r[column]; return r[0] >= p.from && r[0] <= p.to && Number.isFinite(v) && (p.above === null || v > p.above) && (p.below === null || v < p.below) ? [i] : []; });
}

/** What the checks point at in one column. They only suggest where to look. */
export function flagsOf(d: Pick<Dataset, 'rows' | 'fields'>, column: number): QualityFlag[] {
  const rows = d.rows.filter((r) => Number.isFinite(r[column])).map((r) => ({ t: r[0], v: r[column] }));
  return rows.length < 3 ? [] : checkQuality(rows, usualStep(rows.map((r) => r.t)), { ...QUALITY_DEFAULTS, zeroIsNormal: d.fields[column - 1]?.metric === 'rainfall' }).filter((f) => f.kind !== 'missing');
}

/** Leaves out (`now` is null) or replaces the chosen readings of one column. The dataset itself is not changed. */
export function correct(d: Pick<Dataset, 'rows' | 'columns' | 'corrections'>, column: number, rows: readonly number[], now: number | null, reason: string, at: string): Pick<Dataset, 'rows' | 'corrections'> & { what: string; count: number } {
  const chosen = new Set(rows), made: Correction[] = [];
  const next = d.rows.map((r, i) => {
    if (!chosen.has(i) || (now === null ? Number.isNaN(r[column]) : r[column] === now)) return r;
    made.push({ at, time: r[0], column: d.columns[column], was: Number.isNaN(r[column]) ? null : r[column], now, reason });
    return r.map((v, k) => (k === column ? now ?? NaN : v));
  });
  const n = made.length;
  return { rows: next, corrections: [...(d.corrections ?? []), ...made].slice(-CORRECTION_LIMITS.kept), count: n, what: `${n} ${n === 1 ? 'reading' : 'readings'} of “${d.columns[column]}” ${now === null ? 'left out' : `replaced with ${now}`}: ${reason}` };
}

const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
export const readCorrections = (x: unknown): Correction[] => (Array.isArray(x) ? x : []).slice(-CORRECTION_LIMITS.kept).map(rec).flatMap((c): Correction[] => {
  const value = (v: unknown) => v === null || (typeof v === 'number' && Number.isFinite(v));
  return typeof c.at === 'string' && c.at.length <= 40 && Number.isFinite(c.time) && typeof c.column === 'string' && c.column.length <= 300 && value(c.was) && value(c.now) && typeof c.reason === 'string' && c.reason.length <= CORRECTION_LIMITS.reason ? [{ at: c.at, time: c.time as number, column: c.column, was: c.was as number | null, now: c.now as number | null, reason: c.reason }] : [];
});
