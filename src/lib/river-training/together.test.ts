import { describe, expect, it } from 'vitest';
import { readerKit } from './extraction';
import { MOST_UNKNOWNS, PUBLISHED, agreedMethod, chartDoubts, compareExtractions, compileDraft, emptyAxis, exportDraft, fingerprint, importDraft, isPublished, makeRun, openItems, orderSteps, practiceDraft, publishedSuites, repeatRun, resultRanges, runCalculation, solveTogether, summarise, verificationDocument, verifyCase, REFERENCE_CASES, RIVER_TRAINING_METHODOLOGY, type DraftCurve, type DraftStep, type Extraction, type MethodDraft } from '.';
import { evaluate, parseExpression, unitHint } from './expression';

const NOW = '2026-12-27T10:00:00.000Z';
const m = (value: number) => ({ value, unit: 'm' as const });
const errors = (d: MethodDraft) => compileDraft(d).problems.filter((p) => p.level === 'error').map((p) => `${p.where}: ${p.message}`);

describe('several unknowns at once', () => {
  const box = (n: number, low = -10, high = 10) => Array.from({ length: n }, () => ({ low, high, tolerance: 1e-9 }));
  it('solves a linear and a curved pair', () => {
    expect(solveTogether([(x) => x[0] + x[1] - 5, (x) => x[0] - x[1] - 1], box(2)).values).toEqual([expect.closeTo(3, 9), expect.closeTo(2, 9)]);
    // x·y = 12 and x² + y² = 25, with x the smaller: 3 and 4.
    expect(solveTogether([(x) => x[0] * x[1] - 12, (x) => x[0] ** 2 + x[1] ** 2 - 25], [{ low: 0, high: 3.4, tolerance: 1e-9 }, { low: 3.5, high: 10, tolerance: 1e-9 }]).values).toEqual([expect.closeTo(3, 8), expect.closeTo(4, 8)]);
  });
  it('will not choose between two solutions', () => expect(() => solveTogether([(x) => x[0] * x[1] - 12, (x) => x[0] ** 2 + x[1] ** 2 - 25], box(2, 0, 10))).toThrow(/More than one solution/));
  it('says so when nothing between the bounds fits', () => expect(() => solveTogether([(x) => x[0] + x[1] - 100, (x) => x[0] - x[1]], box(2))).toThrow(/No values between the bounds/));
  it('does not take a solution on the wrong side of a bound', () => expect(() => solveTogether([(x) => x[0] + x[1] - 5, (x) => x[0] - x[1] - 1], [{ low: 0, high: 2.5, tolerance: 1e-6 }, { low: 0, high: 10, tolerance: 1e-6 }])).toThrow(/No values/));
  it('refuses a set that is too large or has faulty bounds', () => {
    expect(() => solveTogether(Array(MOST_UNKNOWNS + 1).fill(() => 0), box(MOST_UNKNOWNS + 1))).toThrow(/Between 2 and/);
    expect(() => solveTogether([(x) => x[0], (x) => x[1]], [{ low: 1, high: 0, tolerance: 1 }, { low: 0, high: 1, tolerance: 1 }])).toThrow(/lower bound/);
    expect(() => solveTogether([(x) => x[0], (x) => x[1]], [{ low: 0, high: 1, tolerance: 0 }, { low: 0, high: 1, tolerance: 1 }])).toThrow(/positive tolerance/);
  });
});

/** The sides of a rectangle from its area and its diagonal: 3 and 4 from 12 and 5. */
const pair = (over: Partial<MethodDraft> = {}): MethodDraft => {
  const s = (id: string, expression: string, low: string, high: string): DraftStep => ({ key: id, id, name: `Side ${id}`, unit: 'm', locator: 'Practice', equation: expression, expression, solve: { low, high, tolerance: '1e-9', together: 'sides' } });
  return {
    ...practiceDraft('pair', NOW), parameters: [{ key: 'p1', id: 'A', name: 'Area', unit: 'm²', locator: 'Practice', min: '0', max: '' }, { key: 'p2', id: 'd', name: 'Diagonal', unit: 'm', locator: 'Practice', min: '0', max: '' }],
    steps: [s('a', 'a*b - A', '0', 'sqrt(A)'), s('b', 'a^2 + b^2 - d^2', 'sqrt(A)', 'd')],
    cases: [{ key: 'c', title: 'Three and four', locator: 'Practice', inputs: { A: { value: '12', unit: 'm²' }, d: { value: '5', unit: 'm' } }, expected: [{ id: 'a', value: '3', unit: 'm', tolerance: '1e-6', relative: false, reason: 'Exact' }, { id: 'b', value: '4', unit: 'm', tolerance: '1e-6', relative: false, reason: 'Exact' }], notes: '' }], ...over,
  };
};

