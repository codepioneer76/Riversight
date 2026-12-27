import { download, expect, file, importLevels, inspector, main, open, showMyData, test } from './helpers';

test('an imported series is mapped, linked and used by every workspace', async ({ page }) => {
  await importLevels(page);
  await showMyData(page);
  for (const [path, title] of [['/telemetry', 'Telemetry'], ['/analytics', 'Historical analytics'], ['/predictions', 'Forecast lab'], ['/', 'Command center'], ['/gis', 'GIS studio'], ['/alerts', 'Alerts and incidents'], ['/reports', 'Reports']]) {
    await open(page, path, title);
    await expect(main(page).getByText(/Not checked by RIVERSIGHT/).first(), path).toBeVisible();
  }
});

test('simulated and imported readings are never on screen together', async ({ page }) => {
  await importLevels(page);
  await open(page, '/telemetry', 'Telemetry');
  await expect(main(page).getByText('Simulated').first()).toBeVisible();
  await showMyData(page);
  const stations = main(page).getByLabel('Station').first();
  await expect(stations.locator('option')).toHaveCount(1);
  await expect(main(page).getByText('Your data').first()).toBeVisible();
  await page.reload();
  await expect(main(page).getByText('Your data').first()).toBeVisible();
});

test('the same statistics appear in Telemetry, history and the report', async ({ page }) => {
  await importLevels(page);
  await showMyData(page);
  await open(page, '/analytics', 'Historical analytics');
  const highest = await inspector(page).locator('dt', { hasText: 'Highest' }).locator('xpath=following-sibling::dd').innerText();
  await open(page, '/telemetry', 'Telemetry');
  await expect(main(page).getByRole('row').filter({ hasText: 'Water level' }).filter({ hasText: highest }).first()).toBeVisible();
  await open(page, '/reports', 'Reports');
  await page.getByLabel('Assi Ghat Station').check();
  await expect(page.frameLocator('iframe').getByRole('row').filter({ hasText: 'Water level' }).filter({ hasText: highest }).first()).toBeVisible();
  await expect(page.frameLocator('iframe').getByText(/were imported by the user/)).toBeVisible();
});

test('a faulty file is explained, and faults are handled only as chosen', async ({ page }) => {
  await open(page, '/data?kind=time-series', 'Data studio');
  await page.getByLabel('Data file').setInputFiles(file('bad.csv', 'time,level_m\n2026-07-01T06:00,5\n2026-07-01T07:00,oops\n2026-07-01T07:00,6\n'));
  await expect(page.getByText('Cannot be imported as it is')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Import/, exact: false }).last()).toBeDisabled();
  await page.getByLabel('Malformed rows').selectOption('skip');
  await expect(page.getByText('2 of 3 rows ready')).toBeVisible();
  await expect(page.getByText(/Its history will say: Left out 1 malformed row: 3/)).toBeVisible();
});

test('a measure of a station takes one source only', async ({ page }) => {
  await importLevels(page);
  await page.getByRole('button', { name: 'Import a file' }).click();
  await page.getByLabel('Drop a file here, or paste its contents').fill('time,level_m\n2026-07-01T06:00,5\n2026-07-01T07:00,6\n');
  await page.getByLabel('Station these readings belong to').selectOption({ label: 'Assi Ghat Station (demonstration)' });
  await expect(page.getByText(/already supplied by “Test gauge”/)).toBeVisible();
});

