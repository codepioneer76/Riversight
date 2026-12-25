import { describe, expect, it } from 'vitest';
import { compileDraft, diffDrafts, emptyAxis, exportDraft, fingerprint, importDraft, orderSteps, practiceDraft, readPoints, type DraftStep, type DraftTable, type MethodDraft } from './draft';
import { runCalculation } from './engine';
import { bisect } from './iteration';
import { LookupError, calibrate, checkTable, makeLookup, type LookupTable } from './lookup';
import { compareRuns, makeRun, readRun, repeatRun, verificationRows } from './runs';
import { verifyCase } from './verification';

// Plain arithmetic throughout. None of these numbers comes from river engineering.
const axis = (name: string, log = false) => ({ name, unit: '1' as const, log });
const table = (c: Partial<LookupTable>): LookupTable => ({ id: 't', name: 'Test table', source: { documentId: 'd', locator: 'Table 1' }, kind: 'table', x: axis('x'), y: axis('y'), z: null, uncertainty: '', points: [{ z: null, x: 0, y: 0 }, { z: null, x: 10, y: 20 }, { z: null, x: 20, y: 60 }], ...c });

describe('lookup', () => {
  it('gives printed values exactly and a straight line between them', () => { const f = makeLookup(table({})); expect([0, 10, 20, 5, 15].map((x) => f(x))).toEqual([0, 20, 60, 10, 40]); });
  it('never extrapolates', () => { const f = makeLookup(table({})); for (const x of [-0.001, 20.001, NaN, Infinity]) expect(() => f(x)).toThrow(LookupError); expect(() => f(25)).toThrow(/outside the printed range, 0 to 20/); });
  it('points may be given in any order', () => expect(makeLookup(table({ points: table({}).points.toReversed() }))(15)).toBe(40));
  it('a power law is exact on logarithmic axes', () => { const f = makeLookup(table({ x: axis('x', true), y: axis('y', true), points: [1, 10, 100].map((x) => ({ z: null, x, y: 3 * x ** 1.7 })) })); for (const x of [2, 37, 99]) expect(f(x)).toBeCloseTo(3 * x ** 1.7, 9); });
  it('reads between two curves of a family', () => {
    const f = makeLookup(table({ z: axis('z'), points: [1, 2, 4].flatMap((z) => [0, 10].map((x) => ({ z, x, y: z * x }))) }));
    expect([f(5, 1), f(5, 3), f(10, 2)]).toEqual([5, 15, 20]);
    expect(() => f(5, 5)).toThrow(/z = 5 is outside/);
    expect(() => f(11, 1)).toThrow(/on the curve z = 1/);
  });
  it('faults in a table are found before it is used', () => {
    expect(checkTable(table({ points: [{ z: null, x: 1, y: 1 }] }))[0]).toMatch(/at least two points/);
    expect(checkTable(table({ points: [{ z: null, x: 1, y: 1 }, { z: null, x: 1, y: 2 }] }))[0]).toMatch(/same x/);
    expect(checkTable(table({ x: axis('x', true) }))[0]).toMatch(/logarithmic/);
    expect(checkTable(table({ kind: 'chart' }))[0]).toMatch(/how far/);
    expect(checkTable(table({ z: axis('z') }))[0]).toMatch(/two curves/);
  });
});

describe('marking a picture of a chart', () => {
  const X = { a: { x: 100, y: 500 }, b: { x: 600, y: 500 }, va: 0, vb: 50, log: false }, Y = { a: { x: 100, y: 500 }, b: { x: 100, y: 100 }, va: 1, vb: 10_000, log: true };
  it('turns pixels into values on straight and logarithmic axes', () => {
    const c = calibrate(X, Y); if (!c.ok) throw new Error(c.error);
    const p = c.read({ x: 350, y: 300 });
    expect(p.x).toBeCloseTo(25, 9); expect(p.y).toBeCloseTo(100, 6);
    expect(c.perPixel({ x: 350, y: 300 }).x).toBeCloseTo(0.1, 9);
  });
  it('allows for a tilted scan', () => {
    const turn = ({ x, y }: { x: number; y: number }) => { const a = 0.1; return { x: x * Math.cos(a) - y * Math.sin(a) + 40, y: x * Math.sin(a) + y * Math.cos(a) }; };
    const c = calibrate({ ...X, a: turn(X.a), b: turn(X.b) }, { ...Y, a: turn(Y.a), b: turn(Y.b) }); if (!c.ok) throw new Error(c.error);
    const p = c.read(turn({ x: 350, y: 300 }));
    expect(p.x).toBeCloseTo(25, 6); expect(p.y).toBeCloseTo(100, 4);
  });
  it('refuses marks that cannot define the axes', () => { expect(calibrate(X, { ...X }).ok).toBe(false); expect(calibrate(X, { ...Y, va: 0 }).ok).toBe(false); expect(calibrate(X, { ...Y, vb: 1 }).ok).toBe(false); expect(calibrate({ ...X, b: { x: 101, y: 500 } }, Y).ok).toBe(false); });
});

