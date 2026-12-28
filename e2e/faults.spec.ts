import { expect, main, open, ROUTES, stored, test } from './helpers';

test('damaged saved data never breaks a page', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const keys = await page.evaluate(() => Object.keys(localStorage));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('spoiled')) return;
    sessionStorage.setItem('spoiled', '1');
    for (const k of ['workspace.v2', 'timeline.v1', 'stations.v1', 'rules.v1', 'incidents.v1', 'methods.v1', 'boards.v1', 'alert-log.v1', 'forecast.v1', 'analysis.v1', 'report.v1', 'map.v1', 'reach.v1', 'notes.v1', 'river-training.scenarios.v1', 'server.v1'])
      localStorage.setItem(`riversight.${k}`, ['{"list":[{"id":7}],"own":"x","tabs":3,"mode":"data"', '[null,{"id":[]},5]', '"text"', '{"tiles":{"a":1},"shelves":[1],"layouts":[{}],"mode":"nowhere"}'][k.length % 4]);
  });
  expect(keys.length).toBeGreaterThanOrEqual(0);
  for (const route of ROUTES) { await page.goto(route); await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible(); await expect(page.getByText('This workspace stopped working')).toBeHidden(); }
});

test('a browser without a database still works, and says what will be lost', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { value: { open() { throw new Error('No database here'); } } }); });
  await open(page, '/data?kind=cross-section', 'Data studio');
  await page.getByRole('textbox', { name: /Drop a file here/ }).fill('distance,elevation\n0,3\n20,-1\n60,2');
  await page.getByLabel('Name', { exact: true }).fill('Section'); await page.getByLabel('Source', { exact: true }).fill('Made up');
  await page.getByRole('button', { name: 'Check and import' }).click();
  await expect(page.getByText('This browser has no room to save the dataset. It will be lost when you close the page.')).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Charts', exact: true })).toBeVisible();
});

test('a full browser store is noticed where work would be lost', async ({ page }) => {
  await open(page, '/river-training', /design studio/i);
  await page.getByRole('navigation', { name: 'Stages' }).getByRole('button', { name: /^Site data/ }).click();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); }; });
  await main(page).getByRole('button', { name: 'New case' }).first().click();
  await expect(main(page).getByText(/could not save your changes/)).toBeVisible();
});

test('an address that does not exist leads back', async ({ page }) => {
  const r = await page.goto('/nowhere');
  expect(r!.status()).toBe(404);
  await page.getByRole('link', { name: 'Go to the dashboard' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Command Center/ })).toBeVisible();
});

test('losing the server is said, and the rest goes on', async ({ page }) => {
  await open(page, '/diagnostics', 'Diagnostics');
  await page.route('**/api/v1/**', (r) => r.abort());
  await page.route('**/api/stations*', (r) => r.fulfill({ status: 500, body: 'broken' }));
  await main(page).getByRole('button', { name: /Run|Check again/i }).first().click();
  await expect(main(page).getByText(/Fail|No answer|not answer|could not/i).first()).toBeVisible();
  await open(page, '/', /Command Center/);
  expect(await stored(page, 'riversight.workspace.v2')).not.toBeNull();
});

test('a fault of the program is noted in Diagnostics, and goes nowhere else', async ({ page, errors }) => {
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET') sent.push(r.url()); });
  await open(page, '/telemetry', 'Telemetry');
  for (let i = 0; i < 2; i++) await page.evaluate(() => { setTimeout(() => { throw new Error('Made for a test'); }, 0); });
  await open(page, '/diagnostics', 'Integration and diagnostics');
  await expect(main(page).getByRole('row', { name: /\/telemetry Error: Made for a test 2/ })).toBeVisible();
  await main(page).getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(main(page).getByText('None noticed since the list was last cleared.')).toBeVisible();
  expect(sent).toEqual([]);
  // The two faults were wanted here. Any other still fails the test.
  expect(errors.splice(0).filter((e) => !e.includes('Made for a test'))).toEqual([]);
});
