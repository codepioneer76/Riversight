import { BASEMAPS, apiEndpoints } from '@/config/siteConfig';
import { mockStations } from '@/data/mockStations';
import { HYDRAULIC_CASES, HYDRAULIC_METHODS } from '@/lib/hydraulics/hds4';
import { verifyCase } from '@/lib/river-training';
import { SELF_TEST_CASES, SELF_TEST_METHOD } from '@/lib/river-training/selfTest';
import { AS_DRAWN, RECORD_DAYS, recordFor } from '@/lib/simulation/record';

export type Outcome = 'ok' | 'attention' | 'failed';
export interface CheckResult { outcome: Outcome; detail: string; ms?: number }
export interface Check { id: string; group: 'Application routes' | 'Browser' | 'Map' | 'Calculation'; label: string; run: () => Promise<CheckResult> }

const api = (name: string, path: string, valid: (b: Record<string, unknown>) => string | null): Check => ({
  id: `api:${name}`, group: 'Application routes', label: path,
  run: async () => {
    const t = performance.now(), r = await fetch(path, { cache: 'no-store', signal: AbortSignal.timeout(8000) }), body = (await r.json()) as Record<string, unknown>, ms = performance.now() - t;
    if (!r.ok) return { outcome: 'failed', detail: `Answered with status ${r.status}`, ms };
    if ((body.meta as { simulated?: boolean } | undefined)?.simulated !== true) return { outcome: 'failed', detail: 'The answer does not say that it is simulated', ms };
    const text = valid(body);
    return text ? { outcome: 'ok', detail: text, ms } : { outcome: 'failed', detail: 'The answer has an unexpected form', ms };
  },
});
const list = (key: string, word: string) => (b: Record<string, unknown>) => (Array.isArray(b[key]) ? `${(b[key] as unknown[]).length} ${word}, simulated` : null);

