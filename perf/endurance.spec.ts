import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { ROUTES } from '../e2e/helpers';

/** What a page still holds after a clean-up. A leak shows as growth from round to round. */
async function held(page: Page, s: CDPSession) {
  await s.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(300); await s.send('HeapProfiler.collectGarbage');
  const { metrics } = await s.send('Performance.getMetrics'), of = (n: string) => metrics.find((m) => m.name === n)?.value ?? 0;
  return { 'memory, MB': Math.round(of('JSHeapUsedSize') / 1e5) / 10, 'parts of the page': of('Nodes'), listeners: of('JSEventListeners') };
}

test('moving through every workspace again and again does not fill the memory', async ({ page }) => {
  test.setTimeout(900_000);
  await page.route('**://tile.openstreetmap.org/**', (r) => r.abort());
  const s = await page.context().newCDPSession(page), table: Array<Record<string, number>> = [];
  await s.send('Performance.enable'); await s.send('HeapProfiler.enable');
  await page.goto('/');
  for (let round = 1; round <= 8; round++) {
    // Links of the sidebar, so that the page is never loaded afresh.
    for (const route of [...ROUTES.slice(1), '/']) {
      await page.locator(`nav a[href="${route}"]`).first().click();
      await page.waitForURL((u) => u.pathname === route);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.waitForTimeout(250);
    }
    table.push({ round, ...(await held(page, s)) });
  }
  console.table(table);
  // The first rounds load what is kept on purpose. After that the page should stay about as it is.
  expect(table[7]['memory, MB']).toBeLessThan(table[2]['memory, MB'] * 1.25);
  expect(table[7]['parts of the page']).toBeLessThan(table[2]['parts of the page'] * 1.5 + 500);
});

test('a page left open with moving readings does not fill the memory', async ({ page }) => {
  test.setTimeout(900_000);
  const minutes = Number(process.env.RIVERSIGHT_ENDURE_MINUTES ?? 5), s = await page.context().newCDPSession(page), table: Array<Record<string, number>> = [];
  await page.route('**://tile.openstreetmap.org/**', (r) => r.abort());
  await s.send('Performance.enable'); await s.send('HeapProfiler.enable');
  await page.goto('/telemetry'); await page.waitForTimeout(20_000);
  for (let m = 0; m <= minutes; m++) { table.push({ minute: m, ...(await held(page, s)) }); if (m < minutes) await page.waitForTimeout(60_000); }
  console.table(table);
  expect(table.at(-1)!['memory, MB']).toBeLessThan(table[1]['memory, MB'] * 1.25);
});