const K: DraftTable = { key: 'k', id: 'K', name: 'Made-up factor', locator: 'Practice table', kind: 'table', x: { ...emptyAxis(), name: 'a/b' }, y: { ...emptyAxis(), name: 'K' }, z: emptyAxis(), twoWay: false, points: '0, 1\n1, 3\n', uncertainty: '' };
const step = (c: Partial<DraftStep>): DraftStep => ({ key: 'x', id: 'x', name: 'X', unit: 'm', locator: 'p', equation: 'as printed', expression: '1', solve: null, ...c });
const base = practiceDraft('m', '2026-12-25');
const withTable: MethodDraft = { ...base, tables: [K], steps: [...base.steps, step({ key: 'e', id: 'e', expression: 'K(a/b) * a' })], conditions: [{ key: 'c', title: 'Slender enough', locator: 'p. 2', expression: 'a/b <= 0.5', severity: 'warn' }] };
const run = (d: MethodDraft, a: number, b: number) => { const { method, problems } = compileDraft(d); if (!method) throw new Error(problems.map((p) => p.message).join()); return runCalculation(method, { a: { value: a, unit: 'm' }, b: { value: b, unit: 'm' } }); };
const errors = (d: MethodDraft) => compileDraft(d).problems.filter((p) => p.level === 'error').map((p) => `${p.where}: ${p.message}`).join('\n');

describe('tables in a method', () => {
  it('are read like functions, and the trace shows what was read', () => {
    const r = run(withTable, 1, 4);
    expect(r.status === 'completed' && r.outputs.e.value).toBeCloseTo(1.5, 12);
    expect(r.trace.at(-1)!.lookups).toEqual([{ table: 'K', name: 'Made-up factor', kind: 'table', locator: 'Practice table', x: 0.25, z: null, y: 1.5 }]);
  });
  it('stop the calculation outside the printed range', () => { const r = run({ ...withTable, conditions: [] }, 5, 4); expect(r).toMatchObject({ status: 'failed', failure: { stepId: 'e', code: 'outside-table' } }); });
  it('work inside an iteration, and a chart marks its result as read from one', () => {
    const chart: DraftTable = { ...K, kind: 'chart', uncertainty: 'about 2%' };
    const d = { ...withTable, tables: [chart], conditions: [], steps: [step({ id: 'r', unit: '1', expression: 'K(r) - 2', solve: { low: '0', high: '1', tolerance: '1e-9' } })], cases: [] }, r = run(d, 1, 1);
    expect(r.trace[0].result.value).toBeCloseTo(0.5, 8);
    expect(r.trace[0].readFromChart).toEqual({ uncertainty: 'about 2%' });
    expect(r.trace[0].lookups).toHaveLength(1);
  });
  it('problems are named', () => {
    expect(errors({ ...withTable, tables: [{ ...K, points: '1, 2\nx, 3' }] })).toMatch(/Table K: Line 2 needs 2 numbers/);
    expect(errors({ ...withTable, tables: [{ ...K, id: 'a' }] })).toMatch(/used twice/);
    expect(errors({ ...withTable, tables: [] })).toMatch(/"K" is not a function or a table/);
    expect(errors({ ...withTable, tables: [{ ...K, twoWay: true, z: { ...emptyAxis(), name: 'z' }, points: '1 0 1\n1 1 2\n2 0 1\n2 1 3' }] })).toMatch(/K takes 2 values/);
    expect(readPoints('1; 2\t3\n\n4 5 6', true).points).toEqual([{ z: 1, x: 2, y: 3 }, { z: 4, x: 5, y: 6 }]);
  });
  it('a wrong unit for an entry is pointed out', () => expect(compileDraft({ ...withTable, tables: [{ ...K, x: { ...K.x, unit: 'm' } }] }).problems.some((p) => p.level === 'hint' && /entered with no unit/.test(p.message))).toBe(true));
});

describe('conditions', () => {
  it('warn or stop as the source requires', () => {
    expect(run(withTable, 1, 4).status).toBe('completed');
    const r = run(withTable, 3, 4);
    expect(r.issues).toMatchObject([{ severity: 'warning', code: 'CONDITION_NOT_MET', message: 'Slender enough: a/b <= 0.5 is not met (p. 2).' }]);
    const s = run({ ...withTable, conditions: [{ ...withTable.conditions[0], severity: 'stop' }] }, 3, 4);
    expect(s).toMatchObject({ status: 'failed', trace: [], failure: { code: 'condition' } });
  });
  it('on a result are checked as soon as it is known', () => { const s = run({ ...withTable, conditions: [{ ...withTable.conditions[0], expression: 'A < 5', severity: 'stop' }] }, 3, 4); expect(s.trace.map((t) => t.stepId)).toEqual(['A']); });
  it('must be comparisons of known values', () => { const c = withTable.conditions[0]; expect(errors({ ...withTable, conditions: [{ ...c, expression: 'a + b' }] })).toMatch(/Write a comparison/); expect(errors({ ...withTable, conditions: [{ ...c, expression: 'q > 1' }] })).toMatch(/q is not an input/); expect(errors({ ...withTable, conditions: [{ ...c, locator: '' }] })).toMatch(/page or clause/); });
});

