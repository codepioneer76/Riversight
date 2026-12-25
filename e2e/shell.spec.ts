import { download, expect, importLevels, inspector, main, mapService, nav, open, ROUTES, search, showMyData, stored, test } from './helpers';

for (const mode of ['live', 'record', 'data'] as const) test(`every workspace opens without an error, showing ${mode === 'data' ? 'imported data of an own station' : mode}`, async ({ page }) => {
  test.setTimeout(180_000);
  if (mode === 'data') {
    await open(page, '/stations', 'Stations and sensors');
    await page.getByRole('button', { name: 'New station' }).click();
    await page.getByLabel('Name', { exact: true }).fill('Own station'); await page.getByLabel('Code').fill('OWN-1');
    await page.getByLabel('Latitude, decimal degrees').fill('25.3'); await page.getByLabel('Longitude, decimal degrees').fill('83.0');
    await page.getByLabel('Water level', { exact: true }).check(); await page.getByRole('button', { name: 'Add station' }).click();
    await importLevels(page);
    await main(page).getByRole('button', { name: 'Details' }).click();
    await page.getByLabel('These are the readings of').selectOption({ label: 'Own station' });
    await showMyData(page);
  } else { await open(page, '/', /Command Center/); if (mode === 'record') await page.getByRole('button', { name: 'Record', exact: true }).click(); }
  for (const r of ROUTES) { await page.goto(r); await expect(page.getByRole('heading', { level: 1 }), r).toBeVisible(); await page.waitForTimeout(r === '/reach' ? 3000 : 700); await expect(page.locator('nextjs-portal, [data-nextjs-dialog]')).toHaveCount(0); }
});

test('a missing map service is explained and can be tried again', async ({ page }) => {
  let works = false;
  await mapService(page, () => works);
  await open(page, '/', /Command Center/);
  await expect(page.getByText('OpenStreetMap cannot be reached.')).toBeVisible();
  works = true;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.leaflet-tile-loaded').first()).toBeAttached();
  await expect(page.getByText('cannot be reached')).toHaveCount(0);
});

test('search moves between workspaces, items and themes by keyboard', async ({ page }) => {
  await open(page, '/', /Command Center/);
  await search(page, 'hydraul');
  await page.waitForURL('**/hydraulics');
  await search(page, 'light theme');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await search(page, 'rajghat');
  await expect.poll(async () => (await stored(page, 'riversight.workspace.v2'))?.stationId).toBe('STN-004');
});

test('the clock is shared, and keys control it', async ({ page }) => {
  await open(page, '/', /Command Center/);
  await page.locator('h1').click();
  await page.keyboard.press('r');
  const cursor = async () => (await stored(page, 'riversight.timeline.v1')).cursor as number;
  await expect.poll(async () => (await stored(page, 'riversight.timeline.v1'))?.mode).toBe('record');
  const before = await cursor();
  await page.keyboard.press('.');
  await expect.poll(cursor).toBe(before + 3_600_000);
  await page.keyboard.press('g'); await page.keyboard.press('y');
  await page.waitForURL('**/analytics');
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('tabs, layouts and pane sizes are kept', async ({ page }) => {
  await open(page, '/hydraulics', 'Hydraulics');
  const tabs = page.getByRole('navigation', { name: 'Open workspaces' });
  await expect(tabs.getByRole('link')).toHaveCount(2);
  await page.getByRole('button', { name: 'Layouts' }).click();
  await page.getByLabel(/Save open tabs/).fill('Mine');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.keyboard.press('Escape');
  const handle = page.getByRole('separator', { name: 'Inspector width' }), width = async () => Number(await handle.getAttribute('aria-valuenow'));
  const before = await width();
  await handle.focus(); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  expect(await width()).toBe(before + 32);
  await page.getByRole('button', { name: 'Layouts' }).click();
  await page.getByRole('dialog', { name: 'Layouts' }).getByRole('button', { name: 'Mine', exact: true }).click();
  await expect.poll(width).toBe(before);
  await tabs.getByRole('button', { name: 'Close Hydraulic lab' }).click();
  await page.waitForURL((u) => u.pathname === '/');
});

test('a backup holds datasets and brings everything back', async ({ page }) => {
  await importLevels(page);
  await nav(page, 'Research library');
  await page.getByRole('button', { name: 'New note' }).click();
  await page.getByLabel('Title').fill('Ask about chapter');
  await open(page, '/settings', 'Settings');
  const backup = await download(page, page.getByRole('button', { name: 'Download backup' }));
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await Promise.all([page.waitForEvent('load'), page.getByRole('alert').getByRole('button', { name: 'Delete everything' }).click()]);
  await open(page, '/data', 'Data studio');
  await expect(page.getByText('None yet.')).toBeVisible();
  await open(page, '/settings', 'Settings');
  await page.getByLabel('Backup file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByText('This is not a RIVERSIGHT backup.')).toBeVisible();
  await page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backup.text) });
  await expect(page.getByText(/It holds imported datasets: 1/)).toBeVisible();
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Replace my data' }).click()]);
  await open(page, '/data', 'Data studio');
  await expect(main(page).getByRole('button', { name: /Test gauge.*Supplies Assi Ghat Station/ })).toBeVisible();
  await open(page, '/research', 'Research library');
  await expect(main(page).getByText('Ask about chapter').first()).toBeVisible();
});