describe('equations solved together in a typed-in method', () => {
  it('reproduce a known answer, with a trace for each', () => {
    const c = compileDraft(pair());
    expect(errors(pair())).toEqual([]);
    expect(verifyCase(c.method!, c.cases[0]).outcome).toBe('passed');
    const r = runCalculation(c.method!, { A: { value: 12, unit: 'm²' }, d: m(5) });
    expect(r.trace.map((t) => [t.result.id, t.inputs.map((i) => i.id), t.convergence?.converged])).toEqual([['a', ['A', 'd'], true], ['b', ['A', 'd'], true]]);
  });
  it('stop with a reason when the bounds allow two answers', () => {
    const d = pair({ steps: pair().steps.map((s) => ({ ...s, solve: { ...s.solve!, low: '0', high: 'd' } })) });
    expect(runCalculation(compileDraft(d).method!, { A: { value: 12, unit: 'm²' }, d: m(5) })).toMatchObject({ status: 'failed', failure: { code: 'no-solution', message: expect.stringContaining('More than one') } });
  });
  it('need at least two, next to each other', () => {
    expect(errors(pair({ steps: [pair().steps[0]], cases: [] })).join()).toContain('at least two');
    const [a, b] = pair().steps;
    expect(errors(pair({ steps: [a, { key: 'm', id: 'half', name: 'Half', unit: 'm', locator: 'Practice', equation: 'd/2', expression: 'd/2', solve: null }, b] })).join()).toContain('directly below each other');
  });
  it('move as one when equations are put in order, and are no circle', () => {
    const [a, b] = pair().steps, d = pair({ parameters: pair().parameters.slice(0, 1), steps: [a, b, { key: 'x', id: 'd', name: 'Diagonal', unit: 'm', locator: 'Practice', equation: 'd', expression: '5*sqrt(A/12)', solve: null }] });
    const r = orderSteps(d);
    expect(r.ok && r.steps.map((s) => s.id)).toEqual(['d', 'a', 'b']);
  });
  it('survive a file, and an older method keeps its mark', () => {
    const r = importDraft(exportDraft(pair()));
    expect(r.ok && r.draft).toEqual(pair());
    expect(fingerprint(practiceDraft('m', NOW))).toBe(fingerprint({ ...practiceDraft('m', NOW), curves: [] }));
  });
});

const list = (over: Partial<DraftCurve> = {}): DraftCurve => ({ key: 'l1', id: 'S', name: 'Area up to a place', unit: 'm²', locator: 'Practice 4', equation: 'S = b x', expression: 'b*x', along: { id: 'x', name: 'Distance', unit: 'm', from: '0', to: 'a', step: '0.5' }, ...over });
const withList = (over: Partial<DraftCurve> = {}) => ({ ...practiceDraft('l', NOW), curves: [list(over)] });

