/** `above` counts lines before the header and between it and the data, so that a row can be named as a spreadsheet numbers it. */
export interface CsvTable { header: string[]; rows: string[][]; above?: number }
/** The number that a spreadsheet gives to a row of the table. */
export const lineOf = (t: Pick<CsvTable, 'above'>, i: number) => i + 2 + (t.above ?? 0);

export const CSV_LIMITS = { bytes: 8_000_000, rows: 50_000, columns: 30 } as const;

/** Leading lines that begin with # are remarks, as in the files of the US Geological Survey. The last of them is the header when it has as many columns as the line below it. */
function remarks(src: string): { text: string; above: number } {
  const lines = /^(#[^\n]*(\n|$))+/.exec(src)?.[0].split('\n').slice(0, -1) ?? [], rest = src.slice(lines.reduce((n, l) => n + l.length + 1, 0));
  if (lines.length === 0 || !rest.trim()) return { text: src, above: 0 };
  const last = lines[lines.length - 1].slice(1).trim(), width = (s: string) => Math.max(...[',', ';', '\t'].map((d) => s.split(d).length));
  return width(last) > 1 && width(last) === width(rest.split('\n')[0]) ? { text: `${last}\n${rest}`, above: lines.length - 1 } : { text: rest, above: lines.length };
}

/** Reads comma-, semicolon- or tab-separated text with quoted fields (RFC 4180). */
export function parseCsv(text: string): { ok: true; table: CsvTable } | { ok: false; error: string } {
  if (text.length > CSV_LIMITS.bytes) return { ok: false, error: 'The file is larger than 8 MB.' };
  const { text: src, above } = remarks(text.replace(/^\uFEFF/, ''));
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
  // USGS files say below the header how wide each column is and what it holds, as in 5s, 14n or 20d.
  const widths = body.length > 1 && body[0].length === header.length && body[0].every((c) => /^\d+[snd]$/.test(c));
  return { ok: true, table: { header, rows: widths ? body.slice(1) : body, ...(above + Number(widths) > 0 && { above: above + Number(widths) }) } };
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
