import { download, expect, file, inspector, main, nav, open, stage, stored, test } from './helpers';

const survey = (raise: number) => `chainage,distance,elevation\n${[0, 250, 600].flatMap((c) => [`${c},0,62`, `${c},40,${55 + raise}`, `${c},90,${54 + raise}`, `${c},140,62`]).join('\n')}`;
async function importTable(page: Parameters<typeof open>[0], kind: string, name: string, text: string, datum = '') {
  await open(page, `/data?kind=${kind}`, 'Data studio');
  await page.getByLabel('Data file').setInputFiles(file(`${name}.csv`, text));
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Source', { exact: true }).fill('Made up for a test');
  if (datum) await page.getByLabel('Height reference, if known').fill(datum);
  await page.getByRole('button', { name: 'Check and import' }).click();
}

test('history finds the peak, the delay and every day', async ({ page }) => {
  await open(page, '/analytics', 'Historical analytics');
  await page.getByRole('button', { name: 'Choose range on the timeline' }).click();
  await page.getByRole('button', { name: 'Whole series' }).click();
  await main(page).getByRole('button', { name: 'Go to peak' }).first().click();
  const day = (await stored(page, 'riversight.timeline.v1')).cursor / 864e5;
  expect(day).toBeGreaterThan(36); expect(day).toBeLessThan(39);
  await expect(main(page).getByText(/Best match when .* follows .* by \d+ hours/)).toBeVisible();
  const out = await download(page, main(page).getByRole('button', { name: 'CSV', exact: true }));
  expect(out.text.trim().split('\r\n')).toHaveLength(92);
});

test('a 3D survey, its depth and its change since an earlier one', async ({ page }) => {
  await importTable(page, 'reach-survey', 'Before', survey(0), 'test datum');
  await expect(page.getByText('12 rows, all valid')).toBeVisible();
  await importTable(page, 'reach-survey', 'After', survey(1), 'test datum');
  await expect(page.getByText('12 rows, all valid')).toBeVisible();
  await inspector(page).getByRole('link', { name: 'See it in 3D' }).click();
  await expect(inspector(page).getByText('After, looking downstream')).toBeVisible();
  await expect(inspector(page).getByText('Reference: test datum.')).toBeVisible();
  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Plan' }).click();
  await expect(main(page).getByRole('slider', { name: /Section position/ })).toBeVisible();
  await nav(page, 'Navigable depth');
  await page.getByLabel('Compare with another survey').selectOption({ label: 'Before' });
  await expect(main(page).getByText(/^Least depth .* m in Before, at the same water level/)).toBeVisible();
  await nav(page, 'Bathymetric lab');
  await page.getByLabel('Earlier survey').selectOption({ label: 'Before' });
  await expect(main(page).getByText(/^Over the shared length: [\d,]+ m³ risen, 0 m³ lowered/)).toBeVisible();
  await expect(main(page).getByText('At least one survey does not state')).toHaveCount(0);
});

test('3D survives the loss of the graphics memory', async ({ page }) => {
  await open(page, '/reach', '3D reach');
  const canvas = main(page).locator('canvas');
  await expect(canvas).toBeVisible();
  await expect(main(page).getByText('Building terrain')).toHaveCount(0);
  await canvas.evaluate((c: HTMLCanvasElement) => (c.getContext('webgl2')!.getExtension('WEBGL_lose_context') as WEBGL_lose_context).loseContext());
  await expect(main(page).getByText(/The browser stopped the 3D graphics/)).toBeVisible();
  await expect(main(page).getByRole('slider', { name: /Section position/ })).toBeVisible();
  await page.getByRole('button', { name: 'Start 3D again' }).click();
  await expect(canvas).toBeVisible();
});

test('a wall is sketched and found in the plan', async ({ page }) => {
  await open(page, '/river-training', 'River training works design studio');
  await stage(page, 'Layout');
  await page.getByRole('button', { name: 'Add wall' }).click();
  await expect(main(page).locator('[aria-invalid=true]')).toHaveCount(4);
  for (const [l, v] of [['Length (m)', '80'], [/Angle to downstream/, '75'], ['Crest elevation (m)', '1'], ['Crest width (m)', '4']] as const) await page.getByLabel(l).fill(v);
  await page.getByRole('button', { name: 'Add wall' }).click();
  await expect(main(page).getByText(/Wall 1 seen along/)).toBeVisible();
});

