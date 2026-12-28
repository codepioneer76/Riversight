/** Writes docs/EQUATION_REGISTRY.md from the methods themselves. After a change that is meant, run `npx vitest run src/test -u`. */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { GRAVITY, HYDRAULIC_CASES, HYDRAULIC_METHODS } from '@/lib/hydraulics/hds4';
import { EQUATIONS } from '@/lib/research/register';
import { PUBLISHED, describeRange, publishedSuites, verifyCase, type MethodologyDefinition, type ReferenceCase } from '@/lib/river-training';

const root = new URL('../../', import.meta.url), cell = (s: string | number) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const table = (head: string[], rows: Array<Array<string | number>>) => [head, head.map(() => '---'), ...rows].map((r, i) => `| ${r.map((c) => (i === 1 ? c : cell(c))).join(' | ')} |`).join('\n');
const FIELDS = ['Equation ID', 'Source reference', 'Notation', 'Original equation', 'As calculated', 'Variables and units', 'Input ranges', 'Coefficients and their source', 'Implementation', 'Unit tests', 'Worked examples', 'Verification status'];

interface Row { key: string; m: MethodologyDefinition; expression: string; coefficients: string; code: string; tests: string; status: string }
function entry(id: string, r: Row, cases: readonly ReferenceCase[]) {
  const s = r.m.steps.find((x) => x.id === r.key)!, known = new Map([...r.m.parameters.map((p) => [p.id, { symbol: p.symbol, name: p.name, unit: p.unit }] as const), ...r.m.steps.map((x) => [x.result.id, x.result] as const)]);
  const unit = (u: string) => (u === '1' ? 'no unit' : u), of = (k: string) => { const v = known.get(k)!; return `${v.symbol}: ${v.name}, ${unit(v.unit)}`; };
  const ranges = s.uses.flatMap((k) => { const p = r.m.parameters.find((x) => x.id === k); return p?.validRange ? [`${p.symbol} ${describeRange(p.validRange, p.unit)}`] : []; });
  const shown = cases.filter((c) => c.methodologyId === r.m.id).flatMap((c) => { const x = verifyCase(r.m, c).comparisons.find((q) => q.resultId === s.result.id); return x ? [`${c.title}, ${c.source.locator}: printed ${x.expected.value}, calculated ${Number(x.actual!.toPrecision(6))} ${unit(x.expected.unit)}`] : []; });
  const values = [id, `${r.m.reference!.title}, ${r.m.reference!.year}, ${s.source.locator}`, s.result.symbol, s.equation, r.expression, `${s.result.symbol}: ${s.result.name}, ${unit(s.result.unit)}${s.uses.length ? `. From ${s.uses.map(of).join('; ')}` : ''}`, ranges.join('; ') || 'None stated for its inputs', r.coefficients, r.code, r.tests, shown.join('; ') || 'No printed value of this step', shown.length ? r.status : `Tested, but no printed value to compare`];
  return `### ${id}: ${s.title}\n\n${table(['Field', 'Entry'], FIELDS.map((f, i) => [f, values[i]]))}`;
}

it('docs/EQUATION_REGISTRY.md says what the program calculates', async () => {
  const has = (p: string) => existsSync(new URL(p, root)), general = EQUATIONS.filter((e) => e.code);
  // Every file that is named exists, and every named test really reads the file that it is said to check.
  for (const e of general) { expect(has(e.code!), e.code).toBe(true); const t = readFileSync(new URL(e.test!, root), 'utf8') + (e.test!.includes('independent') ? readFileSync(new URL('src/test/independent.ts', root), 'utf8') : ''), name = path.basename(e.code!, '.ts'); expect(new RegExp(`['/]${name}'`).test(t), `${e.test} does not read ${e.code}`).toBe(true); }

  const hds = HYDRAULIC_METHODS.flatMap((m) => m.steps.map((s) => ({ m, s }))).filter(({ s }, i, all) => all.findIndex((x) => x.s.equation === s.equation && x.s.title === s.title) === i);
  const cwc = PUBLISHED.flatMap((make, k) => { const d = make(), { method, cases } = publishedSuites[k]; return method.steps.map((s) => ({ d, m: method, cases, s })); }).filter(({ s }, i, all) => all.findIndex((x) => x.s.equation === s.equation && x.s.title === s.title) === i);
  const seenByPicture = 'Numerically reproduced. Page compared with its picture by the author, not by a second person', seenAsText = 'Numerically reproduced. Read from the text of the PDF only';
  const sections = [
    ...hds.map(({ m, s }, i) => entry(`HYD-${String(i + 1).padStart(2, '0')}`, { key: s.id, m, expression: 'The same, in TypeScript with full precision', coefficients: /1\/n/.test(s.equation) ? 'Ku = 1 for metric units, p. 47. Inputs in feet are converted first' : /g/.test(s.equation) ? `g = ${GRAVITY} m/s², as in the metric examples` : 'None', code: '`src/lib/hydraulics/hds4.ts`', tests: '`src/lib/core.test.ts`, `src/test/independent.test.ts`', status: seenByPicture }, HYDRAULIC_CASES)),
    ...cwc.map(({ d, m, cases, s }, i) => { const step = d.steps.find((x) => x.id === s.id), fixed = d.constants.find((x) => x.id === s.id); return entry(`CWC-${String(i + 1).padStart(2, '0')}`, { key: s.id, m, expression: fixed ? `${fixed.id} = ${fixed.value}` : `\`${step!.expression}\``, coefficients: fixed ? s.source.locator : /\d/.test(step!.expression.replace(/pi\/180|\^2|\^\(1\/3\)/g, '')) ? `The numbers of the equation itself, ${s.source.locator}` : 'None', code: '`src/lib/river-training/published.ts`, run by `engine.ts`', tests: '`src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts`', status: seenAsText }, cases); }),
  ];
  const text = `# Equation registry

*Written by \`src/test/equation-registry.test.ts\` from the methods themselves. Do not edit it by hand.*

Every equation that RIVERSIGHT calculates, in three groups. **No equation of the professor's methodology is among them, because the document has not been supplied.**

| Group | Equations | Source | Counts for the assignment |
|---|---|---|---|
| RTW, the professor's methodology | **0** | Not supplied | Yes |
| HYD, open-channel hydraulics | ${hds.length} | FHWA HDS-4, August 2001 | No |
| CWC, a published spur and revetment, as a rehearsal | ${cwc.length} | Central Water Commission, June 2012 | No |
| GEN, geometry, statistics, maps and series | ${general.length} | See each one | No |

## RTW: river training works, the assignment

Every field stays empty until the document is here. An entry is complete only when all twelve are filled.

${table(['Field', 'Entry'], FIELDS.map((f, i) => [f, i === 0 ? 'RTW-01 onwards, in the order of the document' : i === 11 ? 'Blocked: M1 and M2 in MISSING_REQUIREMENTS.md' : 'Not supplied']))}

## HYD and CWC: equations from a document

${sections.join('\n\n')}

## GEN: general formulas

Worked examples and outside figures for these are in [VERIFICATION.md](VERIFICATION.md).

${table(['ID', 'Name', 'Equation', 'Gives', 'Source', 'Fixed numbers', 'Implementation', 'Test', 'Used in'], general.map((e, i) => [`GEN-${String(i + 1).padStart(2, '0')}`, e.title, e.equation, `${e.result}, ${e.unit}`, e.source, e.numbers!, `\`${e.code}\``, `\`${e.test}\``, e.usedIn.join(', ')]))}
`;
  await expect(text).toMatchFileSnapshot('../../docs/EQUATION_REGISTRY.md');
});
