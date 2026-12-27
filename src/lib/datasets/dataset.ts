import { checkSection } from '@/lib/section/geometry';
import { checkGradation } from '@/lib/sediment/gradation';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { SENSOR_METRICS } from '@/lib/constants';
import { placeIn, type Crs } from '@/lib/geo/project';
import { guessPosition } from '@/lib/geo/points';
import { readCorrections, type Correction } from './correct';
import { CSV_LIMITS, parseCsv, type CsvTable } from './csv';
import { buildSeries, guessOptions } from './timeSeries';

export type DatasetKind = 'time-series' | 'cross-section' | 'gradation' | 'reach-survey';

export const KINDS: Record<DatasetKind, { label: string; first: string; needs: string; example: string }> = {
  'time-series': { label: 'Time series', first: 'time', needs: 'A time column and one or more number columns. Blank cells are kept as gaps', example: 'time,water_level_m,discharge_m3s\n2026-07-01T06:00,5.21,1840\n2026-07-01T07:00,5.34,1905\n' },
  'cross-section': { label: 'Cross-section', first: 'distance', needs: 'Columns distance and elevation, in order across the channel', example: 'distance,elevation\n0,3.2\n20,-1.5\n60,-4.1\n110,2.8\n' },
  'reach-survey': { label: 'Reach survey', first: 'chainage', needs: 'Columns chainage, distance and elevation, for at least two cross-sections, each with its points in order across the channel. With two more columns for the position of each point, such as easting and northing, the survey can also be shown on the map', example: 'chainage,distance,elevation\n0,0,62.4\n0,40,55.1\n0,90,53.8\n0,140,61.9\n250,0,62.1\n250,35,56.0\n250,85,54.6\n250,150,62.0\n600,0,61.8\n600,50,54.2\n600,110,56.3\n600,160,61.5\n' },
  gradation: { label: 'Grain size', first: 'size', needs: 'Columns size (mm) and finer (percent by mass)', example: 'size,finer\n0.075,2\n0.15,14\n0.3,61\n0.6,96\n1.18,100\n' },
};

export type Nature = 'observed' | 'model' | 'simulated' | 'unstated';
export const NATURES: Record<Nature, string> = { observed: 'Observed', model: 'Model output', simulated: 'Simulated', unstated: 'Not stated' };

/** What a value column of a time series measures. An empty unit means that nobody has said. */
export interface Field { metric: ThresholdMetric | null; unit: string; /** For a calculated column, how it was made. */ how?: string }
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
  /** For a what-if copy: the dataset it was made from, and what was changed. Its values are simulated. */
  whatIf?: { baseId: string; baseName: string; baseRevision: number; changes: string };
  /** Readings that the user left out or replaced, with what stood there before. */
  corrections?: Correction[];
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

/** Units of a survey file, with exact factors to metres. The foot is the international one. */
export const SURVEY_UNITS = { m: 1, cm: 0.01, mm: 0.001, km: 1000, ft: 0.3048 } as const;
export type SurveyUnit = keyof typeof SURVEY_UNITS;
export interface SurveyUnits { chainage: SurveyUnit; distance: SurveyUnit; elevation: SurveyUnit }
export const IN_METRES: SurveyUnits = { chainage: 'm', distance: 'm', elevation: 'm' };
/** Written into the history, so that the numbers in the file can be found again. */
export const describeUnits = (kind: DatasetKind, u: SurveyUnits) => (kind === 'reach-survey' ? (['chainage', 'distance', 'elevation'] as const) : (['distance', 'elevation'] as const)).filter((k) => u[k] !== 'm').map((k) => `${k} from ${u[k]} (× ${SURVEY_UNITS[u[k]]})`).join(', ');

/** Accepts a file only when every row is valid. Bad rows are reported, never dropped or repaired. */
export function importTable(text: string, kind: DatasetKind, units?: SurveyUnits, positions?: Crs | null): ImportResult {
  const parsed = parseCsv(text);
  if (!parsed.ok) return { ok: false, problems: [{ row: null, message: parsed.error }] };
  return kind === 'time-series' ? importSeries(parsed.table) : importNumbers(parsed.table, kind, units, positions);
}

/** A time series with the settings its own form suggests, and no tolerance for faults. */
function importSeries(table: CsvTable): ImportResult {
  const o = guessOptions(table);
  if (!o) return { ok: false, problems: [{ row: null, message: 'No column is named time, timestamp or date.' }] };
  // There is no form here to show what was left out, so a column of text is reported as a fault.
  const r = buildSeries(table, { ...o, use: table.header.map((_, i) => i).filter((i) => i !== o.time) });
  return r.problems.length ? { ok: false, problems: r.problems } : { ok: true, columns: r.columns, rows: r.rows };
}

