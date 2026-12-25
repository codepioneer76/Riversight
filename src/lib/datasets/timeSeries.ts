/** Turning a table of text into a time series. Every fault is counted and reported; nothing is changed without the user choosing it. */
import type { CsvTable } from './csv';
import type { ImportProblem } from './dataset';

export const TIME_FORMATS = {
  iso: 'Year first, 2026-07-01 06:00', dmy: 'Day first, 01/07/2026 06:00', mdy: 'Month first, 07/01/2026 06:00', 'epoch-s': 'Seconds since 1970', 'epoch-ms': 'Milliseconds since 1970',
} as const;
export type TimeFormat = keyof typeof TIME_FORMATS;

export interface SeriesOptions {
  /** Index of the time column, and of the value columns to keep. */
  time: number;
  use: number[];
  format: TimeFormat;
  /** Minutes ahead of UTC for times that state no zone, or null for this computer's zone. */
  offset: number | null;
  /** Texts that mean "no reading", besides a blank cell. */
  missing: string[];
  duplicates: 'refuse' | 'first' | 'last' | 'mean';
  malformed: 'refuse' | 'skip';
  sort: boolean;
}
export interface SeriesBuild {
  /** Reasons it cannot be imported as it is. */
  problems: ImportProblem[];
  columns: string[];
  rows: number[][];
  /** Rows of the file with a fault, whether refused or left out. */
  malformed: ImportProblem[];
  duplicates: number;
  outOfOrder: number;
  /** Missing readings for each kept column. */
  blanks: number[];
  /** What was done to the data, in words, for its history. */
  notes: string[];
}

const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
const RECORD = /^Day (\d{1,3}), ([01]\d|2[0-3]):00$/;
const ISO = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/;
const SLASH = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/;
const MAX_LISTED = 20;

