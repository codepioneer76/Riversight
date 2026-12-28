// Sends the readings of a CSV file to the storage of a RIVERSIGHT server, as a data logger would.
// Example:
//   node scripts/send-readings.mjs readings.csv --station OWN-1 --nature observed --source "Level logger 7" \
//     --column "level_m=waterLevel:m" --column "flow_m3s=discharge:m³/s"
// The first column must hold times with a time zone, such as 2026-07-01T06:00:00+05:30.
// The token is read from RIVERSIGHT_TOKEN or from .env.local. The address is http://localhost:3000 unless --url says otherwise.
import { existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const stop = (message) => { console.error(message); process.exit(1); };
const { values: o, positionals: [file] } = parseArgs({ allowPositionals: true, options: { station: { type: 'string' }, nature: { type: 'string', default: 'unstated' }, source: { type: 'string' }, column: { type: 'string', multiple: true, default: [] }, url: { type: 'string', default: 'http://localhost:3000' } } });
if (!file || !o.station || !o.source || o.column.length === 0) stop('Give a CSV file, --station, --source and at least one --column "name=measure:unit". See the top of this script.');

const token = process.env.RIVERSIGHT_TOKEN ?? (existsSync('.env.local') ? /^\s*RIVERSIGHT_TOKEN\s*=\s*(\S+)/m.exec(readFileSync('.env.local', 'utf8'))?.[1] : undefined);
if (!token) stop('No token found. Run "npm run storage:on" first, or set RIVERSIGHT_TOKEN.');

const lines = readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
if (lines.some((l) => l.includes('"'))) stop('This script reads plain CSV without quotation marks. Import the file in Data studio instead.');
const header = lines[0].split(',').map((h) => h.trim());
const columns = o.column.map((c) => {
  const [name, rest] = [c.slice(0, c.lastIndexOf('=')), c.slice(c.lastIndexOf('=') + 1)], [metric, unit] = rest.split(':'), index = header.indexOf(name);
  if (index < 1 || !metric || !unit) stop(`"${c}" does not name a column of the file with its measure and unit.`);
  return { index, metric, unit };
});
const readings = lines.slice(1).flatMap((l) => { const cells = l.split(',').map((x) => x.trim()); return columns.flatMap((c) => (cells[c.index] ? [{ time: cells[0], metric: c.metric, value: Number(cells[c.index]), unit: c.unit }] : [])); });

let added = 0, repeated = 0, conflicts = 0;
for (let i = 0; i < readings.length; i += 5000) {
  const r = await fetch(`${o.url}/api/v1/observations`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'X-Riversight-Sender': 'send-readings script' }, body: JSON.stringify({ station: o.station, source: o.source, nature: o.nature, readings: readings.slice(i, i + 5000) }) }).catch((e) => stop(`The server could not be reached at ${o.url}: ${e.cause?.code ?? e.message}`));
  const b = await r.json();
  if (!r.ok) stop([b.error?.message ?? `The server answered with ${r.status}.`, ...(b.error?.problems ?? []).map((p) => `  ${p.at}: ${p.message}`)].join('\n'));
  added += b.added; repeated += b.repeated; conflicts += b.conflicts.length;
}
console.log(`${added} readings stored, ${repeated} were already there${conflicts ? `, ${conflicts} refused because another value is stored for that time` : ''}.`);
