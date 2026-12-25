import { CSV_LIMITS, type CsvTable } from './csv';
import { readDataset, type Dataset } from './dataset';

export const DATASET_FORMAT = 'riversight-dataset-1';
type Result = { ok: true; table: CsvTable } | { ok: true; dataset: Dataset } | { ok: false; error: string };

/** Everything about one dataset, for another copy of the application. Missing readings are written as null. */
export const datasetToJson = (d: Dataset) => JSON.stringify({ format: DATASET_FORMAT, dataset: d }, null, 1);

const cell = (v: unknown): string | null => (v === null || v === undefined ? '' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : typeof v === 'string' ? v.trim() : null);

/** Reads a list of records, a table given as columns and rows, or a dataset exported from here. */
export function parseJson(text: string): Result {
  if (text.length > CSV_LIMITS.bytes) return { ok: false, error: 'The file is larger than 8 MB.' };
  let x: unknown;
  try { x = JSON.parse(text); } catch (e) { return { ok: false, error: `This is not valid JSON. ${e instanceof Error ? e.message.slice(0, 120) : ''}`.trim() }; }
  const o = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  if (o.format === DATASET_FORMAT) { const d = readDataset(o.dataset); return d ? { ok: true, dataset: d } : { ok: false, error: 'The dataset in this file is damaged.' }; }
  let header: string[], body: unknown[][];
  if (Array.isArray(o.columns) && Array.isArray(o.rows) && o.columns.every((c) => typeof c === 'string') && o.rows.every(Array.isArray)) { header = o.columns as string[]; body = o.rows as unknown[][]; }
  else {
    const list = Array.isArray(x) ? x : Array.isArray(o.data) ? o.data : null;
    if (!list || list.length === 0 || !list.every((r) => typeof r === 'object' && r !== null && !Array.isArray(r))) return { ok: false, error: 'Expected a list of records such as [{"time": "2026-07-01T06:00", "level_m": 5.2}], or an object with columns and rows.' };
    // Every name used by any record is a column, so a record without it has a gap there.
    header = [...new Set(list.flatMap((r) => Object.keys(r as object)))];
    body = list.map((r) => header.map((h) => (r as Record<string, unknown>)[h]));
  }
  if (body.length > CSV_LIMITS.rows) return { ok: false, error: `The file has more than ${CSV_LIMITS.rows} rows.` };
  if (header.length === 0 || header.length > CSV_LIMITS.columns) return { ok: false, error: `Expected 1 to ${CSV_LIMITS.columns} columns.` };
  if (new Set(header.map((h) => h.toLowerCase())).size !== header.length) return { ok: false, error: 'Two columns have the same name.' };
  const rows: string[][] = [];
  for (const [i, r] of body.entries()) {
    const cells = r.map(cell);
    if (cells.some((c) => c === null)) return { ok: false, error: `Record ${i + 1} holds a list or an object inside a value. Only plain values can be read.` };
    rows.push(cells as string[]);
  }
  return { ok: true, table: { header: header.map((h) => h.trim()), rows } };
}