test('the professor’s method stays blocked; published hydraulic examples reproduce', async ({ page }) => {
  await open(page, '/river-training', 'River training works design studio');
  await stage(page, 'Calculate');
  await expect(main(page).getByText('Nothing has been calculated')).toBeVisible();
  await nav(page, 'Verification');
  await page.getByRole('button', { name: 'Run every example' }).click();
  // Eight examples of the hydraulics manual and two of the handbook. Neither is the assignment.
  await expect(main(page).getByText('8 of 8 reproduced')).toBeVisible();
  await expect(main(page).getByText('2 of 2 reproduced')).toBeVisible();
  await expect(main(page).getByText('Not verified: no examples supplied')).toHaveCount(1);
});

test('a case takes a value from a dataset, with its source', async ({ page }) => {
  await open(page, '/data?kind=time-series', 'Data studio');
  await page.getByLabel('Data file').setInputFiles(file('g.csv', 'time,level_cm,flow_m3s\n2026-07-01T06:00,520,90\n2026-07-01T07:00,640,140\n'));
  await page.getByLabel('Name', { exact: true }).fill('Gauge'); await page.getByLabel('Source', { exact: true }).fill('Made up');
  await page.getByRole('button', { name: /^Import 2 rows/ }).click();
  await expect(page.getByText('Gauge imported: 2 rows.')).toBeVisible();
  await open(page, '/river-training', 'River training works design studio');
  await stage(page, 'Site data');
  await page.getByRole('button', { name: 'New case' }).click();
  await page.getByLabel(/^Gauge/).check();
  await page.getByLabel('Column', { exact: true }).selectOption({ label: 'level_cm' });
  await page.getByRole('button', { name: 'Add as site data' }).click();
  await expect(main(page).getByRole('row').filter({ hasText: 'Highest of level_cm' })).toContainText('6.4');
  await open(page, '/hydraulics', 'Hydraulics');
  await page.getByRole('button', { name: 'Rating curve from a section' }).click();
  await page.getByLabel(/Manning roughness/).fill('0.03'); await page.getByLabel(/Energy slope/).fill('0.0001');
  await page.getByLabel('Dataset').selectOption({ index: 1 });
  await page.getByLabel(/Elevation of the gauge zero/).fill('-6');
  await expect(main(page).getByText(/^2 readings compared/)).toBeVisible();
});

test('sediment load uses the units a dataset states', async ({ page }) => {
  await open(page, '/data?kind=time-series', 'Data studio');
  await page.getByLabel('Data file').setInputFiles(file('s.csv', 'time,ssc_g_L,discharge_m3s\n2026-07-01T06:00,1,1000\n2026-07-01T07:00,1,1000\n2026-07-01T08:00,,1000\n2026-07-01T09:00,1,1000\n'));
  await page.getByLabel('Name', { exact: true }).fill('Samples'); await page.getByLabel('Source', { exact: true }).fill('Made up');
  await page.getByRole('button', { name: /^Import 4 rows/ }).click();
  await open(page, '/sediment', 'Sediment');
  await page.getByLabel('Source').selectOption({ label: 'Samples' });
  // 1 g/L × 1000 m³/s is 1000 kg/s, so 3 hours carry 10,800 t.
  await expect(inspector(page).getByText('10800.0')).toBeVisible();
});

