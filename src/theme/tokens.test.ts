import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..');
const css = readFileSync(join(SRC, 'app/globals.css'), 'utf8');

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/--rs-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}
const themes = { dark: tokens(':root'), light: tokens(':root[data-theme="light"]') };

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const SURFACES = ['canvas', 'chrome', 'surface', 'raised', 'interactive'];
const TEXT = ['ink', 'ink-2', 'ink-muted', 'accent', 'accent-2', 'ok', 'warn', 'crit', 'info', 'unavailable', 'simulated', 'unverified'];
const MARKS = ['line-strong', 'series-1', 'series-2', 'series-3', 'focus'];

describe.each(Object.entries(themes))('%s theme', (_, t) => {
  it('text is readable on every surface (WCAG AA, 4.5:1)', () => {
    const low = SURFACES.flatMap((s) => TEXT.filter((x) => contrast(t[x], t[s]) < 4.5).map((x) => `${x} on ${s}`));
    expect(low).toEqual([]);
    expect(contrast(t['on-accent'], t.accent)).toBeGreaterThanOrEqual(4.5);
  });
  it('the depth scale darkens at every step, so it reads without hue', () => {
    const l = [1, 2, 3, 4, 5, 6].map((i) => luminance(t[`depth-${i}`]));
    expect(l).toEqual([...l].sort((a, b) => b - a));
  });
  it('control outlines, focus rings and chart marks stand out (3:1)', () => {
    expect(['canvas', 'chrome', 'surface'].flatMap((s) => MARKS.filter((x) => contrast(t[x], t[s]) < 3).map((x) => `${x} on ${s}`))).toEqual([]);
  });
});

it('both themes define the same tokens', () => expect(Object.keys(themes.light).sort()).toEqual(Object.keys(themes.dark).sort()));

it('no colour is written outside globals.css', () => {
  const literal = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(|\b(?:text|bg|border|fill|stroke|ring|from|to)-(?:white|black|(?:slate|gray|zinc|red|orange|amber|yellow|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|pink|rose)-\d)/i;
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'));
  expect(files.length).toBeGreaterThan(50);
  const found = files.flatMap((f) => readFileSync(join(SRC, f), 'utf8').split('\n').flatMap((line, i) => (literal.test(line) ? [`${f}:${i + 1} ${line.trim()}`] : [])));
  expect(found).toEqual([]);
});
