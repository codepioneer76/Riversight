import { checkSection } from '@/lib/section/geometry';
import { checkGradation } from '@/lib/sediment/gradation';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { SENSOR_METRICS } from '@/lib/constants';
import { CSV_LIMITS, parseCsv, type CsvTable } from './csv';
import { buildSeries, guessOptions } from './timeSeries';

export type DatasetKind = 'time-series' | 'cross-section' | 'gradation' | 'reach-survey';

export const KINDS: Record<DatasetKind, { label: string; first: string; needs: string; example: string }> = {
  'time-series': { label: 'Time series', first: 'time', needs: 'A time column and one or more number columns. Blank cells are kept as gaps', example: 'time,water_level_m,discharge_m3s\n2026-07-01T06:00,5.21,1840\n2026-07-01T07:00,5.34,1905\n' },
  'cross-section': { label: 'Cross-section', first: 'distance', needs: 'Columns distance and elevation, in metres, in order across the channel', example: 'distance,elevation\n0,3.2\n20,-1.5\n60,-4.1\n110,2.8\n' },
  'reach-survey': { label: 'Reach survey', first: 'chainage', needs: 'Columns chainage, distance and elevation, in metres: at least two cross-sections, each with its points in order across the channel', example: 'chainage,distance,elevation\n0,0,62.4\n0,40,55.1\n0,90,53.8\n0,140,61.9\n250,0,62.1\n250,35,56.0\n250,85,54.6\n250,150,62.0\n600,0,61.8\n600,50,54.2\n600,110,56.3\n600,160,61.5\n' },
  gradation: { label: 'Grain size', first: 'size', needs: 'Columns size (mm) and finer (percent by mass)', example: 'size,finer\n0.075,2\n0.15,14\n0.3,61\n0.6,96\n1.18,100\n' },
};

export type Nature = 'observed' | 'model' | 'simulated' | 'unstated';
export const NATURES: Record<Nature, string> = { observed: 'Observed', model: 'Model output', simulated: 'Simulated', unstated: 'Not stated' };

/** What a value column of a time series measures. An empty unit means that nobody has said. */
export interface Field { metric: ThresholdMetric | null; unit: string }
export interface DatasetChange { at: string; what: string }

/** Columns of numbers. In a time series the first column is milliseconds since 1970 and a missing value is NaN. */
export interface Dataset {
  id: string;
  name: string;
  kind: DatasetKind;
  source: string;
  columns: string[];
  rows: number[][];
  importedAt: string;
  /** One for each column after the first, in a time series. Empty for other kinds. */
  fields: Field[];
  /** The station whose readings these are. */
  stationId: string | null;
  /** Stated by the user. Never assumed. */
  nature: Nature;
  /** How written times became instants. */
  timeNote: string;
  /** Height reference of levels or elevations, in the user's words. */
  datum: string;
  revision: number;
  history: DatasetChange[];
}
/** Everything a new dataset needs besides what the user gave. */
export const newDataset = (d: Pick<Dataset, 'id' | 'name' | 'kind' | 'source' | 'columns' | 'rows'> & Partial<Dataset>): Dataset => {
  const at = new Date().toISOString();
  return { importedAt: at, fields: d.kind === 'time-series' ? d.columns.slice(1).map(() => ({ metric: null, unit: '' })) : [], stationId: null, nature: 'unstated', timeNote: '', datum: '', revision: 1, history: [{ at, what: 'Added' }], ...d };
};

export interface ImportProblem { row: number | null; message: string }
export type ImportResult = { ok: true; columns: string[]; rows: number[][] } | { ok: false; problems: ImportProblem[] };

const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
const MAX_PROBLEMS = 20;

const SURVEY = { sections: 300, points: 150 } as const;

/** Checks that need all the rows together. Returns what is wrong, or null. */
export function checkRows(kind: DatasetKind, rows: number[][]): string | null {
  if (rows.length === 0) return 'There are no rows.';
  if (kind === 'cross-section') return checkSection(rows.map(([distance, elevation]) => ({ distance, elevation })));
  if (kind === 'gradation') return checkGradation(rows.map(([size, finer]) => ({ size, finer })));
  if (kind === 'time-series') return rows.some((r, i) => !Number.isFinite(r[0]) || (i > 0 && r[0] <= rows[i - 1][0])) ? 'Times must increase from one row to the next.' : null;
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
  return kind === 'time-series' ? importSeries(parsed.table) : importNumbers(parsed.table, kind);
}