describe('numerical faults', () => {
  it('are named by kind', () => {
    const one = (c: Partial<DraftStep>) => run({ ...base, cases: [], steps: [step(c)] }, 1, 1);
    expect(one({ expression: 'a/(a - b)' })).toMatchObject({ failure: { code: 'math' } });
    expect(one({ expression: 'x + 5', solve: { low: '0', high: '1', tolerance: '0.1' } })).toMatchObject({ failure: { code: 'no-solution' } });
    expect(() => bisect((x) => Math.log(x), -1, 2, { tolerance: 0.1, maxIterations: 9 })).toThrow(/no value at -1/);
  });
});

describe('order and versions', () => {
  it('puts equations in a workable order and names a circle', () => {
    const d = { ...base, steps: [base.steps[2], base.steps[1], base.steps[0]] }, r = orderSteps(d);
    expect(r.ok && r.steps.map((s) => s.id)).toEqual(['d', 'A', 's']);
    expect(r.ok && compileDraft({ ...d, steps: r.steps }).method).toBeTruthy();
    expect(orderSteps({ ...base, steps: [step({ key: '1', id: 'p', expression: 'q' }), step({ key: '2', id: 'q', expression: 'p' })] })).toEqual({ ok: false, circle: ['p', 'q'] });
  });
  it('a fingerprint follows what decides the results, and nothing else', () => {
    expect(fingerprint({ ...base, title: 'Other', updatedAt: 'x', cases: [] })).toBe(fingerprint(base));
    expect(fingerprint({ ...withTable, tables: [{ ...K, points: '0 1\n1   3' }] })).toBe(fingerprint(withTable));
    expect(fingerprint({ ...withTable, tables: [{ ...K, points: '0, 1\n1, 3.01\n' }] })).not.toBe(fingerprint(withTable));
  });
  it('says what changed', () => {
    expect(diffDrafts(base, withTable)).toEqual(['Equation for e added.', 'Table K added.', 'Condition Slender enough added.']);
    expect(diffDrafts(base, { ...base, steps: base.steps.map((s) => (s.id === 'A' ? { ...s, expression: 'b*a' } : s)) })).toEqual(['Equation for A changed.']);
    expect(diffDrafts(base, base)).toEqual([]);
  });
  it('tables and conditions survive a file', () => { const r = importDraft(exportDraft(withTable)); expect(r.ok && r.draft).toEqual(withTable); });
});

describe('saved runs', () => {
  const make = (a: string, method = withTable) => makeRun({ id: a, name: `Run ${a}`, at: '2026-12-25', appVersion: 't', caseId: 'c', caseName: 'C', method, inputs: { a: { value: a, unit: 'cm' }, b: { value: '4', unit: 'm' } } })!;
  it('repeat exactly after a trip through storage', () => {
    const r = readRun(JSON.parse(JSON.stringify(make('100'))))!;
    expect(r).toEqual(make('100'));
    expect(repeatRun(r)).toMatchObject({ same: true, differences: [] });
  });
  it('show a stored number that was altered', () => { const r = make('100'); r.outputs[0].value += 1e-12; expect(repeatRun(r).differences[0]).toMatch(/^A was/); });
  it('keep their own copy of the method', () => { const d = structuredClone(withTable), r = make('100', d); d.steps[0].expression = 'a+b'; expect(repeatRun(r).same).toBe(true); });
  it('line up side by side, a failed one included', () => {
    const rows = compareRuns([make('100'), make('200'), make('900')]);
    expect(rows.find((r) => r.id === 'a')).toMatchObject({ unit: 'cm', kind: 'input', values: [100, 200, 900] });
    expect(rows.find((r) => r.id === 'e')!.values).toEqual([1.5, 4, null]);
    expect(make('900').status).toBe('failed');
  });
  it('a verification file lists every published answer with both errors', () => {
    const { method, cases } = compileDraft(base), rows = verificationRows([verifyCase(method!, cases[0])]);
    expect(rows).toHaveLength(4);
    expect(rows[1].slice(3, 11)).toEqual(['passed', 'A', 12, 12, 'm²', 0, 0, 'yes']);
  });
});