test('pressure of an imported series has no limits until the user sets them', async ({ page }) => {
  await open(page, '/pressure', 'Pressure analysis');
  await expect(main(page).getByRole('region', { name: 'Pulses' }).getByRole('row')).toHaveCount(3);
  await open(page, '/data?kind=time-series', 'Data studio');
  await page.getByLabel('Data file').setInputFiles(file('p.csv', 'time,head_m\n2026-07-01T06:00,1\n2026-07-01T06:01,9\n2026-07-01T06:02,1\n'));
  await page.getByLabel('Name', { exact: true }).fill('Pipe'); await page.getByLabel('Source', { exact: true }).fill('Made up');
  await page.getByRole('button', { name: /^Import 3 rows/ }).click();
  await open(page, '/pressure', 'Pressure analysis');
  await page.getByLabel('Series').selectOption({ label: 'head_m' });
  await expect(main(page).getByText('No limit is set.')).toBeVisible();
  await page.getByLabel(/^Baseline/).fill('2');
  await expect(main(page).getByRole('region', { name: 'Pulses' }).getByRole('row')).toHaveCount(2);
});

test('a scenario is copied, changed, archived, exported and used', async ({ page }) => {
  await open(page, '/scenarios', 'Scenarios');
  await main(page).getByRole('button', { name: /^Larger floods/ }).click();
  await main(page).getByRole('button', { name: 'Copy' }).click();
  await main(page).getByLabel('Name', { exact: true }).fill('Very large flood');
  await main(page).getByLabel('Flood size, exact value').fill('1.8');
  await expect(main(page).getByRole('region', { name: 'Effect of each setting' }).getByRole('row').nth(1)).toContainText('Flood size');
  const out = await download(page, main(page).getByRole('button', { name: 'Export', exact: true }).first());
  await main(page).getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByText('Show 1 archived')).toBeVisible();
  await page.getByLabel('Scenario file').setInputFiles(file('s.json', out.text));
  await expect(page.getByText('3 added.')).toBeVisible();
  await main(page).getByRole('button', { name: /^Very large flood/ }).first().click();
  await main(page).getByRole('button', { name: 'Use everywhere' }).click();
  await expect(page.locator('footer').getByText('Scenario applied')).toBeVisible();
});

test('a report keeps typed text as text and states where the readings come from', async ({ page }) => {
  await open(page, '/reports', 'Reports');
  await page.getByLabel('Prepared by').fill('A <b>bold</b> author');
  await expect(page.frameLocator('iframe').getByText('A <b>bold</b> author')).toBeVisible();
  const html = await download(page, page.getByRole('button', { name: 'Download HTML' }));
  expect(html.text).toContain('simulated by RIVERSIGHT'); expect(html.text).toContain('Not verified: no examples supplied');
});

test('part of the record becomes a dataset that can be filtered but never linked', async ({ page }) => {
  await open(page, '/data', 'Data studio');
  await page.getByRole('button', { name: 'Extract from the record' }).click();
  await page.getByRole('button', { name: /^Save \d+ rows as a dataset/ }).click();
  await expect(page.getByText(/rows of simulated data/)).toBeVisible();
  await page.getByLabel('Filter value').fill('5.3');
  await page.getByRole('button', { name: 'Add filter' }).click();
  await expect(main(page).getByText(/^\d+ of \d+ rows$/)).toBeVisible();
  await main(page).getByRole('button', { name: 'Details' }).click();
  await expect(page.getByLabel('These are the readings of')).toBeDisabled();
  await expect(page.getByText(/Its times are day numbers of the synthetic record/)).toBeVisible();
});

