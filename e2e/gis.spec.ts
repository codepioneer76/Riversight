import { download, expect, file, inspector, main, open, stored, test } from './helpers';

const site = JSON.stringify({ type: 'FeatureCollection', features: [
  { type: 'Feature', properties: { name: 'North bank', kind: 'bank' }, geometry: { type: 'LineString', coordinates: [[83.0, 25.31], [83.05, 25.33]] } },
  { type: 'Feature', properties: { name: 'Bar <img src=x onerror=window.__x=1>', kind: 'bar' }, geometry: { type: 'Polygon', coordinates: [[[83.01, 25.27], [83.03, 25.27], [83.03, 25.29], [83.01, 25.29], [83.01, 25.27]]] } },
] });

test('a layer is kept, styled, searched, reordered and exported', async ({ page }) => {
  await open(page, '/gis', 'GIS studio');
  const input = page.getByLabel('GeoJSON file');
  await input.setInputFiles(file('bad.geojson', '{"type":"Point","coordinates":[700000,2800000]}'));
  await expect(page.getByText(/bad\.geojson was not added.*WGS 84/)).toBeVisible();
  await input.setInputFiles(file('site.geojson', site));
  await expect(page.getByText('site: 2 features added and saved in this browser.')).toBeVisible();
  await input.setInputFiles(file('second.geojson', '{"type":"Point","coordinates":[83.02,25.28]}'));
  await expect(page.getByText('second: 1 feature added')).toBeVisible();
  const list = main(page).getByRole('region', { name: 'Layers' });
  const names = () => list.getByRole('button', { name: /^Open / }).evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')));
  expect(await names()).toEqual(['Open second', 'Open site']);
  await list.getByRole('button', { name: 'Move second down' }).click();
  expect(await names()).toEqual(['Open site', 'Open second']);
  await page.reload();
  await expect(list.getByRole('button', { name: 'Open site' })).toBeVisible();
  expect(await names()).toEqual(['Open site', 'Open second']);
  await list.getByRole('button', { name: 'Open site' }).click();
  await inspector(page).getByLabel('Colour').selectOption('series-2');
  await inspector(page).getByLabel('Search features').fill('bar');
  await expect(inspector(page).getByText('1 of 2')).toBeVisible();
  const out = await download(page, inspector(page).getByRole('button', { name: 'Export 1' }));
  expect(JSON.parse(out.text).features).toHaveLength(1);
  await inspector(page).getByRole('button', { name: /^Bar/ }).click();
  await inspector(page).getByLabel('Name', { exact: true }).fill('Site two');
  await inspector(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(list.getByRole('button', { name: 'Open Site two' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __x?: number }).__x)).toBeUndefined();
});

test('a drawing is measured, reshaped, undone and saved', async ({ page }) => {
  await open(page, '/gis', 'GIS studio');
  await page.getByRole('button', { name: 'Measure area' }).click();
  const place = page.getByLabel('Latitude, longitude');
  for (const p of ['25.27, 83.01', '25.27, 83.03', '25.29, 83.03', '25.29, 83.01']) { await place.fill(p); await place.press('Enter'); }
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  // 0.02° by 0.02° at latitude 25.28° on WGS 84.
  await expect(inspector(page).getByText(/^44[67]\.\d+ ha, perimeter 8\.4\d km$/)).toBeVisible();
  await inspector(page).getByRole('button', { name: 'Edit shape' }).click();
  await page.getByTitle('Point 3 of 4').click();
  await place.fill('25.30, 83.04'); await place.press('Enter');
  await expect(page.getByRole('button', { name: 'Save shape' })).toBeEnabled();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save shape' })).toBeDisabled();
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await page.getByRole('button', { name: 'Save shape' }).click();
  await inspector(page).getByLabel('Notes').fill('Drawn in a test');
  await page.reload();
  await page.getByRole('button', { name: 'Table', exact: true }).click();
  await main(page).getByRole('button', { name: 'Area 1' }).click();
  await expect(inspector(page).getByLabel('Notes')).toHaveValue('Drawn in a test');
  await expect(inspector(page).getByText(/^44[67]\./)).toHaveCount(0);
});

test('the chart under the map moves the clock', async ({ page }) => {
  await open(page, '/gis', 'GIS studio');
  await page.getByRole('button', { name: 'Record', exact: true }).click();
  await page.getByRole('button', { name: 'Chart', exact: true }).click();
  const time = page.locator('footer, [aria-label="Timeline"]').getByText(/^Day \d+, \d\d:00$/).first(), before = await time.innerText();
  const plot = main(page).locator('.recharts-surface').first(), box = (await plot.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.4);
  await page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.4);
  await expect(time).not.toHaveText(before);
});

test('the map opens where it was left, and can show the whole river again', async ({ page }) => {
  await open(page, '/gis', 'GIS studio');
  const view = async () => (await stored(page, 'riversight.map.v1'))?.view as { at: [number, number]; zoom: number } | null;
  await page.getByLabel('Latitude, longitude').fill('25.31, 83.01');
  await page.getByRole('button', { name: 'Go to this place' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(async () => (await view())?.at.map((v) => v.toFixed(2)).join()).toBe('83.01,25.31');
  const left = await view();
  await page.reload();
  await expect(page.locator('.leaflet-container')).toBeVisible();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(async () => (await view())!.zoom).toBeGreaterThan(left!.zoom);
  expect((await view())!.at.map((v) => v.toFixed(3))).toEqual(left!.at.map((v) => v.toFixed(3)));
  await page.getByRole('button', { name: 'Show the whole river' }).click();
  await expect.poll(async () => (await view())!.zoom).toBeLessThan(left!.zoom);
});
