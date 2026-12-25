import AxeBuilder from '@axe-core/playwright';
import { expect, mapService, ROUTES, test } from './helpers';

/** Rules of WCAG 2.2 levels A and AA that a program can judge. Most of WCAG still needs a person. */
for (const theme of ['dark', 'light']) test(`no accessibility fault that a program can find, ${theme} theme`, async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript((t) => localStorage.setItem('riversight.theme', t), theme);
  const faults: string[] = [];
  for (const route of ROUTES) {
    await page.goto(route);
    await page.waitForTimeout(route === '/reach' ? 2500 : 900);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).exclude('iframe').analyze();
    for (const v of violations) faults.push(`${route} ${v.id} (${v.nodes.length}): ${v.nodes[0].target.join(' ')} ${v.nodes[0].failureSummary?.split('\n')[1] ?? ''}`);
  }
  expect(faults).toEqual([]);
});

test('no page scrolls sideways, from a phone to a wide monitor', async ({ page }) => {
  test.setTimeout(240_000);
  const wide: string[] = [];
  for (const [width, height] of [[390, 844], [768, 1024], [1280, 720], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    for (const route of ROUTES) {
      await page.goto(route);
      await page.waitForTimeout(500);
      const over = await page.evaluate(() => { const m = document.querySelector('main')!; return Math.max(document.documentElement.scrollWidth - innerWidth, m.scrollWidth - m.clientWidth); });
      if (over > 0) wide.push(`${route} at ${width} px by ${over} px`);
    }
  }
  expect(wide).toEqual([]);
});

test('pages say what they may load, and the map is allowed', async ({ page }) => {
  await mapService(page, () => true);
  const headers = (await page.goto('/'))!.headers();
  expect(headers['content-security-policy']).toContain("script-src 'self' 'unsafe-inline';");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-powered-by']).toBeUndefined();
  await expect(page.locator('.leaflet-tile-loaded').first()).toBeAttached();
});
