import { download, expect, file, inspector, main, open, stage, test } from './helpers';

test('a method with a table, a condition and saved runs', async ({ page }) => {
  await open(page, '/river-training', 'River training works design studio');
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'Add table' }).click();
  await page.getByLabel('Name in equations').fill('K');
  await page.getByLabel('What the table gives').fill('Made-up factor');
  await page.getByLabel('Number and page').fill('Practice table');
  await page.getByLabel('Across: name').fill('a/b');
  await page.getByLabel('Gives: name').fill('K');
  await page.getByLabel(/^Points, one on each line/).fill('0, 1\n1, 3');
  await page.getByRole('button', { name: 'Add equation' }).click();
  const last = main(page).locator('ol > li').last();
  await last.getByLabel('Symbol').fill('e');
  await last.getByLabel('Result', { exact: true }).fill('Scaled side');
  await last.getByLabel('Page and equation number').fill('Practice 4');
  await last.getByLabel('As printed').fill('e = K a');
  await last.getByLabel('Formula for e').fill('K(a/b)*a');
  await page.getByRole('button', { name: 'Add condition' }).click();
  await page.getByLabel('What it requires').fill('Slender enough');
  await page.getByLabel('Comparison', { exact: true }).fill('a/b <= 0.5');
  await page.getByLabel('Page or clause').fill('Practice');
  await page.getByRole('button', { name: /^Keep version/ }).click();
  await expect(page.getByText('Version 0.1.0 is kept.')).toBeVisible();

  await page.getByRole('button', { name: 'Calculate' }).click();
  await page.getByRole('button', { name: /New case|Create/ }).first().click();
  for (const [a, b] of [['1', '4'], ['3', '4']]) {
    await page.getByLabel('Side a', { exact: true }).fill(a);
    await page.getByLabel('Side b', { exact: true }).fill(b);
    await page.getByRole('button', { name: 'Save this run' }).click();
    await expect(page.getByText(/run \d saved\./)).toBeVisible();
  }
  await expect(main(page).getByText('Slender enough: a/b <= 0.5 is not met (Practice).')).toBeVisible();
  await expect(main(page).getByText('K(0.75) = 2.5')).toBeVisible();

  await page.getByRole('button', { name: 'Saved runs', exact: true }).click();
  const runs = page.getByRole('region', { name: 'Saved runs' });
  for (const box of await runs.getByRole('checkbox').all()) await box.check();
  await expect(page.getByRole('region', { name: 'Runs side by side' }).getByRole('row').filter({ hasText: 'Scaled side' })).toContainText('7.5');
  await runs.getByRole('button').first().click();
  await expect(page.getByText(/identical, digit for digit/)).toBeVisible();

  await page.getByRole('button', { name: 'Verify', exact: true }).click();
  const out = await download(page, page.getByRole('button', { name: 'JSON', exact: true }));
  expect(JSON.parse(out.text)).toMatchObject({ summary: { passed: 1, failed: 0, verified: true }, method: { status: 'under-review' } });
});

test('points are read from a picture of a chart', async ({ page }) => {
  await open(page, '/river-training', 'River training works design studio');
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'Add chart' }).click();
  await page.getByRole('button', { name: 'Read points from a picture' }).click();
  // A plain square picture, 100 by 100.
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 100; const g = c.getContext('2d')!; g.fillStyle = 'white'; g.fillRect(0, 0, 100, 100); return c.toDataURL('image/png').split(',')[1]; });
  await page.getByLabel('Picture of the chart').first().setInputFiles({ name: 'chart.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  const svg = page.getByRole('region', { name: 'Picture of the chart' }).locator('svg');
  await svg.scrollIntoViewIfNeeded();
  const at = async (x: number, y: number) => { const b = (await svg.boundingBox())!; await svg.click({ position: { x: (b.width * x) / 100, y: (b.height * y) / 100 } }); };
  await page.getByLabel('Size').fill('0.5');
  await at(10, 90); await at(90, 90); await at(10, 90); await at(10, 10);
  for (const [k, v] of [['First mark on the across axis', '0'], ['Second mark on the across axis', '8'], ['First mark on the upright axis', '0'], ['Second mark on the upright axis', '4']]) await page.getByLabel(`Value at: ${k}`).fill(v);
  await at(50, 50); await at(70, 30);
  await page.getByRole('button', { name: 'Add 2 points' }).click();
  const text = await page.getByLabel(/^Points, one on each line/).inputValue(), points = text.trim().split('\n').map((l) => l.split(',').map(Number));
  expect(points[0][0]).toBeCloseTo(4, 0); expect(points[0][1]).toBeCloseTo(2, 0);
  expect(points[1][0]).toBeCloseTo(6, 0); expect(points[1][1]).toBeCloseTo(3, 0);
  await expect(page.getByLabel('How far a reading may be off')).toHaveValue(/one pixel is/);
});

