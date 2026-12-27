// Measures how quickly the storage of a server answers when it holds a lot. Use it on a server of its own with an EMPTY data
// folder, never on one with real readings: it fills the storage with a million made-up values.
//   RIVERSIGHT_DATA_DIR=load-test RIVERSIGHT_TOKEN=... RIVERSIGHT_RATE_LIMIT=0 npm start -- -p 3222
//   RIVERSIGHT_TOKEN=... node scripts/load-test.mjs http://localhost:3222 [readings]
const [site = 'http://localhost:3222', count = '1000000'] = process.argv.slice(2), token = process.env.RIVERSIGHT_TOKEN, total = Number(count);
if (!token) { console.error('Set RIVERSIGHT_TOKEN.'); process.exit(1); }
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
const call = async (path, body) => { const t = performance.now(), r = await fetch(`${site}/api/v1/${path}`, { headers, ...(body && { method: 'POST', body: JSON.stringify(body) }) }), text = await r.text(); if (!r.ok) throw new Error(`${path}: ${r.status} ${text.slice(0, 200)}`); return { ms: performance.now() - t, body: JSON.parse(text), bytes: text.length }; };
const { series } = (await call('series')).body;
if (series.length) { console.error('This storage is not empty. Nothing was sent.'); process.exit(1); }
const at = (list, p) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * p))], say = (name, list) => console.log(`${name.padEnd(46)} median ${at(list, 0.5).toFixed(0).padStart(5)} ms   95 of 100 within ${at(list, 0.95).toFixed(0).padStart(5)} ms   longest ${Math.max(...list).toFixed(0).padStart(5)} ms`);

const STATIONS = 20, EACH = 5000, start = Date.UTC(2020, 0, 1), write = [], began = performance.now();
for (let sent = 0, k = 0; sent < total; sent += EACH, k++) {
  const s = k % STATIONS, first = Math.floor(k / STATIONS) * EACH;
  const r = await call('observations', { station: `LOAD-${s + 1}`, source: 'Load test, made up', nature: 'simulated', readings: Array.from({ length: EACH }, (_, i) => ({ metric: 'waterLevel', unit: 'm', value: Math.round((5 + 2 * Math.sin((first + i) / 500) + s / 10) * 1000) / 1000, time: start + (first + i) * 60_000 })) });
  write.push(r.ms);
}
console.log(`${total.toLocaleString('en')} readings of ${STATIONS} stations stored in ${((performance.now() - began) / 1000).toFixed(0)} s.\n`);
say(`Store ${EACH.toLocaleString('en')} readings`, write);
const many = async (name, n, f) => { const l = []; for (let i = 0; i < n; i++) l.push((await f(i)).ms); say(name, l); };
await many('Store one reading', 200, (i) => call('observations', { station: 'LOAD-1', source: 'Load test, made up', nature: 'simulated', readings: [{ metric: 'waterLevel', unit: 'm', value: 5, time: Date.UTC(2010, 0, 1) + i * 60_000 }] }));
await many('List the series with their counts', 30, () => call('series'));
const ids = (await call('series')).body.series.map((s) => s.id);
await many('Read one day of a station', 200, (i) => call(`observations?series=${ids[i % ids.length]}&from=${start + i * 3_600_000}&to=${start + i * 3_600_000 + 86_400_000}`));
await many('Read the newest 50,000 of a station', 20, (i) => call(`observations?series=${ids[i % ids.length]}`));
const { seq } = (await call(`observations?series=${ids[0]}&limit=1`)).body;
await many('Ask for news when there is none', 200, () => call(`changes?after=${seq}`));
const together = await Promise.all(Array.from({ length: 50 }, (_, i) => call(`observations?series=${ids[i % ids.length]}&limit=1440`)));
say('50 browsers ask for a day at the same moment', together.map((r) => r.ms));