test('details, versions and export of a dataset', async ({ page }) => {
  await importLevels(page);
  await main(page).getByRole('button', { name: 'Details' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Renamed gauge');
  await page.getByRole('button', { name: 'Save details' }).click();
  await expect(page.getByText('Renamed from “Test gauge”')).toBeVisible();
  const out = await download(page, page.getByRole('button', { name: 'JSON with history' }));
  const d = JSON.parse(out.text).dataset;
  expect([out.name, d.revision, d.rows.length, d.stationId]).toEqual(['Renamed gauge.json', 3, 474, 'STN-003']);
  expect(d.rows[50][1]).toBeNull();
  await page.reload();
  await expect(main(page).getByRole('button', { name: /Renamed gauge/ })).toBeVisible();
  await inspector(page).getByRole('button', { name: 'Remove dataset' }).click();
  await inspector(page).getByRole('button', { name: 'Remove dataset' }).click();
  await expect(main(page).getByText('None yet.')).toBeVisible();
});

test('two datasets can be compared', async ({ page }) => {
  await importLevels(page);
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  await page.getByLabel('Add a column').selectOption({ label: 'Test gauge, Water level (m)' });
  await page.getByLabel('Add a column').selectOption({ label: 'Test gauge, Discharge (m3/s)' });
  await expect(page.getByRole('region', { name: 'Agreement' }).getByText('Different units').first()).toBeVisible();
});

test('forecasts are tested on data that no setting has seen', async ({ page }) => {
  await importLevels(page);
  await showMyData(page);
  await open(page, '/predictions', 'Forecast lab');
  await expect(main(page).getByText(/which no setting has seen/)).toBeVisible();
  await expect(main(page).getByRole('region', { name: 'Error of each method' }).getByRole('row')).toHaveCount(6);
  const out = await download(page, page.getByRole('button', { name: 'JSON', exact: true }));
  expect(JSON.parse(out.text)).toMatchObject({ data: 'imported by the user', warning: expect.stringContaining('Not a flood') });
});

test('a model is trained on imported readings, tested on a later part and kept in the register', async ({ page }) => {
  await importLevels(page);
  await showMyData(page);
  await open(page, '/predictions', 'Forecast lab');
  await page.getByRole('button', { name: 'Trained models' }).click();
  await page.getByLabel('Add a series').selectOption({ label: 'Assi Ghat, discharge' });
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Level from discharge');
  await page.getByRole('button', { name: 'Train and test' }).click();
  await expect(main(page).getByRole('region', { name: 'Trained models' }).getByRole('row')).toHaveCount(2);
  await expect(main(page).getByRole('region', { name: 'Error of the model and of simple methods' }).getByRole('row', { name: /^No change/ })).toBeVisible();
  await expect(main(page).getByRole('region', { name: 'Error without each series' }).getByRole('row')).toHaveCount(4);
  const saved = JSON.parse((await download(page, page.getByRole('button', { name: 'Model file' }))).text);
  expect(saved).toMatchObject({ name: 'Level from discharge', data: { kind: 'imported', sources: [{ name: 'Test gauge' }] }, warning: expect.stringContaining('Not a flood') });
  expect(saved.fit.to).toBeLessThan(saved.test.from);
  await page.reload();
  await expect(main(page).getByRole('button', { name: 'Level from discharge' })).toBeVisible();
  // On simulated readings the model stays in the register but is not used.
  await page.getByRole('button', { name: 'Record', exact: true }).first().click();
  await expect(main(page).getByText(/It was trained on imported readings/)).toBeVisible();
});

test('a column is calculated from the others, with a note of how', async ({ page }) => {
  await importLevels(page);
  await page.getByRole('button', { name: 'Calculate', exact: true }).click();
  await page.getByLabel('Formula').fill('Discharge_m3_s / depth');
  await expect(main(page).getByText(/“depth” is not a column/)).toBeVisible();
  await page.getByLabel('Formula').fill('Discharge_m3_s / Water_level_m');
  await expect(main(page).getByText(/473 values from/)).toBeVisible();
  await page.getByLabel('Name of the new column').fill('Q over level');
  await page.getByRole('button', { name: 'Add column' }).click();
  await expect(page.getByText('Column Q over level added.')).toBeVisible();
  await page.getByRole('button', { name: 'Details', exact: true }).click();
  await expect(main(page).getByText(/^Calculated: Discharge_m3_s \/ Water_level_m, where/)).toBeVisible();
  await expect(main(page).getByRole('list').getByText(/^Column “Q over level” calculated/)).toBeVisible();
  // The contents before this change can be brought back.
  await expect(main(page).getByRole('table', { name: 'Earlier versions' }).getByRole('cell', { name: /^Column “Q over level” calculated/ })).toBeVisible();
});

test('a what-if copy is marked, stands in for its original and can be undone', async ({ page }) => {
  await importLevels(page);
  await page.getByRole('button', { name: 'Calculate', exact: true }).click();
  await page.getByLabel('Multiply Water level (m) by').fill('1.5');
  await expect(main(page).getByText('“Water level (m)” × 1.5')).toBeVisible();
  await page.getByLabel('Name of the copy').fill('Half as high again');
  await page.getByRole('button', { name: 'Save as a what-if copy' }).click();
  await expect(page.getByText('Half as high again saved as a what-if copy.')).toBeVisible();
  await page.getByRole('button', { name: 'Details', exact: true }).click();
  await expect(page.getByLabel('The values are')).toBeDisabled();
  await page.getByRole('button', { name: 'Show it at Assi Ghat Station in place of the original' }).click();
  await expect(page.getByRole('button', { name: 'Put the original back at Assi Ghat Station' })).toBeVisible();
  await open(page, '/telemetry', 'Telemetry');
  await expect(main(page).getByText(/simulated, not observations/)).toBeVisible();
  await open(page, '/scenarios', 'Scenarios');
  const row = main(page).getByRole('region', { name: 'What-if copies of your data' }).getByRole('row', { name: /Half as high again/ });
  await expect(row).toContainText('Assi Ghat Station');
  await expect(row).toContainText('was 8');
  await row.getByRole('link').click();
  await page.getByRole('button', { name: 'Details', exact: true }).click();
  await page.getByRole('button', { name: 'Put the original back at Assi Ghat Station' }).click();
  await expect(main(page).getByText('Assi Ghat Station shows the original readings again.')).toBeVisible();
});

test('a section in feet is kept in metres, and says so', async ({ page }) => {
  await open(page, '/data?kind=cross-section', 'Data studio');
  await page.getByRole('textbox', { name: 'Drop a file here, or paste its contents' }).fill('distance,elevation\n0,10\n100,-10\n200,10');
  await page.getByLabel('Name', { exact: true }).fill('Feet');
  await page.getByLabel('Source', { exact: true }).fill('Made up for a test');
  await page.getByLabel('Distance is in').selectOption('ft');
  await page.getByLabel('Elevation is in').selectOption('ft');
  await page.getByRole('button', { name: 'Check and import' }).click();
  await expect(page.getByText('Lengths were converted to metres.')).toBeVisible();
  await page.getByRole('button', { name: 'Table', exact: true }).click();
  await expect(main(page).getByRole('cell', { name: '60.96' })).toBeVisible();
  await page.getByRole('button', { name: 'Details', exact: true }).click();
  await expect(main(page).getByText(/Converted to metres: distance from ft \(× 0\.3048\), elevation from ft/)).toBeVisible();
});

test('a real gauge record goes from the file to the whole program', async ({ page }) => {
  await open(page, '/data?kind=time-series', 'Data studio');
  await main(page).getByRole('button', { name: 'load a real record' }).click();
  await expect(main(page).getByText('4383 of 4383 rows ready')).toBeVisible();
  await expect(main(page).getByLabel('The values are')).toHaveValue('observed');
  await main(page).getByLabel('Station these readings belong to').selectOption({ index: 1 });
  await main(page).getByRole('button', { name: 'Import 4383 rows' }).click();
  await expect(page.getByText(/Choptank River, daily discharge imported: 4383 rows\./)).toBeVisible();
  await main(page).getByRole('button', { name: 'Quality', exact: true }).click();
  // Mean, median and highest as NumPy gives them.
  const row = main(page).getByRole('table', { name: 'Quality of each column' }).getByRole('row').nth(1);
  for (const v of ['4383', '100%', '2.6335', '4.5933', '246.36']) await expect(row.getByRole('cell', { name: v, exact: true }).first()).toBeVisible();
  await inspector(page).getByRole('link', { name: 'Analyse its history' }).click();
  await expect(main(page).getByText(/stated by you to be observations/)).toBeVisible();
  await expect(main(page).getByText('Simulated', { exact: true })).toHaveCount(0);
});

test('a real reach survey is loaded with its positions and drawn on the map', async ({ page }) => {
  await open(page, '/data?kind=reach-survey', 'Data studio');
  await main(page).getByRole('button', { name: 'load a real record' }).click();
  await main(page).getByRole('button', { name: 'Check and import' }).click();
  await expect(page.getByText(/White River at Muncie imported: 5158 rows, all valid\./)).toBeVisible({ timeout: 20_000 });
  await inspector(page).getByRole('link', { name: 'Study navigable depth' }).click();
  await expect(main(page).getByText(/White River at Muncie/).first()).toBeVisible();
  await open(page, '/gis', 'GIS studio');
  await page.getByRole('button', { name: 'Work out' }).click();
  await inspector(page).getByLabel('Tool').selectOption('depth');
  await inspector(page).getByLabel('Survey with positions').selectOption({ label: 'White River at Muncie' });
  await inspector(page).getByLabel('Water level, m').fill('287');
  await inspector(page).getByRole('button', { name: 'Draw the depth' }).click();
  await expect(page.getByText('Depth of White River at Muncie drawn at 287 m.')).toBeVisible({ timeout: 20_000 });
});