test('a chart is saved as a picture that says what it is', async ({ page }) => {
  await open(page, '/analytics', 'Historical analytics');
  await page.getByRole('button', { name: 'Save a chart as a picture' }).click();
  const dialog = page.getByRole('dialog', { name: 'Save a chart as a picture' });
  const svg = await download(page, dialog.getByRole('button', { name: 'SVG of Exceedance curve' }));
  expect(svg.name).toBe('Exceedance curve.svg');
  for (const t of ['Exceedance curve', 'Simulated data. It describes no real river.', 'Source: 90-day synthetic record.', 'a student research project']) expect(svg.text).toContain(t);
  // It must stand alone: no variable of the page's style sheet, no class and no link to anything.
  expect(svg.text).not.toMatch(/var\(--|class=|href=/);
  const png = await download(page, dialog.getByRole('button', { name: 'PNG of Exceedance curve' }));
  expect(png.text.slice(1, 4)).toBe('PNG');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('a question is decided by the user’s own criteria, and recorded', async ({ page }) => {
  await open(page, '/scenarios?view=decisions', 'Decisions');
  await page.getByRole('button', { name: 'New question' }).click();
  await main(page).getByLabel('What must be decided').fill('Must the bank be repaired?');
  await main(page).getByLabel('If not met, in your words').fill('Repair it before the monsoon');
  await main(page).getByRole('button', { name: 'Add criterion' }).click();
  const one = main(page).getByRole('listitem', { name: 'Criterion 1' });
  await expect(one.getByText('Cannot be judged')).toBeVisible();
  await one.getByLabel('What it is').fill('Height of the bank'); await one.getByLabel('Its value').fill('2.4'); await one.getByLabel('Unit').fill('m'); await one.getByLabel('Source of the value').fill('Field note of 3 July');
  await one.getByLabel('Limit, m').fill('3');
  await expect(one.getByText('Nothing says where the limit comes from.')).toBeVisible();
  await one.getByLabel('Where this limit comes from').fill('Specification, clause 4');
  await expect(one.getByText('Not met')).toBeVisible();
  await expect(main(page).getByText('Repair it before the monsoon.')).toBeVisible();
  // One simulated reading is enough for a caution over the whole outcome.
  await main(page).getByRole('button', { name: 'Add criterion' }).click();
  await main(page).getByRole('listitem', { name: 'Criterion 2' }).getByLabel('Value', { exact: true }).selectOption('depth');
  await expect(main(page).getByText('1 of 2 values is simulated, so this says nothing about a real river.')).toBeVisible();
  await main(page).getByLabel('Your name').fill('S. T.'); await main(page).getByLabel('Decided', { exact: true }).fill('Repair in May');
  await main(page).getByRole('button', { name: 'Record' }).click();
  await expect(main(page).getByRole('list', { name: 'Recorded decisions' }).getByText('Repair in May')).toBeVisible();
  const sheet = await download(page, main(page).getByRole('button', { name: 'Sheet' }));
  for (const t of ['# Must the bank be repaired?', '**Not met**', 'Preliminary, not reviewed.', 'Height of the bank: 2.4 m, must be at least 3. Not met.', 'Repair in May']) expect(sheet.text).toContain(t);
  await page.reload();
  await expect(main(page).getByLabel('What must be decided')).toHaveValue('Must the bank be repaired?');
});

test('risks take their class from a scale that the user enters', async ({ page }) => {
  await open(page, '/scenarios?view=risks', 'Risks');
  await main(page).getByRole('button', { name: 'Enter a scale' }).click();
  await main(page).getByLabel('Where this scale comes from').fill('A test');
  for (const [group, add, names] of [['Likelihood', 0, ['Rare', 'Likely']], ['Consequence', 1, ['Small', 'Large']]] as const) for (const [i, n] of names.entries()) { await main(page).getByRole('button', { name: 'Add level' }).nth(add).click(); await main(page).getByLabel(`${group} level ${i + 1}`, { exact: true }).fill(n); }
  for (const [i, n] of ['Accept', 'Act'].entries()) { await main(page).getByRole('button', { name: 'Add class' }).click(); await main(page).getByLabel(`Class ${i + 1}`, { exact: true }).fill(n); }
  await main(page).getByLabel('Class for Likely and Large').selectOption({ label: 'Act' });
  await main(page).getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'New risk' }).click();
  const risk = main(page).getByRole('listitem', { name: 'Risk 1' });
  await risk.getByLabel('What could go wrong').fill('The toe is washed out');
  await risk.getByLabel('Likelihood').selectOption({ label: 'Likely' }); await risk.getByLabel('Consequence').selectOption({ label: 'Large' });
  await expect(risk.getByText('Say why these levels were chosen.')).toBeVisible();
  await risk.getByLabel('Why these levels').fill('Seen twice in ten years');
  await expect(risk.getByText('Act', { exact: true })).toBeVisible();
  await risk.getByLabel('Consequence').selectOption({ label: 'Small' });
  await expect(risk.getByText('The scale leaves this combination open.')).toBeVisible();
});
