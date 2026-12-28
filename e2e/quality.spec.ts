import AxeBuilder from '@axe-core/playwright';
import { TEST_TOKEN } from '../playwright.config';
import { expect, importLevels, mapService, ROUTES, test } from './helpers';

const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/** Rules of WCAG 2.2 levels A and AA that a program can judge. Most of WCAG still needs a person. */
for (const theme of ['dark', 'light']) test(`no accessibility fault that a program can find, ${theme} theme`, async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript((t) => localStorage.setItem('riversight.theme', t), theme);
  const faults: string[] = [];
  for (const route of ROUTES) {
    await page.goto(route);
    await page.waitForTimeout(route === '/reach' ? 2500 : 900);
    const { violations } = await new AxeBuilder({ page }).withTags(RULES).exclude('iframe').analyze();
    for (const v of violations) faults.push(`${route} ${v.id} (${v.nodes.length}): ${v.nodes[0].target.join(' ')} ${v.nodes[0].failureSummary?.split('\n')[1] ?? ''}`);
  }
  expect(faults).toEqual([]);
});

/** Views inside a workspace that the list of pages does not reach. */
const VIEWS: Array<[path: string, open: string[]]> = [
  ['/predictions', ['Trained models']], ['/alerts', ['Rules']], ['/alerts', ['Handling log']], ['/alerts', ['Incidents']],
  ['/data?kind=time-series', []], ['/data?view=server', []], ['/river-training', ['Two readings']], ['/river-training', ['Method']], ['/river-training', ['Verify']],
];
for (const theme of ['dark', 'light']) test(`inner views have no such fault and fit a phone and a small laptop, ${theme} theme`, async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript((t) => localStorage.setItem('riversight.theme', t), theme);
  await importLevels(page);
  const faults: string[] = [], look = async (name: string) => {
    await page.waitForTimeout(400);
    const { violations } = await new AxeBuilder({ page }).withTags(RULES).exclude('iframe').analyze();
    for (const v of violations) faults.push(`${name} ${v.id} (${v.nodes.length}): ${v.nodes[0].target.join(' ')} ${v.nodes[0].failureSummary?.split('\n')[1] ?? ''}`);
    for (const width of [360, 1024]) {
      await page.setViewportSize({ width, height: 800 }); await page.waitForTimeout(150);
      const over = await page.evaluate(() => { const m = document.querySelector('main')!; return Math.max(document.documentElement.scrollWidth - innerWidth, m.scrollWidth - m.clientWidth); });
      if (over > 0) faults.push(`${name} scrolls sideways at ${width} px by ${over} px`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  };
  for (const [path, open] of VIEWS) {
    await page.goto(path);
    for (const name of open) await page.locator('main').getByRole('button', { name: new RegExp(`^${name}`) }).first().click();
    await look(`${path} ${open.join()}`);
  }
  await page.goto('/data');
  for (const name of ['Relation', 'Table', 'Quality', 'Calculate', 'Details']) { await page.getByRole('button', { name, exact: true }).click(); await look(`/data ${name}`); }
  await page.goto('/');
  await page.getByLabel('Board', { exact: true }).selectOption({ label: 'New board…' });
  for (const tile of ['value', 'chart', 'statistics', 'map', 'events', 'incidents', 'forecast', 'text']) await page.getByLabel('Add a tile').selectOption(tile);
  await look('board, arranging');
  await page.getByRole('button', { name: 'Finish arranging' }).click();
  await look('board');
  await page.keyboard.press('Control+k');
  await look('search');
  // What only a server with storage shows, with something in every table.
  const headers = { Authorization: `Bearer ${TEST_TOKEN}` };
  await page.request.post('/api/v1/session', { data: { token: TEST_TOKEN } });
  await page.request.post('/api/v1/senders', { headers, data: { name: `Look ${theme} ${Date.now()}` } });
  await page.request.post('/api/v1/observations', { headers, data: { station: 'ASI-GHT', source: 'Test logger', nature: 'observed', readings: [], health: { batteryVolts: 12.1, clock: Date.now() - 3_600_000, note: 'Made up for a test' } } });
  await page.request.post('/api/v1/faults', { headers, data: { browser: 'Test', faults: [{ message: 'Made up for a test', page: '/gis', version: '0', times: 1 }] } });
  await page.goto('/alerts'); await page.locator('main').getByRole('button', { name: 'On the server', exact: true }).click();
  await expect(page.getByRole('table', { name: 'Senders' })).toBeVisible(); await look('/alerts On the server');
  await page.goto('/diagnostics'); await expect(page.getByRole('table', { name: 'Faults reported by browsers' })).toBeVisible(); await look('/diagnostics with a server');
  await page.request.delete('/api/v1/faults', { headers });
  await page.goto('/river-training');
  await page.getByLabel('Load a published method').selectOption({ index: 1 });
  await page.getByRole('navigation', { name: 'Stages' }).getByRole('button', { name: /^Verify/ }).click();
  await page.getByRole('button', { name: 'Check the examples' }).click(); await expect(page.getByText('91 of 91')).toBeVisible(); await look('/river-training examples checked');
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.getByRole('navigation', { name: 'Stages' }).getByRole('button', { name: /^Calculate/ }).click();
  await page.locator('main').getByRole('button', { name: 'New case' }).first().click();
  await page.getByLabel('Fill in from a solved example').selectOption({ index: 1 });
  await page.getByText(/^Bisection, /).click(); await look('/river-training course of an iteration');
  expect(faults).toEqual([]);
});

const WIDTHS = [360, 390, 768, 1024, 1280, 1366, 1440, 1920];
// One theme opens every page on the narrowest screen and grows, the other opens it on the widest and shrinks.
for (const [theme, widths] of [['dark', WIDTHS], ['light', WIDTHS.toReversed()]] as const) test(`no page scrolls sideways at any of eight widths, ${theme} theme`, async ({ page }) => {
  test.setTimeout(300_000);
  await page.addInitScript((t) => localStorage.setItem('riversight.theme', t), theme);
  const wide: string[] = [];
  for (const route of ROUTES) {
    await page.setViewportSize({ width: widths[0], height: 800 });
    await page.goto(route);
    await page.waitForTimeout(500);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      await page.waitForTimeout(120);
      const over = await page.evaluate(() => { const m = document.querySelector('main')!; return Math.max(document.documentElement.scrollWidth - innerWidth, m.scrollWidth - m.clientWidth); });
      if (over > 0) wide.push(`${route} at ${width} px by ${over} px`);
      // A control that nobody can reach is worse than one that wraps badly.
      const cut = await page.evaluate(() => [...document.querySelectorAll('main button, main select, main input, main a, header button')].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest('.leaflet-container, .sr-only, [hidden]')) return false; for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth) return false; return r.right > innerWidth + 1 || r.left < -1; }).map((e) => (e.getAttribute('aria-label') ?? e.textContent ?? e.tagName).slice(0, 40)));
      if (cut.length) wide.push(`${route} at ${width} px cuts off ${cut.slice(0, 3).join(', ')}`);
    }
  }
  expect(wide).toEqual([]);
});

