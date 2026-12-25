import { checkSection } from '@/lib/section/geometry';
import { checkGradation } from '@/lib/sediment/gradation';
import { parseCsv } from './csv';

export type DatasetKind = 'time-series' | 'cross-section' | 'gradation' | 'reach-survey';

export const KINDS: Record<DatasetKind, { label: string; first: string; needs: string; example: string }> = {
  'time-series': { label: 'Time series', first: 'time', needs: 'A time column (ISO 8601, for example 2026-07-01T06:00) and one or more number columns', example: 'time,water_level_m,discharge_m3s\n2026-07-01T06:00,5.21,1840\n2026-07-01T07:00,5.34,1905\n' },
  'cross-section': { label: 'Cross-section', first: 'distance', needs: 'Columns distance and elevation, in metres, in order across the channel', example: 'distance,elevation\n0,3.2\n20,-1.5\n60,-4.1\n110,2.8\n' },
  'reach-survey': { label: 'Reach survey', first: 'chainage', needs: 'Columns chainage, distance and elevation, in metres: at least two cross-sections, each with its points in order across the channel', example: 'chainage,distance,elevation\n0,0,62.4\n0,40,55.1\n0,90,53.8\n0,140,61.9\n250,0,62.1\n250,35,56.0\n250,85,54.6\n250,150,62.0\n600,0,61.8\n600,50,54.2\n600,110,56.3\n600,160,61.5\n' },
  gradation: { label: 'Grain size', first: 'size', needs: 'Columns size (mm) and finer (percent by mass)', example: 'size,finer\n0.075,2\n0.15,14\n0.3,61\n0.6,96\n1.18,100\n' },
};

/** Columns of numbers. In a time series the first column is milliseconds since 1970. */
export interface Dataset {
  id: string;
  name: string;
  kind: DatasetKind;
  source: string;
  columns: string[];
  rows: number[][];
  importedAt: string;
}

export interface ImportProblem { row: number | null; message: string }
export type ImportResult = { ok: true; columns: string[]; rows: number[][] } | { ok: false; problems: ImportProblem[] };

const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
const ISO = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;
const RECORD = /^Day (\d{1,3}), ([01]\d|2[0-3]):00$/;
const MAX_PROBLEMS = 20;

const SURVEY = { sections: 300, points: 150 } as const;

/** Checks that need all the rows together. Returns what is wrong, or null. */
export function checkRows(kind: DatasetKind, rows: number[][]): string | null {
  if (rows.length === 0) return 'There are no rows.';
  if (kind === 'cross-section') return checkSection(rows.map(([distance, elevation]) => ({ distance, elevation })));
  if (kind === 'gradation') return checkGradation(rows.map(([size, finer]) => ({ size, finer })));
  if (kind === 'time-series') return rows.some((r, i) => i > 0 && r[0] <= rows[i - 1][0]) ? 'Times must increase from one row to the next.' : null;
  const sections = Map.groupBy(rows, (r) => r[0]);
  if (sections.size < 2) return 'A reach survey needs sections at two or more chainages.';
  if (sections.size > SURVEY.sections) return `A reach survey can have up to ${SURVEY.sections} sections.`;
  for (const [chainage, points] of sections) {
    if (points.length > SURVEY.points) return `The section at ${chainage} m has more than ${SURVEY.points} points.`;
    const problem = checkSection(points.map(([, distance, elevation]) => ({ distance, elevation })));
    if (problem) return `Section at ${chainage} m: ${problem}`;
  }
  return null;
}

/** Accepts a file only when every row is valid. Bad rows are reported, never dropped or repaired. */
export function importTable(text: string, kind: DatasetKind): ImportResult {
  const parsed = parseCsv(text);
  if (!parsed.ok) return { ok: false, problems: [{ row: null, message: parsed.error }] };
  const { header, rows } = parsed.table;
  const lower = header.map((h) => h.toLowerCase());
  const fail = (message: string): ImportResult => ({ ok: false, problems: [{ row: null, message }] });

  let pick: number[];
  if (kind === 'time-series') {
    const t = lower.findIndex((h) => h === 'time' || h === 'timestamp' || h === 'date');
    if (t < 0) return fail('No column is named time, timestamp or date.');
    pick = [t, ...header.map((_, i) => i).filter((i) => i !== t)];
    if (pick.length < 2) return fail('There is no number column beside the time.');
  } else {
    const want = kind === 'cross-section' ? ['distance', 'elevation'] : kind === 'reach-survey' ? ['chainage', 'distance', 'elevation'] : ['size', 'finer'];
    pick = want.map((w) => lower.indexOf(w));
    const missing = want.filter((_, i) => pick[i] < 0);
    if (missing.length) return fail(`Missing column: ${missing.join(' and ')}.`);
  }

  const problems: ImportProblem[] = [];
  const out: number[][] = [];
  rows.forEach((r, i) => {
    const line = i + 2; // as numbered in a spreadsheet, counting the header
    if (r.length !== header.length) return void problems.push({ row: line, message: `Has ${r.length} values; the header has ${header.length}.` });
    const values = pick.map((c, k) => {
      const raw = r[c];
      if (kind === 'time-series' && k === 0) {
        const day = RECORD.exec(raw); // written by this application's own exports
        const time = day ? (Number(day[1]) * 24 + Number(day[2])) * 3_600_000 : ISO.test(raw) ? Date.parse(raw.replace(' ', 'T')) : NaN;
        if (Number.isNaN(time)) problems.push({ row: line, message: `"${raw.slice(0, 40)}" is not a date and time in the expected form.` });
        return time;
      }
      const v = NUMBER.test(raw) ? Number(raw) : NaN;
      if (!Number.isFinite(v)) problems.push({ row: line, message: `${header[c]}: "${raw.slice(0, 40)}" is not a number.` });
      return v;
    });
    if (kind === 'time-series' && out.length > 0 && values[0] <= out[out.length - 1][0]) problems.push({ row: line, message: 'Its time is not later than the row before.' });
    out.push(values);
  });
  if (problems.length === 0) {
    const whole = checkRows(kind, out);
    if (whole) problems.push({ row: null, message: whole });
  }
  if (problems.length > MAX_PROBLEMS) problems.splice(MAX_PROBLEMS, Infinity, { row: null, message: 'There are more problems after these.' });
  return problems.length ? { ok: false, problems } : { ok: true, columns: pick.map((c) => header[c]), rows: out };
}

/** Rebuilds a stored dataset, or returns null if anything is wrong with it. */
export function readDataset(x: unknown): Dataset | null {
  if (typeof x !== 'object' || x === null) return null;
  const d = x as Record<string, unknown>;
  const text = (v: unknown): v is string => typeof v === 'string' && v.length <= 300;
  if (!text(d.id) || !text(d.name) || !text(d.source) || !text(d.importedAt) || typeof d.kind !== 'string' || !Object.hasOwn(KINDS, d.kind)) return null;
  if (!Array.isArray(d.columns) || !d.columns.every(text) || !Array.isArray(d.rows)) return null;
  const width = d.columns.length;
  if (!d.rows.every((r) => Array.isArray(r) && r.length === width && r.every((v) => typeof v === 'number' && Number.isFinite(v)))) return null;
  // Tools rely on these rules, so stored data must still meet them.
  if (checkRows(d.kind as DatasetKind, d.rows as number[][])) return null;
  return { id: d.id, name: d.name, kind: d.kind as DatasetKind, source: d.source, columns: d.columns, rows: d.rows as number[][], importedAt: d.importedAt };
}
