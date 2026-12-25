/** `lines` are row numbers as a spreadsheet shows them, counting the header as 1. */
export interface CsvTable { header: string[]; rows: string[][] }

export const CSV_LIMITS = { bytes: 8_000_000, rows: 50_000, columns: 30 } as const;

/** Reads comma-, semicolon- or tab-separated text with quoted fields (RFC 4180). */
export function parseCsv(text: string): { ok: true; table: CsvTable } | { ok: false; error: string } {
  if (text.length > CSV_LIMITS.bytes) return { ok: false, error: 'The file is larger than 8 MB.' };
  const src = text.replace(/^\uFEFF/, '');
  const first = src.slice(0, src.search(/\r?\n|$/));
  const delimiter = [',', ';', '\t'].reduce((a, b) => (first.split(b).length > first.split(a).length ? b : a));
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  const endRow = () => { row.push(field.trim()); field = ''; if (row.some((c) => c !== '')) rows.push(row); row = []; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field.trim() === '') { quoted = true; field = ''; }
    else if (c === delimiter) { row.push(field.trim()); field = ''; }
    else if (c === '\n') endRow();
    else if (c !== '\r') field += c;
    if (rows.length > CSV_LIMITS.rows + 1) return { ok: false, error: `The file has more than ${CSV_LIMITS.rows} rows.` };
  }
  if (quoted) return { ok: false, error: 'A quoted value is never closed.' };
  endRow();
  if (rows.length < 2) return { ok: false, error: 'The file needs a header row and at least one row of data.' };
  const [header, ...body] = rows;
  if (header.length > CSV_LIMITS.columns) return { ok: false, error: `The file has more than ${CSV_LIMITS.columns} columns.` };
  if (new Set(header.map((h) => h.toLowerCase())).size !== header.length) return { ok: false, error: 'Two columns have the same name.' };
  return { ok: true, table: { header, rows: body } };
}

/** Quotes where needed, and stops spreadsheets from running text as a formula. */
export function toCsv(header: string[], rows: Array<Array<string | number>>): string {
  const cell = (v: string | number) => {
    // A missing reading is a blank cell, which every spreadsheet understands.
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
