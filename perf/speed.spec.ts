import { expect, test } from '@playwright/test';
import { ROUTES } from '../e2e/helpers';

/**
 * Floors, not aims. They are set well below what was measured on a cloud computer with two cores and no graphics card, so that
 * only a real loss of speed fails. The processor is slowed down four times, to stand for an old laptop.
 */
const SLOWER = 4, LEAST_FPS = 25, MOST_OPEN = 6000, MOST_SCRIPT_KB = 600, MOST_IMPORT = 15_000;

test('every workspace opens in time, without too much program', async ({ page }) => {
  const s = await page.context().newCDPSession(page), table: Array<Record<string, string | number>> = [];
  await page.route('**://tile.openstreetmap.org/**', (r) => r.abort());
  await s.send('Emulation.setCPUThrottlingRate', { rate: SLOWER });
  for (const route of ROUTES) {
    const t = Date.now();
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 30_000 });
    // The page answers once React runs it, which is later than when it is seen.
    await page.waitForFunction(() => { const e = document.querySelector('header button'); return !!e && Object.keys(e).some((k) => k.startsWith('__reactProps')); });
    const ms = Date.now() - t, kb = await page.evaluate(() => Math.round(performance.getEntriesByType('resource').filter((r) => r.name.includes('/_next/static/') && r.name.endsWith('.js')).reduce((n, r) => n + (r as PerformanceResourceTiming).encodedBodySize, 0) / 1024));
    table.push({ page: route, 'ready after, ms': ms, 'program, KB': kb });
    expect.soft(ms, `${route} is slow to open`).toBeLessThan(MOST_OPEN);
    expect.soft(kb, `${route} loads too much program`).toBeLessThan(MOST_SCRIPT_KB);
  }
  console.table(table);
});

test('playback stays smooth', async ({ browser }) => {
  const table: Array<Record<string, string | number>> = [];
  for (const route of ['/', '/telemetry', '/analytics', '/predictions', '/gis']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addInitScript(() => { localStorage.setItem('riversight.timeline.v1', JSON.stringify({ mode: 'record', cursor: 31 * 864e5, from: 30 * 864e5, to: 50 * 864e5, speed: 24, metric: 'waterLevel', scenarioId: 'drawn', shape: { flood: 1, sediment: 1, lowWater: 1, delay: 0 } })); localStorage.setItem('riversight.map.v1', JSON.stringify({ basemap: 'grid' })); });
    const page = await context.newPage(), s = await context.newCDPSession(page);
    await s.send('Emulation.setCPUThrottlingRate', { rate: SLOWER });
    await page.goto(route); await page.waitForTimeout(1500);
    await page.getByRole('button', { name: /^Play/ }).first().click();
    const r = await page.evaluate(() => new Promise<{ fps: number; blocked: number }>((done) => {
      let long = 0, frames = 0;
      const o = new PerformanceObserver((l) => { for (const e of l.getEntries()) long += e.duration; });
      o.observe({ entryTypes: ['longtask'] });
      const from = performance.now(), tick = () => { frames++; const t = performance.now() - from; if (t < 6000) requestAnimationFrame(tick); else { o.disconnect(); done({ fps: Math.round((1000 * frames) / t), blocked: Math.round((100 * long) / t) }); } };
      requestAnimationFrame(tick);
    }));
    table.push({ page: route, 'frames per second': r.fps, 'time blocked, %': r.blocked });
    expect.soft(r.fps, `${route} stutters during playback`).toBeGreaterThanOrEqual(LEAST_FPS);
    await context.close();
  }
  console.table(table);
});

test('a file of 50,000 rows is read, checked and kept in time', async ({ page }) => {
  const start = Date.UTC(2020, 0, 1), rows = ['time,water_level_m,discharge_m3s'];
  for (let i = 0; i < 50_000; i++) rows.push(`${new Date(start + i * 900_000).toISOString()},${(5 + Math.sin(i / 500)).toFixed(3)},${(1000 + 300 * Math.sin(i / 500)).toFixed(1)}`);
  await page.goto('/data?kind=time-series');
  const s = await page.context().newCDPSession(page);
  await s.send('Emulation.setCPUThrottlingRate', { rate: SLOWER });
  const t = Date.now();
  await page.getByLabel('Data file').setInputFiles({ name: 'large.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\n')) });
  await expect(page.getByText('50000 of 50000 rows ready')).toBeVisible({ timeout: 60_000 });
  const read = Date.now() - t;
  await page.getByLabel('Source', { exact: true }).fill('Made up for a test');
  await page.getByRole('button', { name: 'Import 50000 rows' }).click();
  await expect(page.getByText(/large imported: 50000 rows/)).toBeVisible({ timeout: 60_000 });
  console.table([{ 'read and checked, ms': read, 'until kept and shown, ms': Date.now() - t }]);
  expect(Date.now() - t).toBeLessThan(MOST_IMPORT);
});

test('a map layer of 62,000 points is kept and drawn in time, and the map still moves', async ({ page }) => {
  // Made up: 2,000 round areas of 30 corners each in a grid.
  const ring = (k: number) => { const p = Array.from({ length: 30 }, (_, i) => [82.8 + (k % 50) * 0.008 + 0.003 * Math.cos((2 * Math.PI * i) / 30), 25.1 + Math.floor(k / 50) * 0.008 + 0.003 * Math.sin((2 * Math.PI * i) / 30)]); return [...p, p[0]]; };
  const layer = JSON.stringify({ type: 'FeatureCollection', features: Array.from({ length: 2000 }, (_, k) => ({ type: 'Feature', properties: { k }, geometry: { type: 'Polygon', coordinates: [ring(k)] } })) });
  const s = await page.context().newCDPSession(page);
  await page.addInitScript(() => localStorage.setItem('riversight.map.v1', JSON.stringify({ basemap: 'grid' })));
  await page.goto('/gis'); await expect(page.getByLabel('Map file')).toBeAttached(); await page.waitForTimeout(1500);
  await s.send('Emulation.setCPUThrottlingRate', { rate: SLOWER });
  const t = Date.now();
  await page.getByLabel('Map file').setInputFiles({ name: 'many.geojson', mimeType: 'application/json', buffer: Buffer.from(layer) });
  await expect(page.getByText('many: 2000 features added')).toBeVisible({ timeout: 60_000 });
  const added = Date.now() - t;
  const box = (await page.locator('.leaflet-container').boundingBox())!, [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const frames = page.evaluate(() => new Promise<number>((done) => { let n = 0; const from = performance.now(), tick = (now: number) => { n++; if (now - from < 3000) requestAnimationFrame(tick); else done((1000 * n) / (now - from)); }; requestAnimationFrame(tick); }));
  await page.mouse.move(x, y); await page.mouse.down();
  for (let i = 1; i <= 40; i++) { await page.mouse.move(x + 100 * Math.sin(i / 6), y + 60 * Math.sin(i / 4)); await page.waitForTimeout(40); }
  await page.mouse.up();
  const fps = await frames;
  console.table([{ 'until kept and drawn, ms': added, 'frames per second while the map is dragged': Math.round(fps) }]);
  expect(added).toBeLessThan(MOST_IMPORT); expect(fps).toBeGreaterThan(10);
});