test('diagnostics does not pretend that anything is connected', async ({ page }) => {
  await mapService(page, () => true);
  await open(page, '/diagnostics', 'Diagnostics');
  await expect(main(page).getByText(/Checked at/)).toBeVisible({ timeout: 20_000 });
  expect(await main(page).getByText('Not connected').count()).toBeGreaterThanOrEqual(6);
  await expect(main(page).getByRole('table', { name: 'Checks' }).getByText('Failed')).toHaveCount(0);
});

test('live conditions raise events that can be acknowledged', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '/', /Command Center/);
  await page.getByRole('banner').getByLabel('Simulated condition').selectOption('high');
  await expect(page.locator('footer').getByText(/[1-9]\d* open event/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Acknowledge all' }).click();
  await expect(inspector(page)).toBeVisible();
});

test('on a phone the simulated condition is chosen in the menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/', /Command Center/);
  await expect(page.getByRole('banner').getByLabel('Simulated condition')).toBeHidden();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByLabel('Simulated condition').last().selectOption('low');
  await expect(page.locator('footer').getByText('Low water')).toBeAttached();
});

test('the clock line stands where a chart was clicked, and it moves without redrawing the charts', async ({ page }) => {
  await open(page, '/telemetry', 'Telemetry');
  await page.getByRole('button', { name: 'Record', exact: true }).click();
  const chart = main(page).locator('.recharts-wrapper').first(), line = main(page).locator('[data-clock]').first();
  for (const share of [0.2, 0.5, 0.9]) {
    const box = (await chart.boundingBox())!, x = box.x + 56 + (box.width - 80) * share;
    await page.mouse.click(x, box.y + 60);
    await expect.poll(async () => Math.abs((await line.boundingBox())!.x - x)).toBeLessThan(4);
  }
  await chart.evaluate((el) => { const seen = { n: 0 }; (window as unknown as { seen: { n: number } }).seen = seen; new MutationObserver((l) => { seen.n += l.length; }).observe(el, { childList: true, subtree: true, attributes: true }); });
  await page.mouse.move(5, 300);
  await page.waitForTimeout(300);
  await page.evaluate(() => { (window as unknown as { seen: { n: number } }).seen.n = 0; });
  await page.getByRole('button', { name: 'Back one hour' }).click();
  const before = (await line.boundingBox())!.x;
  for (let i = 0; i < 30; i++) await page.getByRole('button', { name: 'Back one hour' }).click();
  expect((await line.boundingBox())!.x).toBeLessThan(before);
  expect(await page.evaluate(() => (window as unknown as { seen: { n: number } }).seen.n)).toBe(0);
});
