import { describe, expect, it } from 'vitest';
import { compileDraft } from './draft';
import { MethodologyDefinitionError, checkDefinition, runCalculation } from './engine';
import { evaluate, parseExpression, unitHint, type Node } from './expression';
import { LookupError, type LookupTable } from './lookup';
import { PUBLISHED } from './published';
import { buildReport } from './report';
import { createScenario } from './scenario';
import type { MethodologyDefinition } from './types';
import { verifyCase } from './verification';

/** Numbers from a fixed sequence, so that a failure can be repeated. */
const sequence = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };

describe('the formula reader against 5000 formulas made at random', () => {
  /** Writes a tree with only the brackets that ordinary algebra needs, and works out its value apart from the reader. */
  const RANK: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 };
  type Tree = number | string | { op: string; a: Tree; b: Tree } | { neg: Tree } | { f: 'sqrt' | 'abs' | 'max'; x: Tree[] };
  const NAMES: Record<string, number> = { a: 1.7, b: -0.4, Q_2: 12.5, x1: 3 };
  const make = (r: () => number, depth: number): Tree => {
    const k = r();
    if (depth === 0 || k < 0.2) return r() < 0.5 ? Math.round(r() * 1000) / 100 : Object.keys(NAMES)[Math.floor(r() * 4)];
    if (k < 0.3) return { neg: make(r, depth - 1) };
    if (k < 0.4) return { f: (['sqrt', 'abs'] as const)[Math.floor(r() * 2)], x: [make(r, depth - 1)] };
    if (k < 0.45) return { f: 'max', x: [make(r, depth - 1), make(r, depth - 1)] };
    return { op: '+-*/^'[Math.floor(r() * 5)], a: make(r, depth - 1), b: make(r, depth - 1) };
  };
  const value = (t: Tree): number => {
    if (typeof t === 'number') return t; if (typeof t === 'string') return NAMES[t];
    if ('neg' in t) return -value(t.neg); if ('f' in t) return t.f === 'max' ? Math.max(...t.x.map(value)) : Math[t.f](value(t.x[0]));
    const a = value(t.a), b = value(t.b); return t.op === '+' ? a + b : t.op === '-' ? a - b : t.op === '*' ? a * b : t.op === '/' ? a / b : a ** b;
  };
  /** Rank of the outermost operation: 1 sums, 2 products, 3 a minus sign, 4 powers, 5 everything closed. */
  const rank = (t: Tree) => (typeof t !== 'object' || 'f' in t ? 5 : 'neg' in t ? 3 : RANK[t.op]);
  const write = (t: Tree): string => {
    if (typeof t !== 'object') return String(t);
    if ('neg' in t) return `-${closed(t.neg, 3)}`; if ('f' in t) return `${t.f}(${t.x.map(write).join(', ')})`;
    const p = RANK[t.op];
    // Powers group to the right, the rest to the left.
    return t.op === '^' ? `${closed(t.a, 5)}^${closed(t.b, 3)}` : `${closed(t.a, p)} ${t.op} ${closed(t.b, p + 1)}`;
  };
  const closed = (t: Tree, least: number) => (rank(t) >= least ? write(t) : `(${write(t)})`);
  it('gives the value of algebra every time', () => {
    const r = sequence(20261227); let finite = 0;
    for (let i = 0; i < 5000; i++) {
      const t = make(r, 5), text = write(t), want = value(t), got = evaluate(parseExpression(text), NAMES);
      if (Number.isFinite(want)) finite++;
      if (!(Object.is(got, want) || got === want || Math.abs(got - want) <= 1e-12 * Math.abs(want))) throw new Error(`${text} gave ${got}, not ${want}`);
    }
    expect(finite).toBeGreaterThan(2500);
  });
});