function importNumbers({ header, rows }: CsvTable, kind: Exclude<DatasetKind, 'time-series'>, units: SurveyUnits = IN_METRES, positions: Crs | null = null): ImportResult {
  const lower = header.map((h) => h.toLowerCase());
  const want = kind === 'cross-section' ? ['distance', 'elevation'] : kind === 'reach-survey' ? ['chainage', 'distance', 'elevation'] : ['size', 'finer'];
  const pick = want.map((w) => lower.indexOf(w)), missing = want.filter((_, i) => pick[i] < 0);
  if (missing.length) return { ok: false, problems: [{ row: null, message: `Missing column: ${missing.join(' and ')}.` }] };
  const problems: ImportProblem[] = [], out: number[][] = [], place = guessPosition(header), placed = kind === 'reach-survey' && positions !== null;
  if (placed && (place.x < 0 || place.y < 0)) return { ok: false, problems: [{ row: null, message: 'No columns for the position were found. Name them easting and northing, or longitude and latitude.' }] };
  rows.forEach((r, i) => {
    const line = i + 2; // as numbered in a spreadsheet, counting the header
    if (r.length !== header.length) return void problems.push({ row: line, message: `Has ${r.length} values; the header has ${header.length}.` });
    const [x, y] = [r[place.x], r[place.y]].map((c) => (c !== undefined && NUMBER.test(c) ? Number(c) : NaN)), at = !placed ? [] : Number.isFinite(x) && Number.isFinite(y) ? placeIn(positions, x, y) : 'The position is not two numbers.';
    if (typeof at === 'string') problems.push({ row: line, message: at });
    out.push([...pick.map((c, k) => {
      const v = NUMBER.test(r[c]) ? Number(r[c]) : NaN;
      if (!Number.isFinite(v)) problems.push({ row: line, message: `${header[c]}: "${r[c].slice(0, 40)}" is not a number.` });
      // Twelve digits, so that 10 ft becomes 3.048 m and not 3.0480000000000005 m.
      return kind === 'gradation' ? v : Number((v * SURVEY_UNITS[units[want[k] as keyof SurveyUnits]]).toPrecision(12));
    }), ...(typeof at === 'string' ? [NaN, NaN] : at)]);
  });
  if (problems.length === 0) { const whole = checkRows(kind, out); if (whole) problems.push({ row: null, message: whole }); }
  if (problems.length > MAX_PROBLEMS) problems.splice(MAX_PROBLEMS, Infinity, { row: null, message: 'There are more problems after these.' });
  return problems.length ? { ok: false, problems } : { ok: true, columns: [...pick.map((c) => header[c]), ...(placed ? POSITION : [])], rows: out };
}

/** Names of the two columns that hold positions after import, always WGS 84. */
export const POSITION = ['longitude', 'latitude'];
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
  if (kind === 'reach-survey' && columns.length > 3 && (columns.length !== 5 || rows.some((r) => Math.abs(r[3]) > 180 || Math.abs(r[4]) > 90))) return null;
  // Tools rely on these rules, so stored data must still meet them.
  if (checkRows(kind, rows)) return null;
  const given = Array.isArray(d.fields) ? d.fields.map(obj) : [];
  const fields = series ? columns.slice(1).map((_, i): Field => ({ metric: SENSOR_METRICS.find((m) => m.key === given[i]?.metric)?.key ?? null, unit: text(given[i]?.unit, 40) ? (given[i].unit as string) : '', ...(text(given[i]?.how) && given[i].how && { how: given[i].how as string }) })) : [];
  const w = obj(d.whatIf), whatIf = series && text(w.baseId) && text(w.baseName) && text(w.changes, 1000) && Number.isInteger(w.baseRevision) ? { baseId: w.baseId, baseName: w.baseName, baseRevision: w.baseRevision as number, changes: w.changes } : null;
  const history = (Array.isArray(d.history) ? d.history : []).slice(-100).flatMap((h): DatasetChange[] => { const e = obj(h); return text(e.at) && text(e.what, 500) ? [{ at: e.at, what: e.what }] : []; });
  const corrections = series ? readCorrections(d.corrections) : [];
  return {
    ...(corrections.length && { corrections }),
    id: d.id, name: d.name, kind, source: d.source, columns, rows, importedAt: d.importedAt, fields,
    stationId: series && text(d.stationId) ? d.stationId : null,
    ...(whatIf && { whatIf }),
    nature: whatIf ? 'simulated' : typeof d.nature === 'string' && Object.hasOwn(NATURES, d.nature) ? (d.nature as Nature) : d.source.startsWith('Synthetic record') ? 'simulated' : 'unstated',
    timeNote: text(d.timeNote) ? d.timeNote : '', datum: text(d.datum) ? d.datum : '',
    revision: Number.isInteger(d.revision) && (d.revision as number) > 0 ? (d.revision as number) : 1,
    history: history.length ? history : [{ at: d.importedAt, what: 'Added' }],
  };
}
