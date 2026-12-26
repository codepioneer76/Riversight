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
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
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