test('two readings are compared, settled and turned into one agreed method', async ({ page }) => {
  await open(page, '/river-training', 'River training works design studio');
  await stage(page, 'Two readings');
  const kit = await download(page, page.getByRole('button', { name: 'Reader kit' }));
  expect(kit.text).toContain('Never fill a gap from memory');
  const first = JSON.parse(/```json\n([\s\S]+?)\n```/.exec(kit.text)![1]), second = structuredClone(first);
  second.method.steps[1].expression = 'sqrt(a^2 - b^2)';
  second.method.steps[0].expression = 'b*a';
  second.method.parameters[0].id = 'side';
  for (const s of second.method.steps) s.expression = s.expression.replace(/\ba\b/g, 'side');
  second.method.steps[2].solve.high = 'side + b'; second.method.cases[0].inputs = { side: { value: '3', unit: 'm' }, b: { value: '4', unit: 'm' } };
  await page.getByLabel('Name of the method').fill('Rectangle');
  await page.getByLabel('First reading, file').setInputFiles(file('claude.json', JSON.stringify(first)));
  await page.getByLabel('Second reading, file').setInputFiles(file('chatgpt.json', JSON.stringify(second)));
  await expect(page.getByLabel('Second reading', { exact: true })).toHaveValue('file');
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  await expect(main(page).getByRole('button', { name: 'Make the agreed method' })).toBeDisabled();
  // The second reader used another symbol for the first side.
  await page.getByLabel(/It is the same as/).first().selectOption({ index: 1 });
  await expect(main(page).getByText('1 item needs a decision first.')).toBeVisible();
  await expect(main(page).getByText(/the first gives .* and the second/)).toBeVisible();
  await page.getByLabel('As read by Claude').check();
  await page.getByRole('button', { name: 'Save decision' }).click();
  await expect(main(page).getByText(/Say what you looked at/)).toBeVisible();
  await page.getByLabel('Decided by looking at').fill('Practice 2 read again'); await page.getByLabel('Decided by', { exact: true }).fill('Shyam');
  await page.getByRole('button', { name: 'Save decision' }).click();
  const report = await download(page, main(page).getByRole('button', { name: 'Markdown' }));
  expect(report.text).toContain('Practice 2 read again');
  await page.getByRole('button', { name: 'Make the agreed method' }).click();
  await expect(page.getByLabel('Name of this method')).toHaveValue('Rectangle, agreed');
  await expect(inspector(page).getByText('None. The method can run.')).toBeVisible();
  await stage(page, 'Verify');
  const full = await download(page, main(page).getByRole('button', { name: 'Report as Markdown' }));
  expect(full.text).toContain('1 of 1 solved examples reproduced');
});

test('a published method reproduces its example, is never called the assignment, and shows how sure a result is', async ({ page }) => {
  await open(page, '/river-training', 'River training works design studio');
  await page.getByLabel('Load a published method').selectOption({ label: 'CWC 2012: boulder spur with launching apron' });
  await expect(main(page).getByText(/It is not known to be the professor’s methodology, and it does not count as the assignment/)).toBeVisible();
  await stage(page, 'Verify');
  await expect(main(page).getByText('1 passed, 0 failed, 0 not run')).toBeVisible();
  const table = main(page).getByRole('table').first();
  await expect(table.getByRole('row')).toHaveCount(17);
  await expect(table.getByText('Pass', { exact: true })).toHaveCount(16);
  const report = await download(page, main(page).getByRole('button', { name: 'Report as Markdown' }));
  expect(report.text).toContain('Handbook for Flood Protection, Anti Erosion & River Training Works');
  expect(report.text).toContain('How much the examples prove');
  await main(page).getByRole('button', { name: 'Check the examples' }).click();
  await expect(main(page).getByText('No gap found')).toBeVisible();
  await expect(main(page).getByText('91 of 91')).toBeVisible();
  // The same inputs, now in a case of the user's own.
  await stage(page, 'Site data');
  await main(page).getByRole('button', { name: 'New case' }).click();
  await stage(page, 'Calculate');
  await main(page).getByLabel('Fill in from a solved example').selectOption({ label: 'Design of boulder spur: an illustration' });
  await expect(main(page).getByText(/has not been approved\. The results are arithmetic on those equations, not a design\./)).toBeVisible();
  await expect(inspector(page).getByText('22.323')).toBeVisible();
  const sure = main(page).locator('section').filter({ has: page.getByRole('heading', { name: 'How sure are the results?' }) });
  await expect(sure.getByText('RIVERSIGHT suggests no value.', { exact: false })).toBeVisible();
  await sure.getByLabel(/^V may be off by/).fill('0.3');
  // The weight goes with the sixth power of the speed, so a doubt of 10% becomes one of about 60%.
  const weight = sure.getByRole('table', { name: 'Range of each result' }).getByRole('row').filter({ hasText: ', W' });
  await expect(weight).toContainText(/± 1\d(\.\d)? kg \((5|6|7)\d(\.\d)?%\)/);
  // An input outside what the method allows stops the calculation with a reason.
  await main(page).getByLabel('Fill in from a solved example').selectOption({ index: 1 });
  await main(page).getByRole('button', { name: 'Clear' }).click();
  await expect(main(page).getByText('Fill in every input.', { exact: false })).toBeVisible();
});

