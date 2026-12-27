/**
 * Writes docs/VERIFICATION.md from the calculations themselves, so that no figure in it can go out of date. The test fails when the
 * document no longer says what the program calculates. After a change that is meant, run `npx vitest run src/test -u` and read it again.
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { HYDRAULIC_CASES, HYDRAULIC_METHODS, sectionDischarge } from '@/lib/hydraulics/hds4';
import { REFERENCE_CASES, RIVER_TRAINING_METHODOLOGY, publishedSuites, summarise, verifyCase, type CaseReport, type MethodologyDefinition, type ReferenceCase } from '@/lib/river-training';
import { DEFAULTS } from '@/lib/analysis/forecast';
import { buildModel } from '@/lib/analysis/models';
import { parseCsv } from '@/lib/datasets/csv';
import { newDataset } from '@/lib/datasets/dataset';
import { buildSeries, guessOptions } from '@/lib/datasets/timeSeries';
import { crsOf, toUtm } from '@/lib/geo/project';
import { elevationAt, sectionProperties } from '@/lib/section/geometry';
import { importedArchive } from '@/lib/series/archive';
import { summarise as stats } from '@/lib/stats';
import PROJ from './data/proj-9.8.1.json';

const file = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
// The last binary digits can differ between computers, so what is below them counts as nothing.
const num = (v: number, digits = 6) => String(Math.abs(v) < 1e-12 ? 0 : Number(v.toPrecision(digits))), pct = (v: number) => `${num(100 * v, 2)}%`;
const table = (head: string[], rows: Array<Array<string | number>>) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
const unit = (u: string) => (u === '1' ? '' : ` ${u}`);

function examples(m: MethodologyDefinition, cases: readonly ReferenceCase[]) {
  const names = new Map(m.steps.map((s) => [s.result.id, `${s.result.name}, ${s.result.symbol}`]));
  const reports: CaseReport[] = cases.map((c) => verifyCase(m, c));
  const rowsOf = (r: CaseReport) => r.comparisons.map((c) => [names.get(c.resultId) ?? c.resultId, `${num(c.expected.value)}${unit(c.expected.unit)}`, c.actual === null ? 'none' : `${num(c.actual)}${unit(c.expected.unit)}`, c.absoluteError === null ? '–' : `${num(c.absoluteError, 2)}${unit(c.expected.unit)}${c.relativeError === null ? '' : ` (${pct(c.relativeError)})`}`, c.passed ? 'Within tolerance' : 'OUTSIDE TOLERANCE', c.toleranceReason]);
  return { reports, rows: reports.flatMap(rowsOf), worst: Math.max(0, ...reports.flatMap((r) => r.comparisons.map((c) => c.relativeError ?? 0))), text: reports.map((r) => `**${r.title}**, ${r.source.locator}\n\n${table(['Example value', 'Reference', 'Software result', 'Difference', 'Status', 'Explanation'], rowsOf(r))}`).join('\n\n') };
}
const off = (a: number, b: number) => Math.abs(a / b - 1);

function hecRas() {
  interface S { bank: [number, number]; points: Array<[number, number]>; ineffective: boolean; hecras: Array<{ level: number; area: number; perimeter: number; width: number; channel: { n: number; conveyance: number } }> }
  const used = (JSON.parse(file('src/test/data/hec-ras-muncie/sections.json')) as { sections: S[] }).sections.filter((s) => !s.ineffective), worst = { area: 0, perimeter: 0, width: 0, K: 0 };
  let n = 0;
  for (const s of used) {
    const p = s.points.map(([distance, elevation]) => ({ distance, elevation })), first = p[0], last = p[p.length - 1], [a, b] = s.bank;
    const channel = [{ distance: a, elevation: elevationAt(p, a)! }, ...p.filter((q) => q.distance > a && q.distance < b), { distance: b, elevation: elevationAt(p, b)! }];
    for (const h of s.hecras) {
      const wall = (z: number) => Math.max(0, h.level - z), r = sectionProperties(p, h.level), c = sectionProperties(channel, h.level), A = c.area * 0.3048 ** 2;
      const P = c.wettedPerimeter + (a <= first.distance ? wall(first.elevation) : 0) + (b >= last.distance ? wall(last.elevation) : 0);
      worst.area = Math.max(worst.area, off(r.area, h.area)); worst.perimeter = Math.max(worst.perimeter, off(r.wettedPerimeter + wall(first.elevation) + wall(last.elevation), h.perimeter)); worst.width = Math.max(worst.width, off(r.topWidth, h.width));
      worst.K = Math.max(worst.K, off(sectionDischarge(A, A / (P * 0.3048), h.channel.n, 1) / 0.3048 ** 3, h.channel.conveyance)); n++;
    }
  }
  return { sections: used.length, n, worst };
}

function choptank() {
  const t = parseCsv(file('public/examples/choptank-river-daily-discharge.csv')); if (!t.ok) throw new Error(t.error);
  const b = buildSeries(t.table, { ...guessOptions(t.table)!, offset: -300 }), s = stats(b.rows.map((r) => r[1]))!, ref = { stationId: 's', station: 'Choptank', metric: 'discharge' as const };
  const archive = importedArchive([newDataset({ id: 'c', name: 'Choptank', kind: 'time-series', source: 'USGS', columns: b.columns, rows: b.rows, fields: [{ metric: 'discharge', unit: 'm³/s' }], stationId: 's', nature: 'observed' })])!;
  const built = buildModel(archive, { target: ref, inputs: [ref], step: 86_400_000, lags: 14, horizon: 7, from: archive.start, to: archive.end, split: 0.7, simple: DEFAULTS }, 'T', 'm', ''); if (!built.ok) throw new Error(built.error);
  const m = built.model;
  // Worked out with NumPy 2 from the same file, apart from this program. See src/lib/datasets/real.test.ts.
  const numpy = { mean: 4.593312087298425, median: 2.633466712, d1: 1.8704861794157341, d3: 3.4739470907340557, d7: 4.062429276389162 };
  const mae = (h: number) => m.result.byLead[h - 1].mae, still = (h: number) => m.result.reference[h - 1].mae;
  const row = (name: string, want: number, got: number) => [name, num(want, 9), num(got, 9), num(Math.abs(got - want), 2), Math.abs(got - want) < 1e-9 ? 'Equal' : 'DIFFERENT'];
  return { rows: [row('Mean discharge, m³/s', numpy.mean, s.mean), row('Median discharge, m³/s', numpy.median, s.median), row('Mean error of the trained model 1 day ahead, m³/s', numpy.d1, mae(1)), row('3 days ahead', numpy.d3, mae(3)), row('7 days ahead', numpy.d7, mae(7))], runs: m.result.runs, gain: [1, 3, 7].map((h) => 1 - mae(h) / still(h)) };
}

it('docs/VERIFICATION.md says what the program calculates', async () => {
  const official = REFERENCE_CASES.length, published = publishedSuites.map((s) => ({ ...s, ...examples(s.method, s.cases) })), hds = HYDRAULIC_METHODS.map((m) => ({ method: m, ...examples(m, HYDRAULIC_CASES.filter((c) => c.methodologyId === m.id)) }));
  const count = (l: Array<{ rows: unknown[]; reports: CaseReport[] }>) => { const s = summarise(l.flatMap((x) => x.reports)); return { cases: s.passed + s.failed + s.notRun, passed: s.passed, values: l.reduce((n, x) => n + x.rows.length, 0) }; };
  const p = count(published), h = count(hds), ras = hecRas(), river = choptank();
  const utm = Math.max(...PROJ.map(([lng, lat, id, e, n]) => { const c = crsOf(id as string); if (c?.kind !== 'utm') throw new Error(); const [x, y] = toUtm([lng as number, lat as number], c.zone, c.south); return Math.hypot(x - (e as number), y - (n as number)); }));
  expect(RIVER_TRAINING_METHODOLOGY.status).toBe('awaiting-reference'); expect(official).toBe(0);

  const text = `# Verification report

*Written by \`src/test/verification-document.test.ts\` from the calculations themselves. \`npm test\` fails when this page and the program disagree. Do not edit it by hand.*

## What the words mean

| Word | Meaning here |
|---|---|
| Implemented | The code exists and gives a result |
| Tested | A test that runs with \`npm test\` or \`npm run test:e2e\` checks its behaviour |
| Numerically verified | Its numbers were compared with numbers from outside this program and agree within a stated tolerance |
| Independently validated | Someone other than the author has checked the method against its source, or the result against a river. **Nothing here has reached this step** |

## Summary

${table(['Evidence', 'Source of the reference values', 'Compared', 'Result', 'What it does not show'], [
    ['**The professor’s solved examples**', 'Not supplied', '0', '**None reproduced, because none exist here**', 'Everything the assignment asks for'],
    ['CWC handbook 2012, spur and revetment (a rehearsal, not the assignment)', 'Printed worked examples', `${p.cases} examples, ${p.values} values`, `${p.passed} of ${p.cases} reproduced, largest difference ${pct(Math.max(...published.map((x) => x.worst)))}`, 'That this is the method meant. Read from the text of the PDF; nobody has compared it with the printed page'],
    ['FHWA HDS-4, open-channel flow', 'Printed worked examples', `${h.cases} examples, ${h.values} values`, `${h.passed} of ${h.cases} reproduced`, 'The same: read from text, so the methods stay “under review”'],
    ['Section geometry and conveyance', 'HEC-RAS 6.5, US Army Corps of Engineers', `${ras.sections} sections, ${ras.n} water levels`, `Area, perimeter and width within ${pct(Math.max(ras.worst.area, ras.worst.perimeter, ras.worst.width))}, conveyance within ${pct(ras.worst.K)}`, '16 sections with ineffective flow areas are left out'],
    ['Statistics and a trained forecast', 'NumPy 2, worked out separately', `${river.rows.length} values from 4,383 days of the Choptank River`, 'Equal to 9 digits', 'That the forecast is useful. See below: it gains little'],
    ['UTM coordinates', 'PROJ 9.8.1', `${PROJ.length} places`, `Within ${num(utm * 1000, 2)} mm`, 'Other map projections, which are refused'],
    ['Buffers on the map', 'GEOS through shapely 2.2.0', '4 shapes', 'Area within 0.2% (`src/lib/geo/geo.test.ts`)', ''],
    ['Shapefile reader', 'GeoJSON of the same layers by their publisher, Natural Earth', '2 layers', 'Same corners, apart from one that the publisher rounded', ''],
    ['Formula reader of the design studio', 'Algebra worked out apart from it', '5,000 formulas made at random', 'Equal (`src/lib/river-training/hostile.test.ts`)', 'That an equation was typed in correctly'],
  ])}

## 1. The professor’s methodology

${table(['Example', 'Reference', 'Software result', 'Difference', 'Status', 'Explanation'], [['None supplied', '–', '–', '–', '**Not started**', 'The document has not been received. [PROFESSOR_REQUEST.md](PROFESSOR_REQUEST.md) lists what is needed']])}

When it arrives, each example goes in with its inputs, intermediate values and answers, and this page then lists them here by itself.

## 2. Published methods used as a rehearsal

They prove that the program can take in a real method from a document, run it with units and sources, and compare every intermediate value. **They are not known to be the assignment and do not count towards it.**

${published.map((x) => `### ${x.method.title}\n\n${x.text}`).join('\n\n')}

## 3. Open-channel hydraulics, FHWA HDS-4 (2001)

${hds.filter((x) => x.rows.length).map((x) => `### ${x.method.title}\n\n${x.text}`).join('\n\n')}

## 4. Cross-sections against HEC-RAS 6.5

The White River at Muncie, Indiana, from an example model of HEC-RAS (geometry of a model, not a hydrographic survey). HEC-RAS counts the water standing against a vertical wall at the ends of an overtopped section. RIVERSIGHT does not, and says so on screen, so that height is added before the perimeters are compared.

${table(['Quantity', 'Compared at', 'Largest difference'], [['Flow area', ras.n, pct(ras.worst.area)], ['Wetted perimeter', ras.n, pct(ras.worst.perimeter)], ['Top width', ras.n, pct(ras.worst.width)], ['Conveyance of the main channel (Manning)', ras.n, pct(ras.worst.K)]])}

## 5. A real river record

Choptank River near Greensboro, Maryland, US Geological Survey station 01491000, daily discharge from October 1999 to September 2011. Public domain.

${table(['Quantity', 'NumPy', 'RIVERSIGHT', 'Difference', 'Status'], river.rows)}

**How good is the forecast?** Against the simple guess that nothing changes, over ${river.runs.toLocaleString('en')} forecasts of days it had not seen, the model is ${river.gain.map((g, i) => `${num(Math.abs(100 * g), 2)}% ${g > 0 ? 'better' : 'worse'} ${[1, 3, 7][i]} day${i ? 's' : ''} ahead`).join(', ')}. The program shows this beside the forecast and does not call it useful.

## 6. Not verified against anything outside

Eight groups of calculation were compared with outside values: the rows of the summary after the first. These six were not, so **8 of 14 groups, or 57%,** are numerically verified:

1. The professor's method, which does not exist here
2. Change between two surveys, and zones of deposition or erosion
3. Navigable depth along a reach
4. Geometry and volume of a spur
5. Sediment load and grain size
6. Pressure pulses

Tests check that the last five do what \`docs/methods.md\` says, on cases that can be worked out by hand. No outside figure was at hand to compare them with.

- The synthetic river and its readings are invented for demonstration and describe no real place.
- No result has been compared with a measurement in the river that the project is about.
`;
  await expect(text).toMatchFileSnapshot('../../docs/VERIFICATION.md');
  expect(text).not.toMatch(/OUTSIDE TOLERANCE|DIFFERENT/);
});
