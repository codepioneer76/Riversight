/** New columns calculated from the columns of a series, and what-if copies of a whole series. The original numbers never change. */
import { ExpressionError, evaluate, isIdentifier, namesIn, parseExpression } from '@/lib/river-training/expression';
import { DAY, HOUR } from '@/lib/simulation/record';
import { CSV_LIMITS } from './csv';
import type { Dataset, Field } from './dataset';

/** A short name for each value column, for use in a formula. */
export function symbolsFor(columns: string[]): string[] {
  const used = new Set<string>();
  return columns.map((c, i) => {
    const words = c.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '_').replace(/^[_0-9]+|_+$/g, '').slice(0, 24), base = isIdentifier(words) ? words : `column_${i + 1}`;
    let s = base;
    for (let k = 2; used.has(s.toLowerCase()); k++) s = `${base}_${k}`;
    used.add(s.toLowerCase());
    return s;
  });
}
export const OPERATIONS = {
  formula: { label: 'Formula', detail: 'From the other columns, row by row' },
  mean: { label: 'Moving mean', detail: 'Of the readings in a period up to each time' },
  rate: { label: 'Change per hour', detail: 'From the reading before, divided by the time between' },
  total: { label: 'Running total', detail: 'Each reading added to those before it' },
} as const;
export type Operation = keyof typeof OPERATIONS;
export interface Recipe { operation: Operation; formula: string; /** Value column, from 0. */ column: number; hours: number }
export type Derived = { ok: true; values: number[]; how: string; /** Rows where an input was there but the result was not a number. */ undefinedRows: number } | { ok: false; error: string };

/** Calculates one new column of a time series. A row with a missing input gets a gap. */
export function derive(d: Pick<Dataset, 'columns' | 'rows'>, r: Recipe): Derived {
  const names = d.columns.slice(1), symbols = symbolsFor(names), c = r.column + 1;
  if (r.operation === 'formula') {
    try {
      const tree = parseExpression(r.formula), read = namesIn(tree), at = read.map((n) => symbols.indexOf(n) + 1), missing = read.filter((_, i) => at[i] === 0);
      if (missing.length) return { ok: false, error: `“${missing[0]}” is not a column. The columns are ${symbols.join(', ')}.` };
      if (read.length === 0) return { ok: false, error: 'Use at least one column in the formula.' };
      let undefinedRows = 0;
      const values = d.rows.map((row) => {
        const v: Record<string, number> = {};
        for (let i = 0; i < read.length; i++) { const x = row[at[i]]; if (!Number.isFinite(x)) return NaN; v[read[i]] = x; }
        const y = evaluate(tree, v);
        if (Number.isFinite(y)) return y;
        undefinedRows++;
        return NaN;
      });
      return { ok: true, values, undefinedRows, how: `${r.formula.trim()}, where ${read.map((n, i) => `${n} is “${d.columns[at[i]]}”`).join(' and ')}` };
    } catch (e) { return { ok: false, error: e instanceof ExpressionError ? e.message : 'This formula cannot be calculated.' }; }
  }
  if (!names[r.column]) return { ok: false, error: 'Choose a column.' };
  if (r.operation === 'mean') {
    if (!(r.hours > 0)) return { ok: false, error: 'The period must be longer than zero.' };
    const ms = r.hours * HOUR, values: number[] = [];
    let from = 0, sum = 0, n = 0;
    d.rows.forEach((row) => {
      if (Number.isFinite(row[c])) { sum += row[c]; n++; }
      while (d.rows[from][0] <= row[0] - ms) { if (Number.isFinite(d.rows[from][c])) { sum -= d.rows[from][c]; n--; } from++; }
      // Before a full period has passed, the mean would cover less than it says.
      values.push(n > 0 && row[0] - d.rows[0][0] >= ms - 1 && Number.isFinite(row[c]) ? sum / n : NaN);
    });
    return { ok: true, values, undefinedRows: 0, how: `Mean of “${names[r.column]}” over the ${r.hours} hours up to each time` };
  }
  if (r.operation === 'rate') {
    let before: number[] | null = null;
    return { ok: true, undefinedRows: 0, how: `Change of “${names[r.column]}” from the reading before, per hour`, values: d.rows.map((row) => { if (!Number.isFinite(row[c])) return NaN; const p = before; before = row; return p ? (row[c] - p[c]) / ((row[0] - p[0]) / HOUR) : NaN; }) };
  }
  let sum = 0;
  return { ok: true, undefinedRows: 0, how: `Running total of “${names[r.column]}”`, values: d.rows.map((row) => (Number.isFinite(row[c]) ? (sum += row[c]) : NaN)) };
}