test('the pages of the reference are shown beside the form, on this computer only', async ({ page }) => {
  await open(page, '/river-training', 'River training works design studio');
  await page.getByLabel('Load a published method').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Reference pages' }).click();
  const pane = page.getByRole('region', { name: 'Reference pages' });
  await expect(pane.getByText(/never sent anywhere, and it is not part of the backup file/)).toBeVisible();
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 40; c.height = 60; c.getContext('2d')!.fillRect(0, 0, 40, 60); return c.toDataURL('image/png').split(',')[1]; });
  await pane.getByLabel('Reference document').setInputFiles([57, 58].map((n) => ({ name: `page-${n}.png`, mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })));
  await pane.getByLabel('Pages before page 1').fill('-56');
  await pane.getByRole('button', { name: '58', exact: true }).click();
  const picture = pane.getByRole('img', { name: /^Page 58 of/ });
  await expect(picture).toBeVisible();
  await expect.poll(() => picture.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBe(40);
  await expect(pane.getByRole('button', { name: 'Next page' })).toBeDisabled();
  await page.reload();
  await page.getByRole('button', { name: 'Reference pages' }).click();
  await expect(pane.getByRole('img')).toBeVisible();
  await pane.getByRole('button', { name: /^Remove 2 pictures/ }).click();
  await expect(pane.getByText('Choose the PDF of the reference', { exact: false })).toBeVisible();
});

test('a list of results is calculated for each place, drawn and written out', async ({ page }) => {
  await open(page, '/river-training', 'River training works design studio');
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'Add list' }).click();
  const list = main(page).locator('section').filter({ has: page.getByRole('heading', { name: 'Lists of results' }) });
  for (const [k, v] of [['Symbol', 'S'], ['What it gives', 'Area up to x'], ['Page and equation number', 'Practice 5'], ['As printed', 'S = x b'], ['Runs', 'x'], ['Name of what runs', 'Distance along a'], ['From', '0'], ['To', 'a'], ['In steps of', '1']]) await list.getByLabel(k, { exact: true }).fill(v);
  await list.getByLabel('Formula, with x').fill('x*b');
  await list.getByLabel(/^Unit of list/).selectOption({ label: 'm²' });
  await stage(page, 'Site data'); await main(page).getByRole('button', { name: 'New case' }).click(); await stage(page, 'Calculate');
  await main(page).getByLabel('Fill in from a solved example').selectOption({ index: 1 });
  const values = main(page).getByRole('table', { name: 'Area up to x' });
  await expect(values.getByRole('row')).toHaveCount(5);
  await expect(values.getByRole('row').last()).toContainText(/^312$/);
  await expect(main(page).locator('.recharts-line-curve').first()).toBeVisible();
});

test('an example that proves little is shown for what it is, and the course of an iteration can be followed', async ({ page }) => {
  await open(page, '/river-training', 'River training works design studio');
  await page.getByRole('button', { name: 'Practice' }).click();
  // The area may now be off by half, and so may the side that follows from it, so a mistake in the first equation would pass.
  for (const [id, by] of [['A', '6'], ['s', '1.7']]) await page.getByLabel(`Tolerance for ${id}`, { exact: true }).fill(by);
  await stage(page, 'Verify');
  await main(page).getByRole('button', { name: 'Check the examples' }).click();
  await expect(main(page).getByText('Gaps found')).toBeVisible();
  await expect(main(page).getByRole('heading', { name: /^Mistakes that no example would have caught/ })).toBeVisible();
  await expect(main(page).getByRole('heading', { name: /^Tolerances wider than the last printed digit/ })).toBeVisible();
  await stage(page, 'Site data');
  await main(page).getByRole('button', { name: 'New case' }).first().click();
  await stage(page, 'Calculate');
  await main(page).getByLabel('Fill in from a solved example').selectOption({ index: 1 });
  await main(page).getByLabel('Unit of Side a').selectOption('cm');
  await main(page).getByLabel('Side a', { exact: true }).fill('300');
  await expect(main(page).getByRole('table', { name: 'Inputs that were converted' }).getByRole('row').nth(1)).toContainText('300 cm');
  await main(page).getByText(/^Bisection, \d+ iterations/).click();
  await expect(main(page).getByRole('list', { name: 'Values tried for s' }).getByRole('listitem').first()).toHaveText('3.5 m, left over 0.25');
  await stage(page, 'Report');
  await expect(main(page).getByLabel('Report preview')).toContainText('| Repeat mark |');
});