describe('results that are a list', () => {
  it('calculate every point, ends included, and can be checked against print', () => {
    const d = withList(); d.cases[0].expected.push({ id: 'S@1.5', value: '6', unit: 'm²', tolerance: '0', relative: false, reason: 'Exact' });
    const c = compileDraft(d), r = runCalculation(c.method!, { a: m(3), b: m(4) });
    expect(r.status === 'completed' && r.curves[0].points).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3].map((x) => ({ x, y: 4 * x })));
    expect(verifyCase(c.method!, c.cases[0]).outcome).toBe('passed');
    d.cases[0].expected.push({ id: 'S@1.6', value: '6.4', unit: 'm²', tolerance: '1', relative: false, reason: 'Not a calculated place' });
    const again = compileDraft(d);
    expect(verifyCase(again.method!, again.cases[0]).comparisons.at(-1)).toMatchObject({ actual: null, passed: false });
  });
  it('are part of the report, the saved run and the mark of the method', () => {
    const d = withList(), c = compileDraft(d), run = makeRun({ id: 'r', name: 'r', at: NOW, appVersion: 't', caseId: 'c', caseName: 'c', method: d, inputs: { a: { value: '3', unit: 'm' }, b: { value: '4', unit: 'm' } } })!;
    expect(run.outputs.filter((o) => o.id.startsWith('S@'))).toHaveLength(7);
    expect(repeatRun(run).same).toBe(true);
    expect(JSON.stringify(verificationDocument({ method: c.method!, cases: c.cases, mark: null, producedAt: NOW, appVersion: 't', author: '' }).blocks)).toContain('List: Area up to a place');
    expect(fingerprint(d)).not.toBe(fingerprint(withList({ expression: '2*b*x' })));
  });
  it('refuse a faulty step, too many points and a used symbol', () => {
    const run = (o: Partial<DraftCurve>) => runCalculation(compileDraft(withList(o)).method!, { a: m(3), b: m(4) });
    expect(run({ along: { ...list().along, step: '0' } })).toMatchObject({ status: 'failed', failure: { message: expect.stringContaining('step above zero') } });
    expect(run({ along: { ...list().along, step: '0.001' } })).toMatchObject({ status: 'failed', failure: { message: expect.stringContaining('3001 values') } });
    expect(run({ expression: 'b/(x - 1)' })).toMatchObject({ status: 'failed', failure: { code: 'math' } });
    expect(errors(withList({ along: { ...list().along, id: 'a' } })).join()).toContain('already used');
    expect(errors(withList({ id: 'A' })).join()).toContain('defined twice');
    expect(errors(withList({ expression: 'b*q' })).join()).toContain('q is not an input or a result');
  });
  it('are compared between two readers', () => {
    const x = (b: MethodDraft): Extraction => ({ id: 'e', title: 't', readerA: 'A', readerB: 'B', a: withList(), b, links: [], resolutions: {}, createdAt: NOW, updatedAt: NOW });
    const item = (b: MethodDraft) => compareExtractions(x(b)).find((i) => i.kind === 'curve')!;
    expect(item(withList()).status).toBe('agree');
    expect(item(withList({ expression: 'u*b', along: { ...list().along, id: 'u' } })).status).toBe('agree');
    expect(item(withList({ expression: 'b*x*1.01' })).status).toBe('differs');
    expect(item(withList({ along: { ...list().along, step: '1' } })).status).toBe('differs');
    const agreed = agreedMethod(x(withList()), 'n', NOW)!;
    expect(agreed.curves).toHaveLength(1); expect(errors(agreed)).toEqual([]);
    expect(openItems(x(practiceDraft('l', NOW)), compareExtractions(x(practiceDraft('l', NOW)))).map((i) => i.kind)).toEqual(['curve']);
  });
  it('and sets of equations are explained to the reader', () => { const kit = readerKit('{}'); expect(kit).toContain('`curves`'); expect(kit).toContain('`together`'); expect(kit).toContain('`ceil`'); });
});

describe('rounding rules in formulas', () => {
  const f = (t: string) => evaluate(parseExpression(t), {});
  it('go to a multiple of a step, without tripping over binary fractions', () => { expect([f('ceil(33.045, 1.5)'), f('ceil(0.6, 0.2)'), f('floor(9.99)'), f('round(2.34, 0.1)')]).toEqual([34.5, expect.closeTo(0.6, 12), 9, expect.closeTo(2.3, 12)]); expect(f('ceil(1, 0)')).toBeNaN(); });
  it('keep the unit', () => { expect(unitHint(parseExpression('ceil(a, 0.5*b)'), { a: 'm', b: 'm' }, 'm')).toBeNull(); expect(unitHint(parseExpression('ceil(a)'), { a: 'm' }, 'm²')).toMatch(/m/); });
  it('forces, stresses and weights fit together', () => { expect(unitHint(parseExpression('w*h'), { w: 'N/m³', h: 'm' }, 'N/m²')).toBeNull(); expect(unitHint(parseExpression('m*g'), { m: 'kg', g: 'm/s²' }, 'N')).toBeNull(); expect(unitHint(parseExpression('C*sqrt(R*S)'), { C: 'm^(1/2)/s', R: 'm', S: '1' }, 'm/s')).toBeNull(); });
});