describe('what a formula may not be', () => {
  const chart: LookupTable = { id: 'K', name: 'Chart K', kind: 'chart', x: { name: 'Froude number', unit: '1', log: false }, z: { name: 'depth', unit: 'm', log: false }, y: { name: 'K', unit: '1', log: false }, curves: [], source: { documentId: 'd', locator: 'p. 1' } } as never;
  it.each([['1'.repeat(1001), /1000 characters/], ['K(1)', /table K takes 2 values/], ['(1 2', /Expected "\)" before "2"/], ['sqrt(1, 2)', /takes 1 value\./], [') + 1', /out of place/], ['if(1, 2)', /takes 3 values/]])('refuses %.20s', (s, why) => expect(() => parseExpression(s, { K: 2 })).toThrow(why));
  const units = { V: 'm/s', D: 'm', L: 'mm', F: '1', a: '1' } as const;
  const hint = (s: string, r: Parameters<typeof unitHint>[2] = '1') => unitHint(parseExpression(s, { K: 2 }), units, r, { K: chart });
  it('says when a chart is entered with the wrong quantity or the wrong unit', () => {
    expect(hint('K(F, D)')).toBeNull();
    expect(hint('K(D, D)')).toMatch(/Chart K is entered with m, but its Froude number is in no unit/);
    expect(hint('K(F, V)')).toMatch(/but its depth is in m/);
    expect(hint('K(F, L)')).toMatch(/Chart K expects depth in m, but L is in mm/);
  });
  it('says when a power varies or a choice mixes units', () => {
    expect(hint('D^a', 'm')).toMatch(/power that varies/); expect(hint('min(D, V)', 'm')).toMatch(/min mixes m with other units/); expect(hint('if(F > 1, D, V)', 'm')).toMatch(/if mixes/);
    expect([hint('abs(-D)', 'm'), hint('max(D, 2 * D)', 'm'), hint('if(V > V, D, D)', 'm'), hint('ceil(D)', 'm')]).toEqual([null, null, null, null]);
  });
  it('an unknown name has no value, rather than a zero', () => expect(Number.isFinite(evaluate({ t: 'id', name: 'nobody' } as Node, {}))).toBe(false));
});