test('text can be enlarged to 400 per cent: no page scrolls sideways at 320 px', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 640 });
  const wide: string[] = [];
  for (const route of ROUTES) {
    await page.goto(route);
    await page.waitForTimeout(400);
    const over = await page.evaluate(() => { const m = document.querySelector('main')!; return Math.max(document.documentElement.scrollWidth - innerWidth, m.scrollWidth - m.clientWidth); });
    if (over > 0) wide.push(`${route} by ${over} px`);
  }
  expect(wide).toEqual([]);
});

test('the keyboard reaches everything, shows where it is and is never trapped', async ({ page }) => {
  test.setTimeout(180_000);
  const faults: string[] = [];
  for (const route of ['/', '/gis', '/river-training', '/data', '/alerts', '/predictions', '/settings']) {
    await page.goto(route);
    await page.waitForTimeout(700);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    let last = '', same = 0;
    for (let i = 0; i < 90; i++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || e === document.body) return null;
        const seen = (x: Element | null) => { if (!x) return false; const s = getComputedStyle(x); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'; }, r = e.getBoundingClientRect();
        e.dataset.n ??= String(document.querySelectorAll('[data-n]').length);
        // The border between two panes lights up its inner line instead of an outline.
        return { id: e.dataset.n, name: `${e.tagName} ${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)}`, seen: seen(e) || seen(e.parentElement) || e.getAttribute('role') === 'separator', size: r.width * r.height };
      });
      if (!f) break;
      if (!f.seen) faults.push(`${route}: no focus mark on ${f.name}`);
      if (f.size === 0) faults.push(`${route}: focus on something invisible, ${f.name}`);
      same = f.id === last ? same + 1 : 0; last = f.id;
      if (same > 3) { faults.push(`${route}: trapped at ${f.name}`); break; }
    }
  }
  expect([...new Set(faults)]).toEqual([]);
});

test('nothing moves by itself for people who asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of ['/', '/river-training', '/reach']) {
    await page.goto(route);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length), route).toBe(0);
  }
});

test('pages say what they may load, and the map is allowed', async ({ page }) => {
  await mapService(page, () => true);
  const headers = (await page.goto('/'))!.headers();
  expect(headers['content-security-policy']).toContain("script-src 'self' 'unsafe-inline';");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-powered-by']).toBeUndefined();
  await expect(page.locator('.leaflet-tile-loaded').first()).toBeAttached();
});