/** A time series with the settings its own form suggests, and no tolerance for faults. */
function importSeries(table: CsvTable): ImportResult {
  const o = guessOptions(table);
  if (!o) return { ok: false, problems: [{ row: null, message: 'No column is named time, timestamp or date.' }] };
  // There is no form here to show what was left out, so a column of text is reported as a fault.
  const r = buildSeries(table, { ...o, use: table.header.map((_, i) => i).filter((i) => i !== o.time) });
  return r.problems.length ? { ok: false, problems: r.problems } : { ok: true, columns: r.columns, rows: r.rows };
}

function importNumbers({ header, rows }: CsvTable, kind: Exclude<DatasetKind, 'time-series'>): ImportResult {
  const lower = header.map((h) => h.toLowerCase());
  const want = kind === 'cross-section' ? ['distance', 'elevation'] : kind === 'reach-survey' ? ['chainage', 'distance', 'elevation'] : ['size', 'finer'];
  const pick = want.map((w) => lower.indexOf(w)), missing = want.filter((_, i) => pick[i] < 0);
  if (missing.length) return { ok: false, problems: [{ row: null, message: `Missing column: ${missing.join(' and ')}.` }] };
  const problems: ImportProblem[] = [], out: number[][] = [];
  rows.forEach((r, i) => {
    const line = i + 2; // as numbered in a spreadsheet, counting the header
    if (r.length !== header.length) return void problems.push({ row: line, message: `Has ${r.length} values; the header has ${header.length}.` });
    out.push(pick.map((c) => {
      const v = NUMBER.test(r[c]) ? Number(r[c]) : NaN;
      if (!Number.isFinite(v)) problems.push({ row: line, message: `${header[c]}: "${r[c].slice(0, 40)}" is not a number.` });
      return v;
    }));
  });
  if (problems.length === 0) { const whole = checkRows(kind, out); if (whole) problems.push({ row: null, message: whole }); }
  if (problems.length > MAX_PROBLEMS) problems.splice(MAX_PROBLEMS, Infinity, { row: null, message: 'There are more problems after these.' });
  return problems.length ? { ok: false, problems } : { ok: true, columns: pick.map((c) => header[c]), rows: out };
}

const obj = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
/** Rebuilds a stored dataset, or returns null if anything is wrong with it. Data saved by earlier versions gets the newer fields. */
export function readDataset(x: unknown): Dataset | null {
  const d = obj(x);
  const text = (v: unknown, max = 300): v is string => typeof v === 'string' && v.length <= max;
  if (!text(d.id) || !text(d.name) || !text(d.source) || !text(d.importedAt) || typeof d.kind !== 'string' || !Object.hasOwn(KINDS, d.kind)) return null;
  const kind = d.kind as DatasetKind, series = kind === 'time-series';
  if (!Array.isArray(d.columns) || !d.columns.every((c) => text(c)) || !Array.isArray(d.rows) || d.rows.length > CSV_LIMITS.rows) return null;
  const columns = d.columns as string[], rows: number[][] = [];
  for (const r of d.rows) {
    if (!Array.isArray(r) || r.length !== columns.length) return null;
    // JSON has no NaN, so a missing reading comes back from a backup as null.
    const row = r.map((v) => (v === null && series ? NaN : v));
    if (!row.every((v, i) => typeof v === 'number' && (Number.isFinite(v) || (series && i > 0 && Number.isNaN(v))))) return null;
    rows.push(row);
  }
  // Tools rely on these rules, so stored data must still meet them.
  if (checkRows(kind, rows)) return null;
  const given = Array.isArray(d.fields) ? d.fields.map(obj) : [];
  const fields = series ? columns.slice(1).map((_, i): Field => ({ metric: SENSOR_METRICS.find((m) => m.key === given[i]?.metric)?.key ?? null, unit: text(given[i]?.unit, 40) ? (given[i].unit as string) : '' })) : [];
  const history = (Array.isArray(d.history) ? d.history : []).slice(-100).flatMap((h): DatasetChange[] => { const e = obj(h); return text(e.at) && text(e.what, 500) ? [{ at: e.at, what: e.what }] : []; });
  return {
    id: d.id, name: d.name, kind, source: d.source, columns, rows, importedAt: d.importedAt, fields,
    stationId: series && text(d.stationId) ? d.stationId : null,
    nature: typeof d.nature === 'string' && Object.hasOwn(NATURES, d.nature) ? (d.nature as Nature) : d.source.startsWith('Synthetic record') ? 'simulated' : 'unstated',
    timeNote: text(d.timeNote) ? d.timeNote : '', datum: text(d.datum) ? d.datum : '',
    revision: Number.isInteger(d.revision) && (d.revision as number) > 0 ? (d.revision as number) : 1,
    history: history.length ? history : [{ at: d.importedAt, what: 'Added' }],
  };
}