export const CHECKS: Check[] = [
  api('stations', apiEndpoints.stations, list('data', 'stations')),
  api('telemetry', `${apiEndpoints.telemetry}?stationId=STN-001&mode=historical&points=10`, list('data', 'readings')),
  api('alerts', apiEndpoints.alerts, list('data', 'sample alerts')),
  api('predictions', apiEndpoints.predictions, (b) => (b.modelsConnected === 0 ? `${(b.predictions as unknown[]).length} fixed samples, no model connected` : null)),
  api('bathymetry', apiEndpoints.bathymetry, list('data', 'sample sections')),
  { id: 'server-storage', group: 'Application routes', label: '/api/v1/status', run: async () => {
    const t = performance.now(), r = await fetch('/api/v1/status', { cache: 'no-store', signal: AbortSignal.timeout(8000) }), b = (await r.json()) as { storage?: string; allowed?: boolean }, ms = performance.now() - t;
    if (b.storage === 'ready') return { outcome: 'ok', detail: b.allowed ? 'Storage on this server is on and unlocked' : 'Storage on this server is on, and locked in this browser', ms };
    return b.storage === 'off' ? { outcome: 'ok', detail: 'Storage on this server is switched off, which is its normal state', ms } : { outcome: 'attention', detail: b.storage === 'old-node' ? 'Storage needs Node.js 22.13 or later on the server' : 'Storage has no token, so it stays off', ms };
  } },
  { id: 'storage', group: 'Browser', label: 'Saving your work', run: async () => {
    const key = 'riversight.probe', value = 'x'.repeat(1000);
    localStorage.setItem(key, value);
    const ok = localStorage.getItem(key) === value;
    localStorage.removeItem(key);
    return ok ? { outcome: 'ok', detail: 'The browser saves and returns data' } : { outcome: 'failed', detail: 'Saved data did not come back' };
  } },
  { id: 'webgl', group: 'Browser', label: '3D graphics', run: async () => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return { outcome: 'attention', detail: 'WebGL 2 is not available. The 3D reach shows a plan instead' };
    const info = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software/i.test(name) ? { outcome: 'attention', detail: `Works without a graphics card, so 3D is slow (${name.slice(0, 80)})` } : { outcome: 'ok', detail: name.slice(0, 100) };
  } },
  ...BASEMAPS.filter((b) => b.url).map((b): Check => ({ id: `tiles:${b.id}`, group: 'Map', label: `${b.label} tiles`, run: () => new Promise((done) => {
    // One tile of Varanasi, the same the map itself asks for.
    const img = new Image(), t = performance.now(), end = (r: CheckResult) => { clearTimeout(timer); img.onload = img.onerror = null; done(r); };
    const timer = setTimeout(() => end({ outcome: 'failed', detail: 'No answer in 8 seconds. Maps show a coordinate grid instead' }), 8000);
    img.onload = () => end({ outcome: 'ok', detail: 'One map tile received', ms: performance.now() - t });
    img.onerror = () => end({ outcome: 'failed', detail: 'The tile service refused or could not be reached. Maps show a coordinate grid instead', ms: performance.now() - t });
    img.src = b.url!.replace('{z}', '12').replace('{x}', '2992').replace('{y}', '1748');
  }) })),
  { id: 'engine', group: 'Calculation', label: 'Calculation engine', run: async () => {
    const t = performance.now(), bad = SELF_TEST_CASES.filter((c) => verifyCase(SELF_TEST_METHOD, c).outcome !== 'passed').length;
    return { outcome: bad ? 'failed' : 'ok', detail: bad ? 'The known answers were not reproduced' : 'Rectangle arithmetic, units and iteration give the known answers', ms: performance.now() - t };
  } },
  { id: 'hds4', group: 'Calculation', label: 'Published hydraulics examples', run: async () => {
    const t = performance.now(), bad = HYDRAULIC_CASES.filter((c) => verifyCase(HYDRAULIC_METHODS.find((m) => m.id === c.methodologyId)!, c).outcome !== 'passed').length;
    return { outcome: bad ? 'failed' : 'ok', detail: bad ? `${bad} of ${HYDRAULIC_CASES.length} not reproduced` : `${HYDRAULIC_CASES.length} of ${HYDRAULIC_CASES.length} reproduced (FHWA HDS-4)`, ms: performance.now() - t };
  } },
  { id: 'record', group: 'Calculation', label: '90-day record', run: async () => {
    const t = performance.now(), rows = mockStations.map((s) => recordFor(s.id, AS_DRAWN)), good = rows.every((r) => r.length === RECORD_DAYS * 24 + 1 && r.every((x) => Number.isFinite(x.waterLevel) && Number.isFinite(x.discharge)));
    return { outcome: good ? 'ok' : 'failed', detail: good ? `${rows.length} stations, ${rows[0].length} hourly readings each` : 'Some readings are missing', ms: performance.now() - t };
  } },
];

export async function runCheck(c: Check): Promise<CheckResult> {
  try { return await c.run(); }
  catch (e) { return { outcome: 'failed', detail: e instanceof DOMException && e.name === 'TimeoutError' ? 'No answer in 8 seconds' : e instanceof Error ? e.message.slice(0, 160) : 'Failed' }; }
}

/** What the project was meant to connect to, and what is really there. */
export const INTEGRATIONS: Array<{ name: string; purpose: string; needs: string }> = [
  { name: 'MQTT broker', purpose: 'Receives readings from river stations', needs: 'The address of a broker, an account and the list of its topics. The bridge that passes messages on is ready: npm run mqtt:bridge' },
  { name: 'TimescaleDB', purpose: 'Stores real time series', needs: 'Only if the data outgrows the built-in SQLite file: a PostgreSQL server with TimescaleDB' },
  { name: 'ADCP and level sensors', purpose: 'Measure velocity, discharge and level', needs: 'Instruments that send to /api/v1/observations, each with a key of its own, or files from past campaigns, which can be imported today in Data studio' },
  { name: 'Survey and terrain service', purpose: 'Supplies real bed and bank levels', needs: 'Survey files with a stated height reference. Reach surveys can be imported today in Data studio' },
  { name: 'Forecasts for a real river', purpose: 'Level, depth or sediment ahead of time', needs: 'A long record of that river. Models can be trained and tested on one in Forecast lab, as was done with the Choptank River of the examples' },
  { name: 'Alert delivery (SMS, email)', purpose: 'Sends warnings to people', needs: 'Official limits, a responsible operator and an account with a delivery service. The server can pass events of observed readings to one address; none is set up. Never for simulated data' },
];
