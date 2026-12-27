// Opens RIVERSIGHT in Mozilla Firefox, or in WebKitGTK, whose engine is the one in Safari, and goes through its main paths.
// Playwright drives Chromium only here, so this speaks the W3C WebDriver protocol to the browser's own driver.
// Needs the browser, its driver, and a running site. Set HEADED=1 to see the window. Some computers draw no 3D without it.
// Firefox: FIREFOX=/path/to/firefox GECKODRIVER=/path/to/geckodriver npm run test:firefox -- http://localhost:3000
// WebKit:  WEBKIT=/path/to/MiniBrowser WEBKITDRIVER=/path/to/WebKitWebDriver npm run test:webkit -- http://localhost:3000 (Linux only)
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const webkit = process.argv[2] === 'webkit';
const site = (process.argv[3] ?? 'http://localhost:3000').replace(/\/$/, ''), PORT = 4455, HERE = `http://127.0.0.1:${PORT}`;
const PAGES = ['/', '/telemetry', '/gis', '/alerts', '/reach', '/bathymetry', '/depth', '/sediment', '/hydraulics', '/river-training', '/verification', '/research', '/data', '/pressure', '/analytics', '/predictions', '/stations', '/scenarios', '/reports', '/settings', '/diagnostics'];
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const folder = mkdtempSync(join(tmpdir(), 'riversight-browser-'));

