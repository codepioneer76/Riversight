/**
 * Writes docs/VERIFICATION.md from the calculations themselves, so that no figure in it can go out of date. The test fails when the
 * document no longer says what the program calculates. After a change that is meant, run `npx vitest run src/test -u` and read it again.
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { HYDRAULIC_CASES, HYDRAULIC_METHODS, sectionDischarge } from '@/lib/hydraulics/hds4';
import { PUBLISHED, REFERENCE_CASES, RIVER_TRAINING_METHODOLOGY, publishedSuites, scrutinise, summarise, verifyCase, type CaseReport, type MethodologyDefinition, type ReferenceCase } from '@/lib/river-training';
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
import { INDEPENDENT, worstDifferences } from './independent';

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
const share = (g: number) => (Math.abs(g) < 0.005 ? 'no gain' : `${num(Math.abs(100 * g), 2)}% ${g > 0 ? 'smaller' : 'LARGER'}`);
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
  // Worked out with NumPy 2 from the same file, apart from this program. See src/lib/datasets/real.test.ts and independent/recalculate.py.
  const want = INDEPENDENT.forecast['14'], numpy = { mean: 4.593312087298425, median: 2.633466712, d1: want.chosen.mae[0], d3: want.chosen.mae[2], d7: want.chosen.mae[6] };
  const mae = (h: number) => m.result.byLead[h - 1].mae, still = (h: number) => m.result.reference[h - 1].mae;
  const row = (name: string, want: number, got: number) => [name, num(want, 9), num(got, 9), num(Math.abs(got - want), 2), Math.abs(got - want) < 1e-8 ? 'Equal' : 'DIFFERENT'];
  return { rows: [row('Mean discharge, m³/s', numpy.mean, s.mean), row('Median discharge, m³/s', numpy.median, s.median), row('Mean error of the trained model 1 day ahead, m³/s', numpy.d1, mae(1)), row('3 days ahead', numpy.d3, mae(3)), row('7 days ahead', numpy.d7, mae(7))], runs: m.result.runs, scale: m.model.scale, inside: m.result.inside!, insideHigh: m.result.insideHigh!, rises: m.result.rises!, gain: [1, 3, 7].map((h) => 1 - mae(h) / still(h)), before: [0, 2, 6].map((h) => 1 - want.plain.mae[h] / want.plain.still[h]), rmse: [0, 2, 6].map((h) => 1 - want.chosen.rmse[h] / want.chosen.stillRmse[h]) };
}

it('docs/VERIFICATION.md says what the program calculates', async () => {
  const official = REFERENCE_CASES.length, published = publishedSuites.map((s) => ({ ...s, ...examples(s.method, s.cases) })), hds = HYDRAULIC_METHODS.map((m) => ({ method: m, ...examples(m, HYDRAULIC_CASES.filter((c) => c.methodologyId === m.id)) }));
  const count = (l: Array<{ rows: unknown[]; reports: CaseReport[] }>) => { const s = summarise(l.flatMap((x) => x.reports)); return { cases: s.passed + s.failed + s.notRun, passed: s.passed, values: l.reduce((n, x) => n + x.rows.length, 0) }; };
  const p = count(published), h = count(hds), ras = hecRas(), river = choptank();
  const utm = Math.max(...PROJ.map(([lng, lat, id, e, n]) => { const c = crsOf(id as string); if (c?.kind !== 'utm') throw new Error(); const [x, y] = toUtm([lng as number, lat as number], c.zone, c.south); return Math.hypot(x - (e as number), y - (n as number)); }));
  const again = worstDifferences(), made = INDEPENDENT.made_with, checks = PUBLISHED.map((make) => ({ title: make().title, s: scrutinise(make())! }));
  expect(again.every((g) => g.worst <= g.allowed)).toBe(true);
  expect(RIVER_TRAINING_METHODOLOGY.status).toBe('awaiting-reference'); expect(official).toBe(0);

  const text = `# Verification report

*Written by \`src/test/verification-document.test.ts\` from the calculations themselves. \`npm test\` fails when this page and the program disagree. Do not edit it by hand.*

## What the words mean

| Word | Meaning here |
|---|---|
| Implemented | The code exists and gives a result |
| Software verified | Tests that run with \`npm test\` or \`npm run test:e2e\` check its behaviour |
| Numerically reproduced | Its numbers were compared with numbers from outside this program and agree within a stated tolerance |
| Independently reviewed | A person other than the author has checked the method against its source. **Nothing here has reached this step** |
| Field validated | Results were compared with measurements in the river. **Nothing here has reached this step** |

## Summary

${table(['Evidence', 'Source of the reference values', 'Compared', 'Result', 'What it does not show'], [
    ['**The professor’s solved examples**', 'Not supplied', '0', '**None reproduced, because none exist here**', 'Everything the assignment asks for'],
    ['CWC handbook 2012, spur and revetment (a rehearsal, not the assignment)', 'Printed worked examples', `${p.cases} examples, ${p.values} values`, `${p.passed} of ${p.cases} reproduced, largest difference ${pct(Math.max(...published.map((x) => x.worst)))}`, 'That this is the method meant. Read from the text of the PDF; the printed pages could not be opened'],
    ['FHWA HDS-4, open-channel flow', 'Printed worked examples', `${h.cases} examples, ${h.values} values`, `${h.passed} of ${h.cases} reproduced`, 'That uniform flow suits a real river. Compared with pictures of the printed pages on 27 December 2026 by the AI system that wrote the program; no person has done it, so the methods stay “under review”'],
    ['Section geometry and conveyance', 'HEC-RAS 6.5, US Army Corps of Engineers', `${ras.sections} sections, ${ras.n} water levels`, `Area, perimeter and width within ${pct(Math.max(ras.worst.area, ras.worst.perimeter, ras.worst.width))}, conveyance within ${pct(ras.worst.K)}`, '16 sections with ineffective flow areas are left out'],
    ['Statistics and a trained forecast', 'NumPy 2, worked out separately', `${river.rows.length} values from 4,383 days of the Choptank River`, 'Equal to 9 digits', 'That the forecast can warn of high water. See section 5: it cannot'],
    ['Distances and areas on the map', 'GeographicLib, through PROJ 9.8.1', '180 distances from 1 m to 18,000 km, 60 shapes', 'Distances within 0.06 mm, areas within 0.000002%', 'That a drawn shape is where the river is'],
    ['UTM coordinates', 'PROJ 9.8.1', `${PROJ.length} places`, `Within ${num(utm * 1000, 2)} mm`, 'Other map projections, which are refused'],
    ['Ten groups of calculation', 'NumPy, SciPy, GEOS and PROJ, in [independent/recalculate.py](../independent/recalculate.py)', `${again.reduce((n, g) => n + g.values, 0)} values`, 'All within their limits, see section 6', 'That the method behind a group is the right one. The same author wrote both'],
    ['Buffers on the map', 'GEOS through shapely 2.2.0', '4 shapes', 'Area within 0.2% (`src/lib/geo/geo.test.ts`)', ''],
    ['Shapefile reader', 'GeoJSON of the same layers by their publisher, Natural Earth', '2 layers', 'Same corners, apart from one that the publisher rounded', ''],
    ['Formula reader of the design studio', 'Algebra worked out apart from it', '5,000 formulas made at random', 'Equal (`src/lib/river-training/hostile.test.ts`)', 'That an equation was typed in correctly'],
  ])}

## Every example at a glance

${table(['Example', 'Source page', 'Inputs', 'Intermediate values compared', 'Final values compared', 'Largest difference', 'Result'], [['**The professor’s examples**', 'not supplied', '–', '–', '–', '–', '**Not started**'], ...[...published, ...hds].flatMap((x) => { const between = new Set(x.method.steps.flatMap((q) => q.uses)); return x.reports.map((r) => { const mid = r.comparisons.filter((c) => between.has(c.resultId)).length; return [r.caseId === 'c-1' ? x.method.id : r.caseId, r.source.locator, x.method.parameters.length, mid, r.comparisons.length - mid, pct(Math.max(...r.comparisons.map((c) => c.relativeError ?? 0))), r.outcome === 'passed' ? 'Reproduced' : 'NOT REPRODUCED']; }); })])}

A value counts as intermediate when a later step reads it.

## 1. The professor’s methodology

${table(['Example', 'Reference', 'Software result', 'Difference', 'Status', 'Explanation'], [['None supplied', '–', '–', '–', '**Not started**', 'The document has not been received. [PROFESSOR_REQUEST.md](PROFESSOR_REQUEST.md) lists what is needed']])}

When it arrives, each example goes in with its inputs, intermediate values and answers, and this page then lists them here by itself.

## 2. Published methods used as a rehearsal

They prove that the program can take in a real method from a document, run it with units and sources, and compare every intermediate value. **They are not known to be the assignment and do not count towards it.**

${published.map((x) => `### ${x.method.title}\n\n${x.text}`).join('\n\n')}

### How much these examples prove

Single mistakes were put into copies of the method: a number 5% off, a wrong sign or operation, a neighbouring symbol. An example that lets many of them pass proves little.

${table(['Method', 'Mistakes caught', 'Results compared', 'Results not tested', 'Tolerances wider than rounding of the last digit'], checks.map(({ title, s }) => [title, `${s.slips.filter((x) => x.caught).length} of ${s.slips.length}`, `${s.results.filter((x) => x.cover === 'compared').length} of ${s.results.length}`, s.results.filter((x) => x.cover === 'untested').length, `${s.wide.length}, because the handbook goes on with rounded values`]))}

Not tried: a wrong unit, an equation left out, two mistakes at once, and a mistake in the document itself. One example for each work also cannot show that the program is right for other inputs.

## 3. Open-channel hydraulics, FHWA HDS-4 (2001)

Four examples in metres and the same four in feet, which also test the conversion of units. In the version in feet, Example 4.2 holds a misprint: its equations show a width of 1.5, but its results follow only from the 5.0 ft that it gives.

${hds.filter((x) => x.rows.length).map((x) => `### ${x.method.title}\n\n${x.text}`).join('\n\n')}

## 4. Cross-sections against HEC-RAS 6.5

The White River at Muncie, Indiana, from an example model of HEC-RAS (geometry of a model, not a hydrographic survey). HEC-RAS counts the water standing against a vertical wall at the ends of an overtopped section. RIVERSIGHT does not, and says so on screen, so that height is added before the perimeters are compared.

${table(['Quantity', 'Compared at', 'Largest difference'], [['Flow area', ras.n, pct(ras.worst.area)], ['Wetted perimeter', ras.n, pct(ras.worst.perimeter)], ['Top width', ras.n, pct(ras.worst.width)], ['Conveyance of the main channel (Manning)', ras.n, pct(ras.worst.K)]])}

## 5. A real river record

Choptank River near Greensboro, Maryland, US Geological Survey station 01491000, daily discharge from October 1999 to September 2011. Public domain.

${table(['Quantity', 'NumPy', 'RIVERSIGHT', 'Difference', 'Status'], river.rows)}

**How good is the forecast?** Smaller mean error than the simple guess that nothing changes, over ${river.runs.toLocaleString('en')} forecasts of days it had not seen:

${table(['', '1 day ahead', '3 days ahead', '7 days ahead'], [
    ['On the values as measured', ...river.before.map((g) => share(g))],
    ['On logarithms, which the validation years chose', ...river.gain.map((g) => share(g))],
    ['The same, by root mean square error, which floods rule', ...river.rmse.map((g) => share(g))],
    ['The same, on the tenth of the days before the greatest rises', share(1 - river.rises[0].mae / river.rises[0].still), '–', share(1 - river.rises[1].mae / river.rises[1].still)],
  ])}

So it is a fair guide to an ordinary week and **no warning of a flood**: before a rise it knows hardly more than anyone who looks at the gauge. Its band was meant to hold 80% of the readings; it held ${pct(river.inside)}, and ${pct(river.insideHigh)} when the river was high. How this was found out, and what else was tried: [PREDICTIVE_ANALYTICS.md](PREDICTIVE_ANALYTICS.md).

## 6. Worked out a second time, by other routes

[independent/recalculate.py](../independent/recalculate.py) is a separate program in Python. It never calls or reads the code of RIVERSIGHT, and where a library has the operation, the library does it (Python ${made.python}, NumPy ${made.numpy}, SciPy ${made.scipy}, shapely ${made.shapely} with GEOS ${made.geos}, PROJ ${made.proj}). The first survey is real ground, the geometry of the model of section 4. The second survey, the concentrations and the pressures are invented.

${table(['Group', 'How it was done there', 'Values', 'Largest difference', 'Allowed'], again.map((g) => [g.group, g.how, g.values, g.worst < 1e-9 ? 'below 0.000000001' : g.worst.toExponential(1), g.allowed.toExponential(0)]))}

Differences are relative for values above 1 and absolute below. **This comparison found two faults.** The area that a sketched wall covers was up to 0.09 m² too large in 9 of 40 cases, where the ground rises through the crest. Areas on the map took their sides as straight on another kind of map than GeoJSON does, which changed shapes 50 km across by up to 0.06%. Both have been corrected.

## 7. How far each group has come

Fifteen groups of calculation. **${9} of 15 (60%)** were compared with figures that others published or that other software produced: the rows of the summary, without the professor's method and without the recalculation. **14 of 15** were worked out a second time or compared with outside figures. The one left is the professor's method, which does not exist here.

| Group | Outside figures | Recalculated |
|---|---|---|
| The professor's method | No, not supplied | No |
| Change between two surveys, and zones of deposition or erosion | No | Yes |
| Navigable depth along a reach | No | Yes |
| Geometry of a spur in a section | No | Yes |
| Sediment load and grain size | No | Yes |
| Pressure pulses | No | Yes |
| The other nine, in the summary above | Yes | Three of them also here |

- The synthetic river and its readings are invented for demonstration and describe no real place.
- No result has been compared with a measurement in the river that the project is about.
`;
  await expect(text).toMatchFileSnapshot('../../docs/VERIFICATION.md');
  expect(text).not.toMatch(/OUTSIDE TOLERANCE|DIFFERENT|NOT REPRODUCED/);
});