describe('how sure the results are', () => {
  const charted = (error?: string): MethodDraft => ({ ...practiceDraft('c', NOW), tables: [{ key: 't', id: 'k', name: 'Factor', locator: 'Fig. 1', kind: 'chart', x: { ...emptyAxis(), name: 'side', unit: 'm' }, y: { ...emptyAxis(), name: 'factor' }, z: emptyAxis(), twoWay: false, points: '0, 1\n10, 1', uncertainty: '±0.1', ...(error && { error }) }], steps: [{ key: 's', id: 'A', name: 'Area', unit: 'm²', locator: 'P', equation: 'A', expression: 'k(a)*a*b', solve: null }], cases: [] });
  it('follow from the doubts, taken as independent', () => {
    const d = charted('0.1'), rows = resultRanges(d, { a: m(3), b: m(4) }, [{ kind: 'input', id: 'a', name: 'a', by: 0.3, unit: 'm' }, ...chartDoubts(d)])!;
    // 12 ± 1.2 from the side and ± 1.2 from the chart.
    expect(rows[0].around).toBeCloseTo(Math.hypot(1.2, 1.2), 9);
    expect(rows[0].shifts.map((s) => [s.lower, s.higher].map((v) => Number(v!.toFixed(9))))).toEqual([[-1.2, 1.2], [-1.2, 1.2]]);
  });
  it('a chart with a family of curves moves as a whole', () => {
    const one = charted('0.1'), d: MethodDraft = { ...one, tables: [{ ...one.tables[0], twoWay: true, z: { ...emptyAxis(), name: 'other side', unit: 'm' }, points: '0, 0, 1\n0, 10, 1\n8, 0, 3\n8, 10, 3' }], steps: [{ ...one.steps[0], expression: 'k(a, b)*a*b' }] }, r = resultRanges(d, { a: m(3), b: m(4) }, chartDoubts(d))!;
    // Half way between the curves the factor is 2, so 24, and 0.1 more or less on it is 1.2.
    expect(r[0].value).toBeCloseTo(24, 9); expect(r[0].shifts.map((s) => [s.lower, s.higher].map((v) => Number(v!.toFixed(9))))).toEqual([[-1.2, 1.2]]);
  });
  it('are not known when the method fails at one end, and a chart without a number is left out', () => {
    expect(resultRanges(charted(), { a: m(9.9), b: m(4) }, [{ kind: 'input', id: 'a', name: 'a', by: 0.3, unit: 'm' }])![0]).toMatchObject({ around: null, shifts: [{ higher: null }] });
    expect(chartDoubts(charted())).toEqual([]);
    expect(resultRanges(charted(), { a: m(99), b: m(4) }, [])).toBeNull();
  });
});

describe('published river training calculations', () => {
  it('stay apart from the assignment, which is still empty', () => { expect(RIVER_TRAINING_METHODOLOGY).toMatchObject({ status: 'awaiting-reference', parameters: [], steps: [] }); expect(REFERENCE_CASES).toEqual([]); expect(publishedSuites.every((s) => s.method.status === 'under-review')).toBe(true); expect(PUBLISHED.every((p) => isPublished(p()))).toBe(true); });
  it('CWC handbook 2012, §5.7: every printed answer of the boulder spur is reproduced', () => { const [s] = publishedSuites, r = verifyCase(s.method, s.cases[0]); expect(r.comparisons.filter((c) => !c.passed)).toEqual([]); expect(r.comparisons).toHaveLength(16); expect(r.outcome).toBe('passed'); });
  it('CWC handbook 2012, §4.6: every printed answer of the bank revetment is reproduced', () => { const s = publishedSuites[1], r = verifyCase(s.method, s.cases[0]); expect(r.comparisons).toHaveLength(10); expect(summarise([r]).verified).toBe(true); });
  it('the remaining differences are the rounding of the handbook itself', () => {
    // With K = 0.447 and f = 0.96, as the handbook goes on, its own digits come out.
    expect((0.02323 * 2.65 * 3 ** 6) / (0.447 * 1.65 ** 3)).toBeCloseTo(22.349, 3);
    const D = 0.473 * (20000 / 0.96) ** (1 / 3);
    expect(Math.floor(D * 1000) / 1000).toBe(13.015);
    expect(1.5 * (1.5 * 13.015 - 4)).toBeCloseTo(23.285, 2);
    expect(1.5 * (2 * 13.015 - 4)).toBeCloseTo(33.045, 3);
  });
  it('a flood level below low water stops the calculation, and a thin layer is pointed out', () => {
    const { method, cases } = publishedSuites[0], given = cases[0].inputs;
    expect(runCalculation(method, { ...given, HFL: m(95) })).toMatchObject({ status: 'failed', failure: { code: 'condition' } });
    expect(runCalculation(method, { ...given, t1: m(0.1) }).issues.map((i) => i.code)).toContain('CONDITION_NOT_MET');
    expect(runCalculation(method, { ...given, theta: { value: 35, unit: '°' } })).toMatchObject({ status: 'failed', failure: { code: 'math' } });
    expect(runCalculation(method, { ...given, kn: { value: 3, unit: '1' } }).status).toBe('invalid-input');
  });
});
