/** Measured points from a table of numbers: one row for each point, with its position in two of the columns. */
import { lineOf, type CsvTable } from '@/lib/datasets/csv';
import { GEOJSON_LIMITS } from './geojson';
import { placeIn, type Crs } from './project';

const X = /^(x|e|lon|lng|long|longitude|easting|east|utm_?e|x_?coord)\b/i, Y = /^(y|n|lat|latitude|northing|north|utm_?n|y_?coord)\b/i;
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
/** Columns that look like a position. The user still confirms them. */
export const guessPosition = (header: readonly string[]) => ({ x: header.findIndex((h) => X.test(h.trim())), y: header.findIndex((h) => Y.test(h.trim())) });

export function pointsFrom(table: CsvTable, x: number, y: number, crs: Crs): { ok: true; features: GeoJSON.Feature[] } | { ok: false; error: string } {
  const { header, rows } = table;
  if (x < 0 || y < 0 || x === y) return { ok: false, error: 'Choose two different columns for the position.' };
  if (rows.length > GEOJSON_LIMITS.features) return { ok: false, error: `The table has ${rows.length.toLocaleString('en-IN')} rows. A layer can hold up to ${GEOJSON_LIMITS.features.toLocaleString('en-IN')} points, so thin it out or split it first.` };
  const features: GeoJSON.Feature[] = [];
  for (const [i, r] of rows.entries()) {
    const at = (m: string) => ({ ok: false as const, error: `Row ${lineOf(table, i)}: ${m}` });
    if (r.length !== header.length) return at(`it has ${r.length} values and the header has ${header.length}.`);
    if (!NUMBER.test(r[x]) || !NUMBER.test(r[y])) return at(`“${r[x].slice(0, 20)}, ${r[y].slice(0, 20)}” is not a position.`);
    const place = placeIn(crs, Number(r[x]), Number(r[y]));
    if (typeof place === 'string') return at(place);
    features.push({ type: 'Feature', properties: Object.fromEntries(header.flatMap((h, k) => (k === x || k === y ? [] : [[h, r[k] === '' ? null : NUMBER.test(r[k]) ? Number(r[k]) : r[k]]]))), geometry: { type: 'Point', coordinates: place } });
  }
  return features.length ? { ok: true, features } : { ok: false, error: 'The table has no rows.' };
}