/** Reads one written time. NaN when it does not fit the format or names a day that does not exist. */
export function parseTime(raw: string, format: TimeFormat, offset: number | null): number {
  const day = RECORD.exec(raw); // written by this application's own exports
  if (day) return (Number(day[1]) * 24 + Number(day[2])) * 3_600_000;
  if (format === 'epoch-s' || format === 'epoch-ms') return NUMBER.test(raw) ? Math.round(Number(raw) * (format === 'epoch-s' ? 1000 : 1)) : NaN;
  let y: number, mo: number, d: number, rest: Array<string | undefined>, zone: string | undefined;
  if (format === 'iso') {
    const m = ISO.exec(raw);
    if (!m) return NaN;
    [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]; rest = [m[4], m[5], m[6], m[7]]; zone = m[8];
  } else {
    const m = SLASH.exec(raw);
    if (!m) return NaN;
    const [a, b] = [Number(m[1]), Number(m[2])];
    [d, mo] = format === 'dmy' ? [a, b] : [b, a]; y = Number(m[3]); rest = [m[4], m[5], m[6]];
  }
  const h = Number(rest[0] ?? 0), mi = Number(rest[1] ?? 0), s = Number(rest[2] ?? 0), ms = Math.floor(Number(`0.${rest[3] ?? 0}`) * 1000);
  if (h > 23 || mi > 59 || s > 59 || mo < 1 || mo > 12 || d < 1 || d > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return NaN;
  const utc = Date.UTC(y, mo - 1, d, h, mi, s, ms);
  if (zone === 'Z') return utc;
  if (zone) { const [, sign, zh, zm] = /([+-])(\d{2}):?(\d{2})/.exec(zone)!; return utc - (sign === '-' ? -1 : 1) * (Number(zh) * 60 + Number(zm)) * 60_000; }
  return offset === null ? new Date(y, mo - 1, d, h, mi, s, ms).getTime() : utc - offset * 60_000;
}

/** A column with values, none of which is a number, such as remarks. A time series cannot hold it. */
export const isText = ({ rows }: CsvTable, column: number) => { const v = rows.map((r) => (r[column] ?? '').trim()).filter(Boolean); return v.length > 0 && !v.some((x) => NUMBER.test(x)); };

/** Settings that fit the look of the table. Columns of text start unticked. Day-first and month-first dates cannot always be told apart, so the user confirms them. */
export function guessOptions(table: CsvTable): SeriesOptions | null {
  const { header, rows } = table;
  const lower = header.map((h) => h.toLowerCase().trim());
  let time = lower.findIndex((h) => ['time', 'timestamp', 'date', 'datetime', 'date time', 'date_time'].includes(h));
  if (time < 0) time = lower.findIndex((h) => /\b(date|time|timestamp)\b/.test(h.replace(/_/g, ' ')));
  if (time < 0) return null;
  const sample = rows.slice(0, 200).map((r) => r[time] ?? '').filter(Boolean);
  let format: TimeFormat = 'iso';
  if (sample.length && sample.every((v) => /^\d{9,10}(\.\d+)?$/.test(v))) format = 'epoch-s';
  else if (sample.length && sample.every((v) => /^\d{12,13}$/.test(v))) format = 'epoch-ms';
  else if (sample.length && sample.every((v) => SLASH.test(v))) format = sample.some((v) => Number(SLASH.exec(v)![2]) > 12) ? 'mdy' : 'dmy';
  return { time, use: header.map((_, i) => i).filter((i) => i !== time && !isText(table, i)), format, offset: null, missing: [], duplicates: 'refuse', malformed: 'refuse', sort: false };
}
/** True when a day-first reading and a month-first reading are both possible for every row. */
export const ambiguousDates = ({ rows }: CsvTable, o: SeriesOptions) => (o.format === 'dmy' || o.format === 'mdy') && rows.every((r) => { const m = SLASH.exec(r[o.time] ?? ''); return !m || (Number(m[1]) <= 12 && Number(m[2]) <= 12); });

export function buildSeries({ header, rows }: CsvTable, o: SeriesOptions): SeriesBuild {
  const columns = [header[o.time], ...o.use.map((i) => header[i])];
  const out: SeriesBuild = { problems: [], columns, rows: [], malformed: [], duplicates: 0, outOfOrder: 0, blanks: o.use.map(() => 0), notes: [] };
  if (o.use.length === 0) { out.problems.push({ row: null, message: 'There is no number column beside the time.' }); return out; }
  const none = new Set(['', ...o.missing.map((m) => m.trim().toLowerCase())]);
  let bad = 0;
  const fault = (row: number, message: string) => { bad++; if (out.malformed.length < MAX_LISTED) out.malformed.push({ row, message }); };
  const good: Array<{ line: number; v: number[] }> = [];
  rows.forEach((r, i) => {
    const line = i + 2; // as numbered in a spreadsheet, counting the header
    if (r.length !== header.length) return fault(line, `Has ${r.length} values; the header has ${header.length}.`);
    const t = parseTime(r[o.time], o.format, o.offset);
    if (!Number.isFinite(t)) return fault(line, `"${r[o.time].slice(0, 40)}" is not a time in the chosen form.`);
    const v = [t];
    for (const c of o.use) {
      const raw = r[c];
      if (none.has(raw.toLowerCase())) { v.push(NaN); continue; }
      const n = NUMBER.test(raw) ? Number(raw) : NaN;
      if (!Number.isFinite(n)) return fault(line, `${header[c]}: "${raw.slice(0, 40)}" is not a number.`);
      v.push(n);
    }
    good.push({ line, v });
  });
  if (bad > 0) {
    if (o.malformed === 'refuse') { out.problems.push(...out.malformed); if (bad > MAX_LISTED) out.problems.push({ row: null, message: 'There are more problems after these.' }); }
    else out.notes.push(`Left out ${bad} malformed row${bad === 1 ? '' : 's'}${bad <= 10 ? `: ${out.malformed.map((m) => m.row).join(', ')}` : ''}`);
  }
  const unordered: number[] = [];
  good.forEach((g, i) => { if (i > 0 && g.v[0] < good[i - 1].v[0]) unordered.push(g.line); });
  out.outOfOrder = unordered.length;
  if (unordered.length) {
    if (!o.sort) out.problems.push({ row: unordered[0], message: `Its time is not later than the row before. ${unordered.length === 1 ? '' : `The same is true of ${unordered.length - 1} more.`}`.trim() });
    else { good.sort((a, b) => a.v[0] - b.v[0] || a.line - b.line); out.notes.push(`Sorted by time; ${unordered.length} row${unordered.length === 1 ? ' was' : 's were'} out of order`); }
  }
  const kept: number[][] = [];
  let group: number[][] = [], firstRepeat: number | null = null;
  const close = () => {
    if (group.length === 0) return;
    if (group.length === 1 || o.duplicates === 'first') kept.push(group[0]);
    else if (o.duplicates === 'mean') kept.push(group[0].map((t, c) => { if (c === 0) return t; const v = group.map((g) => g[c]).filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN; }));
    else kept.push(group[group.length - 1]);
    group = [];
  };
  for (const { line, v } of good) {
    if (group.length && v[0] === group[0][0]) { out.duplicates++; firstRepeat ??= line; } else close();
    group.push(v);
  }
  close();
  if (out.duplicates) {
    if (o.duplicates === 'refuse') out.problems.push({ row: firstRepeat, message: `Its time is not later than the row before: ${out.duplicates} row${out.duplicates === 1 ? ' repeats' : 's repeat'} a time already given.` });
    else out.notes.push(`${out.duplicates} repeated time${out.duplicates === 1 ? '' : 's'}: kept the ${o.duplicates}`);
  }
  if (kept.some((r) => r[0] >= 0 && r[0] <= 90 * 86_400_000) && !rows.every((r) => RECORD.test(r[o.time] ?? ''))) out.problems.push({ row: null, message: 'Times between 1 January and 1 April 1970 cannot be told apart from day numbers of the synthetic record.' });
  for (const r of kept) for (let c = 1; c < r.length; c++) if (Number.isNaN(r[c])) out.blanks[c - 1]++;
  if (kept.length === 0 && out.problems.length === 0) out.problems.push({ row: null, message: 'No row is left to import.' });
  else if (kept.length && out.blanks.every((b) => b === kept.length)) out.problems.push({ row: null, message: 'Every reading is missing.' });
  const blanks = out.blanks.reduce((a, b) => a + b, 0);
  if (blanks) out.notes.push(`${blanks} missing reading${blanks === 1 ? '' : 's'} kept as gaps`);
  out.rows = kept;
  return out;
}

export const offsetLabel = (o: number | null) => {
  if (o === null) return `this computer’s zone, ${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
  if (o === 0) return 'UTC';
  const a = Math.abs(o);
  return `UTC${o < 0 ? '−' : '+'}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
};
/** Offsets in use somewhere in the world. */
export const OFFSETS = [-720, -660, -600, -570, -540, -480, -420, -360, -300, -240, -210, -180, -120, -60, 0, 60, 120, 180, 210, 240, 270, 300, 330, 345, 360, 390, 420, 480, 525, 540, 570, 600, 630, 660, 720, 765, 780, 840];