const driver = webkit ? spawn(process.env.WEBKITDRIVER ?? 'WebKitWebDriver', [`--port=${PORT}`], { stdio: 'ignore' }) : spawn(process.env.GECKODRIVER ?? 'geckodriver', ['--port', String(PORT), '--log', 'error'], { stdio: 'ignore' });
driver.on('error', (e) => { console.error(`The driver does not start: ${e.message}`); process.exit(2); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let session = '';
async function ask(method, path, body) {
  const r = await fetch(`${HERE}${session && `/session/${session}`}${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });
  const { value } = await r.json();
  if (value?.error) throw new Error(`${path}: ${value.error}, ${value.message}`);
  return value;
}
const run = (script, ...args) => ask('POST', '/execute/sync', { script, args });
const go = (path) => ask('POST', '/url', { url: site + path });
const KEY = 'element-6066-11e4-a52e-4f735466cecf';
/** Waits for an element that matches the XPath, and gives its number. */
async function find(xpath, ms = 12_000) { for (const end = Date.now() + ms; ; await wait(150)) { try { return (await ask('POST', '/element', { using: 'xpath', value: xpath }))[KEY]; } catch (e) { if (Date.now() > end) throw e; } } }
const click = async (xpath) => ask('POST', `/element/${await find(xpath)}/click`, {});
const upload = async (xpath, file) => ask('POST', `/element/${await find(xpath)}/value`, { text: file.includes('\n') ? file : resolve(file) });
const choose = async (label, option) => click(`//select[@aria-label="${label}"]/option[contains(., "${option}")]`);
const sees = (text, ms) => find(`//*[contains(normalize-space(.), "${text}")][not(self::script)]`, ms);
const button = (name) => click(`//main//button[normalize-space(.)="${name}" or @aria-label="${name}"]`);
const stage = (name) => click(`//nav[@aria-label="Stages"]//button[starts-with(normalize-space(.), "${name}")]`);

let errors = [], failed = 0, passed = 0;
async function check(name, work) {
  errors = [];
  try {
    await work(); await wait(150);
    if (!bidi) errors.push(...(await noted()));
    if (errors.length) throw new Error(`errors in the console: ${errors.slice(0, 3).join(' | ')}`);
    passed++; console.log(`  passed  ${name}`);
  } catch (e) {
    failed++; console.log(`  FAILED  ${name}\n          ${e.message.slice(0, 600)}`);
    await ask('GET', '/screenshot').then((png) => writeFileSync(join(folder, `failed-${failed}.png`), Buffer.from(png, 'base64'))).catch(() => {});
  }
}

for (let i = 0; i < 40; i++) { try { if ((await ask('GET', '/status')).ready) break; } catch { /* not up yet */ } await wait(250); }
const options = webkit
  ? { 'webkitgtk:browserOptions': { binary: process.env.WEBKIT, args: ['--automation', '--geometry=1440x960'] } }
  : { browserName: 'firefox', webSocketUrl: true, 'moz:firefoxOptions': { binary: process.env.FIREFOX, args: [...(process.env.HEADED ? [] : ['-headless']), '--width=1440', '--height=960'], prefs: { 'webgl.force-enabled': true } } };
const { sessionId, capabilities: c } = await ask('POST', '/session', { capabilities: { alwaysMatch: options } });
session = sessionId;
if (webkit) await ask('POST', '/window/rect', { width: 1440, height: 960 }).catch(() => {});
// The console is heard over WebDriver BiDi, which only Firefox offers here. In WebKit, faults that the program notes itself are read instead.
let bidi = null;
if (c.webSocketUrl) {
  bidi = new WebSocket(c.webSocketUrl);
  await new Promise((ok, no) => { bidi.onopen = ok; bidi.onerror = no; });
  // A map picture that the network refuses is the network's, and the page has its own message for it.
  bidi.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'log.entryAdded' && d.params.level === 'error' && !/openstreetmap/.test(d.params.text + JSON.stringify(d.params.source ?? ''))) errors.push(d.params.text.slice(0, 200)); };
  bidi.send(JSON.stringify({ id: 1, method: 'session.subscribe', params: { events: ['log.entryAdded'] } }));
}
const noted = () => run("const l = JSON.parse(localStorage.getItem('riversight.faults.v1') || '[]'); localStorage.removeItem('riversight.faults.v1'); return l.map((f) => f.message)");
console.log(`${webkit ? 'WebKitGTK' : 'Firefox'} ${c.browserVersion} on ${c.platformName}, ${site}\n`);

try {
  await go('/');
  for (const path of PAGES) await check(`${path} opens, does not scroll sideways, and has no accessibility fault that a program can find`, async () => {
    await go(path); await find('//h1'); await wait(path === '/reach' ? 2500 : 900);
    const over = await run('return document.documentElement.scrollWidth - document.documentElement.clientWidth'); if (over > 0) throw new Error(`${over} px too wide`);
    await run(axe);
    const faults = await ask('POST', '/execute/async', { script: 'const done = arguments[0]; axe.run({ exclude: ["iframe"] }, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }).then((r) => done(r.violations.map((v) => v.id + ": " + v.nodes[0].target.join(" "))), (e) => done([String(e)]))', args: [] });
    if (faults.length) throw new Error(faults.join('; '));
  });
  await check('the published spur method reproduces its 16 printed answers', async () => {
    await go('/river-training'); await choose('Load a published method', 'boulder spur'); await stage('Verify'); await sees('1 passed, 0 failed, 0 not run');
  });
  await check('a case is calculated, saved and there again after a reload', async () => {
    await stage('Site data'); await button('New case'); await stage('Calculate'); await choose('Fill in from a solved example', 'boulder spur'); await sees('22.323');
    await go('/river-training'); await stage('Calculate'); await sees('22.323');
  });
  await check('a real river record is imported, drawn and used by the workspaces', async () => {
    await go('/data?kind=time-series'); await button('load a real record'); await sees('4383 of 4383 rows ready');
await click('//label[starts-with(normalize-space(.), "Station these readings belong to")]/following::select[1]/option[2] | //label[starts-with(normalize-space(.), "Station these readings belong to")]//select/option[2]');
    await button('Import 4383 rows'); await sees('imported: 4383 rows');
    await click('//aside[@aria-label="Inspector"]//a[normalize-space(.)="Analyse its history"]'); await sees('stated by you to be observations'); await find('//main//*[contains(@class, "recharts-line-curve") or contains(@class, "recharts-area")]');
  });
  await check('a shapefile is read and drawn on the map', async () => {
    await go('/gis'); await find('//*[contains(@class, "leaflet-container")]');
    await upload('//input[@aria-label="Map file"]', ['shp', 'dbf', 'prj', 'cpg'].map((e) => resolve(`src/test/data/natural-earth/ne_110m_rivers_lake_centerlines.${e}`)).join('\n'));
    await sees('ne_110m_rivers_lake_centerlines: 13 features added'); await find('//*[contains(@class, "leaflet-overlay-pane")]//*[name()="path"]');
  });
  await check('the theme changes and stays', async () => {
    await go('/settings'); const before = await run('return getComputedStyle(document.body).backgroundColor'); await click('//main//button[normalize-space(.)="Light"]'); await wait(300);
    const after = await run('return getComputedStyle(document.body).backgroundColor'); if (before === after) throw new Error('the background did not change');
    await go('/'); await wait(500); if ((await run('return getComputedStyle(document.body).backgroundColor')) !== after) throw new Error('the choice was lost');
  });
} finally {
  bidi?.close(); await ask('DELETE', '').catch(() => {}); driver.kill();
}
console.log(`\n${passed} passed, ${failed} failed${failed ? `. Pictures of the failures: ${folder}` : ''}`);
process.exit(failed ? 1 : 0);
