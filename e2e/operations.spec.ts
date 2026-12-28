import { download, expect, main, open, stored, test } from './helpers';

test('a board is composed, arranged, copied to a file and kept', async ({ page }) => {
  await open(page, '/', /Command Center/);
  await page.getByRole('button', { name: 'Record', exact: true }).first().click();
  await page.getByLabel('Board', { exact: true }).selectOption({ label: 'New board…' });
  await expect(page.getByRole('heading', { level: 1, name: 'Board 1' })).toBeVisible();
  for (const tile of ['value', 'chart', 'text']) await page.getByLabel('Add a tile').selectOption(tile);
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Watch the bend at Assi');
  const chart = main(page).getByRole('region', { name: /^Water level, Varanasi/ }).nth(1);
  await chart.getByLabel('Station 1').selectOption({ label: 'Assi Ghat Station' });
  await page.getByLabel('Station 2').selectOption({ label: 'Ramnagar Bridge Station' });
  await page.getByRole('button', { name: 'Move Text earlier' }).click();
  await page.getByRole('textbox', { name: 'Board name' }).fill('Flood watch');
  const saved = await download(page, page.getByRole('button', { name: 'Save as file' }));
  expect(saved.name).toBe('Flood watch.json');
  await page.getByRole('button', { name: 'Finish arranging' }).click();
  await expect(main(page).getByText('Watch the bend at Assi')).toBeVisible();
  await expect(main(page).getByRole('region', { name: 'Water level, Assi Ghat, Ramnagar Bridge' }).locator('.recharts-surface').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Flood watch' })).toBeVisible();
  await expect(main(page).locator('section h2')).toHaveText(['Water level', 'Text', 'Water level']);
  await page.getByLabel('Board file').setInputFiles({ name: 'board.json', mimeType: 'application/json', buffer: Buffer.from(saved.text) });
  await expect(page.getByLabel('Board', { exact: true }).locator('option', { hasText: 'Flood watch' })).toHaveCount(2);
  await page.getByRole('button', { name: 'Arrange tiles' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete this board' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Command Center/ })).toBeVisible();
});

test('a measure is shelved with a reason, returned, and both are in the handling log', async ({ page }) => {
  await open(page, '/alerts', 'Alerts and incidents');
  await page.getByRole('button', { name: 'Record', exact: true }).first().click();
  await page.getByRole('button', { name: 'Handling log' }).click();
  await page.getByLabel('Your name, for the log').fill('Shyam');
  await page.getByRole('button', { name: /^Limit events/ }).click();
  await expect(page.getByRole('button', { name: 'Shelve', exact: true })).toBeDisabled();
  await page.getByLabel('Station to shelve').selectOption({ label: 'Assi Ghat Station' });
  await page.getByLabel('Measure to shelve').selectOption('waterLevel');
  await page.getByLabel('For', { exact: true }).selectOption('168');
  await page.getByLabel('Reason').fill('Sensor under repair');
  await page.getByRole('button', { name: 'Shelve', exact: true }).click();
  await expect(main(page).getByText(/Until Day 41.*Sensor under repair \(Shyam\)/)).toBeVisible();
  // The flood passes the gauge while it is on the shelf.
  await page.evaluate(() => { const t = JSON.parse(localStorage.getItem('riversight.timeline.v1')!); localStorage.setItem('riversight.timeline.v1', JSON.stringify({ ...t, cursor: 40 * 86_400_000 })); });
  await page.reload();
  await expect(main(page).getByText(/shelved and not shown/)).toBeVisible();
  await page.getByRole('button', { name: 'Shelved', exact: true }).click();
  await expect(main(page).getByText(/Assi Ghat Station.*Shelved/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Shelved', exact: true }).click();
  await page.getByRole('button', { name: 'Return now' }).click();
  await page.getByRole('button', { name: 'Acknowledge shown' }).click();
  await page.getByRole('button', { name: 'Handling log' }).click();
  await expect(main(page).getByRole('region', { name: 'Handling log' }).getByRole('row')).toHaveCount(4);
  await expect(main(page).getByRole('row', { name: /Acknowledged.*\(simulated\) Shyam/ })).toBeVisible();
});

test('an incident records its cause, its outcome and who changed it', async ({ page }) => {
  await open(page, '/alerts', 'Alerts and incidents');
  await page.getByRole('button', { name: 'Record', exact: true }).first().click();
  await page.evaluate(() => { const t = JSON.parse(localStorage.getItem('riversight.timeline.v1')!); localStorage.setItem('riversight.timeline.v1', JSON.stringify({ ...t, cursor: 40 * 86_400_000 })); });
  await page.reload();
  await page.getByRole('button', { name: 'Open incident from shown' }).click();
  await page.getByLabel('Responsible').fill('Duty engineer');
  await page.getByLabel('Next look on').fill('2020-01-01');
  await expect(main(page).getByText('The day for the next look has come')).toBeVisible();
  await page.getByLabel('Status', { exact: true }).selectOption('resolved');
  await expect(main(page).getByText('Closed without a cause or what was done')).toBeVisible();
  await page.getByLabel('Cause').fill('Drawn flood wave');
  await page.getByLabel('What was done').fill('Nothing. It is a demonstration.');
  await expect(main(page).getByText(/^Closed without/)).toBeHidden();
  await expect(main(page).getByText('Responsible: Duty engineer.')).toBeVisible();
  const out = await download(page, page.getByRole('button', { name: 'Export', exact: true }));
  expect(out.text).toContain('Cause: Drawn flood wave');
  expect((await stored(page, 'riversight.incidents.v1'))[0]).toMatchObject({ status: 'resolved', owner: 'Duty engineer', reviewOn: '2020-01-01' });
});

test('the program can be kept in the browser, and opens without its server', async ({ page, context, errors }) => {
  test.setTimeout(120_000);
  await open(page, '/settings', 'Settings');
  await main(page).getByRole('button', { name: 'Keep the program in this browser' }).click();
  await expect(main(page).getByText(/^Kept on .*Every workspace opens at this address without the server\.$/)).toBeVisible({ timeout: 60_000 });
  // The worker looks after pages opened from now on.
  await page.reload();
  await context.setOffline(true);
  for (const [path, title] of [['/hydraulics', 'Hydraulics'], ['/river-training', /design studio/i], ['/reach', '3D reach'], ['/gis', 'GIS studio']] as const) await open(page, path, title);
  // The readings of a server are never kept, so nothing old can pass for new.
  expect(await page.evaluate(async () => { const all: string[] = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) all.push(new URL(r.url).pathname); return all.filter((u) => u.startsWith('/api/')); })).toEqual([]);
  await context.setOffline(false);
  await open(page, '/settings', 'Settings');
  await main(page).getByRole('button', { name: 'Stop keeping it' }).click();
  await expect(main(page).getByText('Off. Without its server the program does not open.')).toBeVisible();
  await page.reload();
  await context.setOffline(true);
  await expect(page.goto('/hydraulics')).rejects.toThrow();
  await context.setOffline(false);
  errors.length = 0;
});