describe('a method that is not whole', () => {
  const good = compileDraft(PUBLISHED[0]()).method!, src = good.steps[0].source;
  const curve = { id: 'S', title: 'List', equation: 'S = x', uses: ['Q'], source: src, along: { symbol: 'x', name: 'x', unit: 'm' as const }, unit: 'm' as const, points: () => [{ x: 0, y: 0 }] };
  const broken: Array<[string, (m: MethodologyDefinition) => Partial<MethodologyDefinition>, RegExp]> = [
    ['no reference', () => ({ reference: null } as never), /reference document is required/], ['no steps', () => ({ steps: [] }), /at least one step/],
    ['a step twice', (m) => ({ steps: [...m.steps, m.steps[0]] }), /defined twice/], ['no equation text', (m) => ({ steps: m.steps.map((s, i) => (i ? s : { ...s, equation: ' ' })) }), /no equation text/],
    ['a step out of order', (m) => ({ steps: m.steps.toReversed() }), /before it is known/], ['another document', (m) => ({ steps: m.steps.map((s) => ({ ...s, source: { ...s.source, documentId: 'x' } })) }), /unknown document/],
    ['no page', (m) => ({ parameters: m.parameters.map((p) => ({ ...p, source: { ...p.source, locator: '' } })) }), /no page, equation or table number/],
    ['a condition named like a step', (m) => ({ conditions: [{ ...m.conditions![0], id: m.steps[0].id }] }), /has the name of a step/], ['an empty condition', (m) => ({ conditions: [{ ...m.conditions![0], uses: [] }] }), /uses no value/],
    ['an unknown value in a condition', (m) => ({ conditions: [{ ...m.conditions![0], uses: ['zz'] }] }), /which is not known/], ['a list without text', () => ({ curves: [{ ...curve, equation: '' }] }), /list "S" has no equation text/],
    ['an unknown value in a list', () => ({ curves: [{ ...curve, uses: ['zz'] }] }), /list "S" uses "zz"/], ['steps while awaiting', () => ({ status: 'awaiting-reference' }), /awaiting its reference cannot contain/],
  ];
  it.each(broken)('is refused: %s', (_, change, why) => { const m = { ...good, ...change(good) }; expect(() => checkDefinition(m)).toThrow(MethodologyDefinitionError); expect(() => checkDefinition(m)).toThrow(why); expect(() => runCalculation(m, {})).toThrow(why); });

  const inputs = compileDraft(PUBLISHED[0]()).cases[0].inputs;
  const first = (evaluate: () => number) => runCalculation({ ...good, steps: good.steps.map((s, i) => (i === 5 ? { ...s, evaluate } : s)) }, inputs);
  const failure = (r: ReturnType<typeof runCalculation>) => (r.status === 'failed' ? [r.failure.code, r.failure.message] : r.status);
  it('stops at the step that fails, says why, and keeps the trace up to there', () => {
    const r = first(() => { throw new LookupError('Outside chart 3.'); });
    expect(failure(r)).toEqual(['outside-table', 'Outside chart 3.']); expect(r.trace).toHaveLength(5);
    expect(failure(first(() => { throw new RangeError('No root.'); }))).toEqual(['no-solution', 'No root.']);
    expect(failure(first(() => { throw new Error('Read "x" without declaring it.'); }))).toEqual(['definition', 'Read "x" without declaring it.']);
    expect(failure(first(() => { throw 'odd'; }))).toEqual(['definition', 'The step could not be calculated.']);
    expect(failure(first(() => 1 / 0))[0]).toBe('math');
  });
  it('stops when a condition or a list cannot be worked out', () => {
    const c = good.conditions![0], bad = (e: unknown) => runCalculation({ ...good, conditions: [{ ...c, holds: () => { throw e; } }] }, inputs);
    expect([failure(bad(new LookupError('Outside.'))), failure(bad(1))]).toEqual([['outside-table', 'Outside.'], ['math', 'The condition could not be checked.']]);
    const list = (points: () => Array<{ x: number; y: number }>) => failure(runCalculation({ ...good, curves: [{ ...curve, points }] }, inputs));
    expect(list(() => { throw new LookupError('Outside.'); })).toEqual(['outside-table', 'Outside.']); expect(list(() => { throw new RangeError('None.'); })).toEqual(['no-solution', 'None.']); expect(list(() => { throw 1; })[1]).toBe('The list could not be calculated.');
    expect(list(() => [{ x: 0, y: NaN }])).toEqual(['math', 'The list holds a value that is not a finite number.']);
  });
  it('a report says what was not done as plainly as what was, and lets no text of the user break it', () => {
    const scenario = { ...createScenario('One | two <b>', 'c1', '2026-12-27T00:00:00Z'), notes: '<script>x</script>', data: [{ id: 'd', name: 'Width', value: '40', unit: 'm' as const, source: 'Survey' }] } as never;
    const report = (m: MethodologyDefinition, result: ReturnType<typeof runCalculation>) => buildReport({ scenario, methodology: m, result, verification: compileDraft(PUBLISHED[0]()).cases.map((c) => verifyCase(good, c)), dataChangedAt: 'now', appVersion: '1', attribution: 'Student work' });
    const done = report(good, runCalculation({ ...good, curves: [curve] }, inputs));
    expect(done).toContain('still under review'); expect(done).toContain('### Conditions'); expect(done).toContain('### List'); expect(done).toContain('One \\| two &lt;b>'); expect(done).not.toContain('<script>');
    expect(report(good, runCalculation(good, {}))).toContain('Not performed. The inputs need correction.');
    expect(report(good, first(() => NaN))).toContain('Stopped at step');
    const waiting = { ...good, status: 'awaiting-reference', parameters: [], steps: [], conditions: [], reference: null } as never as MethodologyDefinition;
    expect(report(waiting, runCalculation(waiting, {}))).toContain('Not supplied');
  });
});
