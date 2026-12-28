import { download, expect, file, inspector, main, open, stored, test } from './helpers';

const site = JSON.stringify({ type: 'FeatureCollection', features: [
  { type: 'Feature', properties: { name: 'North bank', kind: 'bank' }, geometry: { type: 'LineString', coordinates: [[83.0, 25.31], [83.05, 25.33]] } },
  { type: 'Feature', properties: { name: 'Bar <img src=x onerror=window.__x=1>', kind: 'bar' }, geometry: { type: 'Polygon', coordinates: [[[83.01, 25.27], [83.03, 25.27], [83.03, 25.29], [83.01, 25.29], [83.01, 25.27]]] } },
] });

test('a layer is kept, styled, searched, reordered and exported', async ({ page }) => {
  await open(page, '/gis', 'GIS studio');
  const input = page.getByLabel('Map file');
  await input.setInputFiles(file('bad.geojson', '{"type":"Point","coordinates":[700000,2800000]}'));
  // Projected numbers bring up a question, not a guess. Cancelled here, answered in a test of its own.
  await expect(inspector(page).getByText(/may be projected/)).toBeVisible();
  await inspector(page).getByRole('button', { name: 'Cancel' }).click();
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
  await inspector(page).getByLabel('Colour', { exact: true }).selectOption('series-2');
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

test('files in other systems: UTM by question, a real shapefile, KML and a table of points', async ({ page }) => {
  await open(page, '/gis', 'GIS studio');
  const input = page.getByLabel('Map file'), side = inspector(page);
  await input.setInputFiles(file('utm.geojson', '{"type":"Point","coordinates":[702600.7227,2800408.1429]}'));
  await side.getByRole('button', { name: 'Add layer' }).click();
  await expect(side.getByRole('alert')).toHaveText('Choose the coordinate system.');
  await side.getByLabel('Its coordinates are').selectOption('32644');
  await side.getByRole('button', { name: 'Add layer' }).click();
  await expect(page.getByText('utm: 1 feature added')).toBeVisible();
  const out = await download(page, side.getByRole('button', { name: 'Export', exact: true }));
  const [lng, lat] = JSON.parse(out.text).features[0].geometry.coordinates;
  expect([lng.toFixed(6), lat.toFixed(6)]).toEqual(['83.012500', '25.306500']);

  await input.setInputFiles(['shp', 'dbf', 'prj', 'cpg'].map((e) => `src/test/data/natural-earth/ne_110m_rivers_lake_centerlines.${e}`));
  await expect(page.getByText('ne_110m_rivers_lake_centerlines: 13 features added')).toBeVisible();
  await expect(side.getByRole('button', { name: /^Brahmaputra/ })).toBeVisible();

  await input.setInputFiles(file('places.kml', '<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>Ghat</name><Point><coordinates>83.01,25.3,0</coordinates></Point></Placemark></Document></kml>'));
  await expect(page.getByText('places: 1 feature added')).toBeVisible();

  const rows = [[0, 0, 50], [400, 0, 51], [400, 400, 52], [0, 400, 53], [200, 200, 51.5]].map(([x, y, z]) => `${700000 + x},${2800000 + y},${z}`);
  await input.setInputFiles(file('soundings.csv', `easting,northing,bed\n${rows.join('\n')}`));
  await side.getByLabel('Its coordinates are').selectOption('32644');
  await side.getByRole('button', { name: 'Add layer' }).click();
  await expect(page.getByText('soundings: 5 features added')).toBeVisible();

  await page.getByRole('button', { name: 'Work out' }).click();
  await side.getByLabel('Tool').selectOption('surface');
  await side.getByLabel('Points of').selectOption({ label: 'soundings' });
  await side.getByLabel('Value').selectOption('bed');
  await expect(side.getByText(/Average error when each point is estimated from the others/)).toBeVisible();
  await side.getByLabel(/^Water level/).fill('55');
  await side.getByRole('button', { name: 'Make the surface' }).click();
  await expect(page.getByText(/^\d+ cells of \d+ m\. Leaving out/)).toBeVisible();
  await expect(side.getByRole('list', { name: 'Classes of depth' }).getByText('4.5 to 6')).toBeVisible();
});

test('a buffer and an overlay say how much ground they cover', async ({ page }) => {
  await open(page, '/gis', 'GIS studio');
  await page.getByLabel('Map file').setInputFiles(file('site.geojson', site));
  await expect(page.getByText('site: 2 features')).toBeVisible();
  const side = inspector(page);
  await page.getByRole('button', { name: 'Work out' }).click();
  await side.getByLabel('Around').selectOption({ label: 'site' });
  await side.getByLabel('Which of its features').selectOption({ label: 'North bank' });
  await side.getByLabel('Distance, m').fill('5000');
  await side.getByRole('button', { name: 'Make the buffer' }).click();
  await expect(page.getByText(/^Everything within 5\.00 km of North bank of site: 1\d\d\.\d+ km²\./)).toBeVisible();
  await page.getByRole('button', { name: 'Work out' }).click();
  await side.getByLabel('Tool').selectOption('overlay');
  await side.getByLabel('First').selectOption({ label: 'site' });
  await side.getByLabel('Which of its features').first().selectOption({ index: 2 });
  await side.getByLabel('Second').selectOption({ label: 'Within 5.00 km of North bank of site' });
  await side.getByRole('button', { name: 'Overlay them' }).click();
  await expect(page.getByText(/^Where both are: [\d.]+ (ha|km²)\./)).toBeVisible();
});

test('two surveys with positions: zones by the user’s own limit, and depth on the map', async ({ page }) => {
  const survey = (bed: number[]) => `chainage,distance,elevation,easting,northing\n${bed.flatMap((z, i) => [[0, z + 6], [10, z], [50, z], [60, z + 6]].map(([d, e]) => [i * 100, d, e, 700000 + d, 2800000 + i * 100].join(','))).join('\n')}`;
  for (const [name, bed] of [['Before', [50, 50, 50, 50, 50]], ['After', [50, 51, 51.5, 50, 50.4]]] as const) {
    await open(page, '/data?kind=reach-survey', 'Data studio');
    await page.getByLabel('Data file').setInputFiles(file(`${name}.csv`, survey([...bed])));
    await page.getByLabel('Source', { exact: true }).fill('Made up for a test');
    await page.getByLabel('Height reference, if known').fill('Test');
    await page.getByRole('button', { name: 'Check and import' }).click();
    await expect(page.getByText('Choose one. A wrong zone puts the survey in the wrong place.')).toBeVisible();
    await page.getByLabel(/^Positions in/).selectOption('32644');
    await page.getByRole('button', { name: 'Check and import' }).click();
    await expect(page.getByText(`${name} imported: 20 rows, all valid.`)).toBeVisible();
  }
  await inspector(page).getByRole('link', { name: 'Analyse its sections' }).click();
  await main(page).getByLabel('Earlier survey').selectOption({ label: 'Before' });
  await expect(main(page).getByText('Enter a limit above 0 to find zones.')).toBeVisible();
  await main(page).getByLabel('By at least, m').fill('0.5');
  await main(page).getByLabel('Over a length of at least, m').fill('0');
  await main(page).getByLabel('Where this limit comes from').fill('A test');
  await expect(main(page).getByRole('table', { name: 'Zones of change' }).getByRole('row').nth(1)).toHaveText('1100 m200 m27,5001.5200 m');
  await main(page).getByRole('button', { name: 'Put on the map' }).click();
  await main(page).getByRole('link', { name: 'Open it in the GIS studio' }).click();
  await expect(inspector(page).getByRole('button', { name: /^Zone 1/ })).toBeVisible();
  await page.getByRole('button', { name: 'Work out' }).click();
  await inspector(page).getByLabel('Tool').selectOption('depth');
  await inspector(page).getByLabel('Survey with positions').selectOption({ label: 'After' });
  await expect(inspector(page).getByText(/differ by less than 0\.1 m/)).toBeVisible();
  await inspector(page).getByLabel('Water level, m').fill('53');
  await inspector(page).getByRole('button', { name: 'Draw the depth' }).click();
  await expect(page.getByText('Depth of After drawn at 53 m.')).toBeVisible();
  await expect(inspector(page).getByLabel('Colour by')).toHaveValue('depth_m');
});
