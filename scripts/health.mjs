// Asks a RIVERSIGHT server whether it is well, for a scheduled task or a monitoring service.
// Run with: npm run health                         asks http://localhost:3000
//       or: npm run health -- https://my.site       asks another address
// Ends with 0 when all is well, 1 when a watched station is silent, 2 when the server or its storage does not work.
import { existsSync, readFileSync } from 'node:fs';

const site = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '');
const token = process.env.RIVERSIGHT_TOKEN ?? (existsSync('.env.local') ? /^\s*RIVERSIGHT_TOKEN\s*=\s*(\S+)/m.exec(readFileSync('.env.local', 'utf8'))?.[1] : undefined);
const end = (code, text) => { (code ? console.error : console.log)(text); process.exit(code); };
const ask = async (path) => {
  let r;
  try { r = await fetch(`${site}/api/v1/${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(10_000) }); } catch (e) { end(2, `${site} does not answer: ${e.cause?.code ?? e.message}`); }
  if (!r.ok) end(2, `${site}/api/v1/${path} answered with status ${r.status}`);
  return r.json();
};
const s = await ask('status');
if (s.storage === 'off') end(0, 'The site answers. Storage is switched off.');
if (s.storage !== 'ready') end(2, `The site answers, but its storage does not work: ${s.storage}`);
if (!s.allowed) end(0, 'The site answers and its storage is ready. Set RIVERSIGHT_TOKEN to check the stations too.');
const { silent } = await ask('events?limit=1');
if (silent.length) end(1, silent.map((x) => `${x.station} has been silent since ${new Date(x.since).toISOString()}`).join('\n'));
end(0, 'The site answers, its storage is ready, and no watched station is silent.');