/** The change that adds a calculated column, or why it cannot be added. */
export function withColumn(d: Dataset, name: string, field: Field, r: Derived): { ok: true; change: Pick<Dataset, 'columns' | 'rows' | 'fields'> } | { ok: false; error: string } {
  if (!r.ok) return r;
  const clean = name.trim();
  if (!clean) return { ok: false, error: 'Enter a name for the column.' };
  if (d.columns.some((c) => c.toLowerCase() === clean.toLowerCase())) return { ok: false, error: 'Another column has this name.' };
  if (d.columns.length >= CSV_LIMITS.columns) return { ok: false, error: `A dataset holds up to ${CSV_LIMITS.columns} columns.` };
  if (field.metric && d.stationId && d.fields.some((f) => f.metric === field.metric)) return { ok: false, error: 'This dataset is linked to a station and already has a column for this measure. Leave the measure open, or unlink it first.' };
  return { ok: true, change: { columns: [...d.columns, clean], rows: d.rows.map((row, i) => [...row, r.values[i]]), fields: [...d.fields, { ...field, how: r.how.slice(0, 300) }] } };
}

/* ---------- what-if copies ---------- */

/** value × factor + offset, for one value column, inside an optional period. */
export interface Adjustment { column: number; factor: number; offset: number }
export interface WhatIf { adjustments: Adjustment[]; /** Later when above zero. Moves every column. */ shiftHours: number; from: number; to: number }

const number = (v: number) => String(Number(v.toPrecision(8)));
export function describeWhatIf(d: Pick<Dataset, 'columns' | 'fields'>, w: WhatIf): string {
  const parts = w.adjustments.filter((a) => a.factor !== 1 || a.offset !== 0).map((a) => `“${d.columns[a.column + 1]}”${a.factor !== 1 ? ` × ${number(a.factor)}` : ''}${a.offset ? ` ${a.offset > 0 ? '+' : '−'} ${number(Math.abs(a.offset))}${d.fields[a.column]?.unit ? ` ${d.fields[a.column].unit}` : ''}` : ''}`);
  if (w.shiftHours) parts.push(`every time ${number(Math.abs(w.shiftHours))} hours ${w.shiftHours > 0 ? 'later' : 'earlier'}`);
  return parts.join(', ');
}
export type WhatIfResult = { ok: true; rows: number[][]; changed: number; below: number } | { ok: false; error: string };
/** Changes a copy of the rows. `below`: values that became negative although the original was not, which is often impossible. */
export function applyWhatIf(d: Pick<Dataset, 'columns' | 'rows'>, w: WhatIf): WhatIfResult {
  if (![w.shiftHours, w.from, w.to, ...w.adjustments.flatMap((a) => [a.factor, a.offset])].every(Number.isFinite)) return { ok: false, error: 'Every change must be a number.' };
  if (Math.abs(w.shiftHours) > 366 * DAY / HOUR) return { ok: false, error: 'Times can move by up to a year.' };
  const real = w.adjustments.filter((a) => a.factor !== 1 || a.offset !== 0);
  if (real.length === 0 && w.shiftHours === 0) return { ok: false, error: 'Nothing is changed yet.' };
  if (w.to < w.from) return { ok: false, error: 'The period ends before it starts.' };
  let changed = 0, below = 0;
  const rows = d.rows.map((row) => {
    const out = [...row];
    if (row[0] >= w.from && row[0] <= w.to) for (const a of real) { const x = row[a.column + 1]; if (!Number.isFinite(x)) continue; const y = x * a.factor + a.offset; out[a.column + 1] = y; changed++; if (y < 0 && x >= 0) below++; }
    out[0] = row[0] + w.shiftHours * HOUR;
    return out;
  });
  return { ok: true, rows, changed, below };
}
