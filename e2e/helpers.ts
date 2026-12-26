import { readFileSync } from 'node:fs';
import { expect, test as base, type Locator, type Page, type Response } from '@playwright/test';

/** True once React runs the page. Before that a list can be changed, but nothing hears it, which only a test is quick enough to notice. */
const running = () => ['main h1', 'header button', 'footer a'].every((q) => { const e = document.querySelector(q); return !e || Object.keys(e).some((k) => k.startsWith('__reactProps')); });

/** No test may cause an error in the page, and none asks the real map service for tiles. */
export const test = base.extend<{ errors: string[] }>({
  errors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 300)); });
    await page.route('**://tile.openstreetmap.org/**', (r) => r.abort());
    for (const name of ['goto', 'reload'] as const) {
      const plain = page[name].bind(page) as (...a: unknown[]) => Promise<Response | null>;
      Object.assign(page, { [name]: async (...a: unknown[]) => { const r = await plain(...a); await page.waitForFunction(running, undefined, { timeout: 10_000 }); return r; } });
    }
    await use(errors);
    expect(errors).toEqual([]);
  }, { auto: true }],
});
export { expect };

export const ROUTES = ['/', '/telemetry', '/gis', '/alerts', '/reach', '/bathymetry', '/depth', '/sediment', '/hydraulics', '/river-training', '/verification', '/research', '/data', '/pressure', '/analytics', '/predictions', '/stations', '/scenarios', '/reports', '/settings', '/diagnostics'];

export const main = (p: Page) => p.locator('main');
export const inspector = (p: Page) => p.getByRole('complementary', { name: 'Inspector' });
export async function open(p: Page, path: string, title: string | RegExp) {
  await p.goto(path);
  await expect(p.getByRole('heading', { level: 1, name: title })).toBeVisible();
}
export async function download(p: Page, button: Locator) {
  const [d] = await Promise.all([p.waitForEvent('download'), button.click()]);
  return { name: d.suggestedFilename(), text: readFileSync(await d.path(), 'utf8') };
}
export const file = (name: string, text: string) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });

/** Made-up hourly readings with a rise, a gap of six hours and one blank cell. For tests only. */
export function levels(days = 20) {
  const pad = (n: number) => String(n).padStart(2, '0'), lines = ['Date,Water level (m),Discharge (m3/s),Remark'];
  for (let i = 0; i < days * 24; i++) {
    if (i >= 100 && i < 106) continue;
    const d = new Date(Date.UTC(2026, 6, 1) + i * 3_600_000), v = 5 + 3 * Math.exp(-(((i - 240) / 40) ** 2)) + 0.05 * Math.sin(i / 4);
    lines.push(`${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/2026 ${pad(d.getUTCHours())}:00,${i === 50 ? '' : v.toFixed(3)},${(400 * (v - 3) ** 1.5).toFixed(1)},made up`);
  }
  return lines.join('\n');
}
/** Imports the made-up readings and links them to a demonstration station, through the interface. */
export async function importLevels(p: Page, station = 'Assi Ghat Station') {
  await open(p, '/data?kind=time-series', 'Data studio');
  await p.getByLabel('Data file').setInputFiles(file('gauge.csv', levels()));
  await expect(p.getByLabel('Keep Remark')).not.toBeChecked();
  await p.getByLabel('Time zone, where a time states none').selectOption('330');
  await p.getByLabel('Name', { exact: true }).fill('Test gauge');
  await p.getByLabel('Source', { exact: true }).fill('Made up for a test');
  await p.getByLabel('Station these readings belong to').selectOption({ label: `${station} (demonstration)` });
  await p.getByRole('button', { name: /^Import \d+ rows/ }).click();
  await expect(p.getByText(/Test gauge imported: 474 rows/)).toBeVisible();
}
export const showMyData = (p: Page) => p.getByRole('button', { name: 'Your data', exact: true }).first().click();
/** What the browser has saved under one name. */
export const stored = (p: Page, key: string) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
export const nav = async (p: Page, name: string) => { await p.getByRole('navigation', { name: 'Workspaces', exact: true }).getByRole('link', { name, exact: true }).click(); };
export const stage = (p: Page, name: string) => p.getByRole('navigation', { name: 'Stages' }).getByRole('button', { name: new RegExp(`^${name}`) }).click();
/** Types into the search box and opens the first result. The box is asked for again if the page was still starting. */
export async function search(p: Page, words: string) {
  const box = p.getByRole('dialog').getByRole('combobox');
  await expect(async () => { if (!(await box.isVisible())) await p.keyboard.press('Control+k'); await expect(box).toBeVisible({ timeout: 1000 }); }).toPass();
  await box.fill(words); await p.keyboard.press('Enter');
}
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
/** Stands in for the map service. `works` is asked at every tile. */
export async function mapService(p: Page, works: () => boolean) {
  await p.unroute('**://tile.openstreetmap.org/**');
  await p.route('**://tile.openstreetmap.org/**', (r) => (works() ? r.fulfill({ contentType: 'image/png', body: PIXEL, headers: { 'access-control-allow-origin': '*' } }) : r.abort()));
}
