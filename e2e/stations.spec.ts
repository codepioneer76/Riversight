import { download, expect, importLevels, inspector, main, open, showMyData, test } from './helpers';

test('a station is created, edited, found, archived, restored and deleted', async ({ page }) => {
  await open(page, '/stations', 'Stations and sensors');
  await page.getByRole('button', { name: 'New station' }).click();
  await page.getByRole('button', { name: 'Add station' }).click();
  await expect(page.getByText('Enter a name.')).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Test reach');
  await page.getByLabel('Code').fill('tst-01');
  await page.getByLabel('Latitude, decimal degrees').fill('25.29');
  await page.getByLabel('Longitude, decimal degrees').fill('83.01');
  await page.getByLabel('Water level', { exact: true }).check();
  await page.getByRole('button', { name: 'Add station' }).click();
  await expect(page.getByText('Test reach added. It has no readings until you link a dataset to it.')).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Assi Ghat Station');
  await page.getByRole('button', { name: 'Save station' }).click();
  await expect(page.getByText('Another station has this name.')).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Test reach two');
  await page.getByRole('button', { name: 'Save station' }).click();
  await page.reload();
  await page.getByLabel('Search stations').fill('TST-01');
  const row = main(page).getByRole('button', { name: /Test reach two/ });
  await expect(row).toBeVisible();
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  await expect(main(page).getByText('No station matches.')).toBeVisible();
  await page.getByLabel('Show', { exact: true }).selectOption('archived');
  await row.click();
  await page.getByRole('button', { name: 'Bring back' }).click();
  await page.getByLabel('Show', { exact: true }).selectOption('mine');
  await row.click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete station' }).click();
  await expect(page.getByText('Test reach two deleted.')).toBeVisible();
});

test('the map offers a new station at a chosen place', async ({ page }) => {
  await open(page, '/gis', 'GIS studio');
  await page.getByLabel('Latitude, longitude').fill('25.31, 83.05');
  await page.keyboard.press('Enter');
  await inspector(page).getByRole('link', { name: 'Add a station here' }).click();
  await expect(page.getByLabel('Latitude, decimal degrees')).toHaveValue('25.310000');
});

test('imported data has no state until the user writes a rule, and then has events', async ({ page }) => {
  await importLevels(page);
  await showMyData(page);
  await open(page, '/alerts', 'Alerts and incidents');
  await page.getByRole('button', { name: 'Write a rule' }).click();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.getByRole('button', { name: 'Save rule' }).click();
  await expect(page.getByText('Say where the limit comes from, even if it is your own judgement.')).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Test level');
  await page.getByLabel('Limit, m').fill('7');
  await page.getByLabel('Where the limit comes from').fill('Chosen for a test');
  await expect(page.getByText('Met 1 time, before any folding of repeats.')).toBeVisible();
  await page.getByRole('button', { name: 'Save rule' }).click();
  await page.getByRole('button', { name: /^Limit events 2/ }).click();
  await expect(main(page).getByText(/Water level reached warning: 7\.\d+ m, limit 7/)).toBeVisible();
  await page.getByRole('button', { name: 'Open incident from shown' }).click();
  await page.getByLabel('New entry').fill('Seen in a test');
  await page.getByRole('button', { name: 'Add entry' }).click();
  await page.getByRole('button', { name: /^Limit events/ }).click();
  await expect(page.getByText('2 already in an open incident')).toBeVisible();
  await page.getByLabel('Add shown to an incident').selectOption({ index: 1 });
  await expect(page.getByText('Every event shown was already in that incident.')).toBeVisible();
  await page.getByRole('button', { name: 'Resolve shown' }).click();
  await page.reload();
  await page.getByRole('button', { name: /^Limit events/ }).click();
  await page.getByRole('button', { name: 'Not resolved' }).click();
  await expect(page.getByText('No event matches these filters.')).toBeVisible();
});

test('a demonstration rule can be switched off but not edited', async ({ page }) => {
  await open(page, '/alerts', 'Alerts and incidents');
  await page.getByRole('button', { name: /^Rules 14/ }).click();
  await page.getByRole('button', { name: /^Water level warning/ }).click();
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
  await page.getByLabel('Water level warning on').uncheck();
  await expect(page.getByRole('button', { name: /^Rules 13/ })).toBeVisible();
  await page.getByRole('button', { name: 'Copy as my rule' }).click();
  await expect(page.getByLabel('Where the limit comes from')).toHaveValue('');
});

test('events can be exported with their rules', async ({ page }) => {
  await open(page, '/alerts', 'Alerts and incidents');
  await page.getByRole('button', { name: 'Record', exact: true }).click();
  await page.keyboard.press('Control+k');
  await page.keyboard.type('largest flood');
  await page.keyboard.press('Enter');
  const out = await download(page, page.getByRole('button', { name: 'Export', exact: true }));
  expect(out.text.split('\r\n')[0]).toBe('time,station,measure,from,to,value,limit,unit,rule,repeats,acknowledged,resolved,shelved,data');
  expect(out.text).toMatch(/simulated/);
});
