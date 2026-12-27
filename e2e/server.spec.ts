import type { APIRequestContext } from '@playwright/test';
import { TEST_TOKEN } from '../playwright.config';
import { expect, inspector, main, open, test } from './helpers';

const AUTH = { Authorization: `Bearer ${TEST_TOKEN}` };
const clean = async (r: APIRequestContext) => {
  const { series } = await (await r.get('/api/v1/series', { headers: AUTH })).json(), { snapshots } = await (await r.get('/api/v1/snapshots', { headers: AUTH })).json();
  for (const s of series) await r.delete(`/api/v1/series/${s.id}`, { headers: AUTH });
  for (const s of snapshots) await r.delete(`/api/v1/snapshots/${s.id}`, { headers: AUTH });
};
const send = (r: APIRequestContext, minutesAgo: number[], value: (m: number) => number, more: object = {}) =>
  r.post('/api/v1/observations', { headers: AUTH, data: { station: 'ASI-GHT', source: 'Test logger', nature: 'observed', ...more, readings: minutesAgo.map((m) => ({ metric: 'waterLevel', unit: 'm', value: value(m), time: new Date(Math.floor(Date.now() / 60_000 - m) * 60_000).toISOString() })) } });
test.beforeEach(({ request }) => clean(request));
test.afterAll(({ request }) => clean(request));

test('readings sent to the server appear in every workspace, and new ones follow by themselves', async ({ page, request }) => {
  test.setTimeout(90_000);
  expect((await send(request, Array.from({ length: 90 }, (_, i) => 90 - i), () => 5.2)).status()).toBe(201);
  await open(page, '/data?view=server', 'Data studio');
  await page.getByLabel('Storage token').fill('wrong');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(main(page).getByText('This needs the storage token of this server.')).toBeVisible();
  await page.getByLabel('Storage token').fill(TEST_TOKEN);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(main(page).getByRole('row').filter({ hasText: 'ASI-GHT' })).toContainText('Assi Ghat Station');
  await page.getByLabel(/Show them in “Your data”/).check();
  await main(page).getByRole('button', { name: 'Open in Telemetry' }).click();
  await page.waitForURL('**/telemetry');
  await expect(inspector(page).getByText('5.20')).toBeVisible();
  await expect(page.locator('footer').getByText(/Newest reading (just now|1m ago|\d+s ago)/)).toBeVisible();
  // The clock stands at the newest reading, so it moves on when another one arrives.
  await send(request, [0], () => 6.41);
  await expect(inspector(page).getByText('6.41')).toBeVisible({ timeout: 25_000 });
  await page.reload();
  await expect(inspector(page).getByText('6.41')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Your data' })).toHaveAttribute('aria-pressed', 'true');
});

test('a station code that nobody knows is pointed out, and readings can become a dataset', async ({ page, request }) => {
  await send(request, [3, 2, 1], (m) => m, { station: 'NEW-9', nature: 'simulated' });
  await page.request.post('/api/v1/session', { data: { token: TEST_TOKEN } });
  await open(page, '/data?view=server', 'Data studio');
  const row = main(page).getByRole('row').filter({ hasText: 'NEW-9' });
  await expect(row).toContainText('No station has this code');
  await expect(row).toContainText('Simulated');
  await row.getByRole('button', { name: /^Copy/ }).click();
  await expect(page.getByText('3 readings copied into a dataset.')).toBeVisible();
  await expect(inspector(page).getByText('Simulated')).toBeVisible();
});

test('a copy on the server brings back a browser that was emptied', async ({ page }) => {
  await open(page, '/research', 'Research library');
  await page.getByRole('button', { name: 'New note' }).click();
  await page.getByLabel('Title').fill('Kept on the server');
  await open(page, '/settings', 'Settings');
  await page.getByLabel('Storage token').fill(TEST_TOKEN);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await page.getByLabel('Name of the copy, optional').fill('Before the visit');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  await expect(page.getByText('Everything in this browser is now also on the server.')).toBeVisible();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await Promise.all([page.waitForEvent('load'), page.getByRole('alert').getByRole('button', { name: 'Delete everything' }).click()]);
  await open(page, '/settings', 'Settings');
  await page.getByRole('listitem').filter({ hasText: 'Before the visit' }).getByRole('button', { name: 'Restore' }).click();
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Replace my data' }).click()]);
  await open(page, '/research', 'Research library');
  await expect(main(page).getByText('Kept on the server').first()).toBeVisible();
});

test('the server judges readings by the user’s rule while no page is open, notices silence and logs every write', async ({ page, request }) => {
  await request.put('/api/v1/rules', { headers: AUTH, data: { rules: [], watches: [] } });
  await open(page, '/alerts', 'Alerts and incidents');
  await main(page).getByRole('button', { name: /^Rules/ }).click();
  await main(page).getByRole('button', { name: 'New', exact: true }).click();
  await main(page).getByLabel('Name', { exact: true }).fill('High water, test');
  await main(page).getByLabel(/^Limit, /).fill('6');
  await main(page).getByLabel('Readings in a row before it counts, exact value').fill('1');
  await main(page).getByLabel('Where the limit comes from').fill('Made up for a test');
  await main(page).getByRole('button', { name: /^Save/ }).click();
  await main(page).getByRole('button', { name: 'On the server', exact: true }).click();
  await page.getByLabel('Storage token').fill(TEST_TOKEN);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await main(page).getByRole('button', { name: 'Send my rules to the server' }).click();
  await expect(main(page).getByText('The server uses these rules from the next reading on. It does not go back over the past.')).toBeVisible();
  await expect(main(page).getByText(/They are the same as in this browser\./)).toBeVisible();
  await expect(main(page).getByText(/Events are listed here only\. Nobody is told\./)).toBeVisible();
  await main(page).getByRole('button', { name: 'Add station' }).click();
  await main(page).getByLabel('Station code 1').fill('ASI-GHT');
  await main(page).getByLabel(/^Minutes between readings/).fill('1');
  await main(page).getByRole('button', { name: 'Save on the server' }).click();
  await expect(main(page).getByText('Saved on the server.')).toBeVisible();
  // Nobody looks while these arrive.
  await page.goto('about:blank');
  await send(request, [3, 2], (m) => (m === 3 ? 5.5 : 6.4));
  await request.post('/api/v1/observations', { headers: { Authorization: 'Bearer wrong-token-wrong-token-wrong' }, data: {} });
  await open(page, '/alerts', 'Alerts and incidents');
  await main(page).getByRole('button', { name: 'On the server', exact: true }).click();
  const events = main(page).getByRole('table', { name: 'Events noticed by the server' });
  await expect(events.getByRole('row').filter({ hasText: 'High water, test' }).first()).toContainText('6.4');
  // The newest reading is two minutes old, and one was expected every minute.
  await expect(events.getByRole('row').filter({ hasText: 'Silent' }).first()).toBeVisible();
  await expect(main(page).getByText(/^Silent since/)).toBeVisible();
  const log = main(page).getByRole('table', { name: 'Log of writes' });
  await expect(log.getByRole('row').filter({ hasText: 'ASI-GHT' }).first()).toBeVisible();
  await expect(log.getByText(/refused/i).first()).toBeVisible();
  // Leaves nothing behind for the other tests.
  await request.put('/api/v1/rules', { headers: AUTH, data: { rules: [], watches: [] } });
});
