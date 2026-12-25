import { describe, expect, it } from 'vitest';
import { compileDraft, exportDraft, importDraft, practiceDraft, readDraft, type MethodDraft } from './draft';
import { runCalculation } from './engine';
import { evaluate, namesIn, parseExpression, unitHint } from './expression';
import { verifyCase } from './verification';

const calc = (s: string, v: Record<string, number> = {}) => evaluate(parseExpression(s), v);
const NOW = '2026-12-25T00:00:00Z';

describe('formula language', () => {
  it.each([
    ['1 + 2 * 3', 7], ['(1 + 2) * 3', 9], ['2^3^2', 512], ['-2^2', -4], ['2^-1', 0.5], ['8/4/2', 1], ['7 - 3 - 2', 2], ['1.5e3', 1500], ['sqrt(16) + abs(-3)', 7],
    ['max(1, 5, 3) - min(4, 2)', 3], ['if(2 > 1, 10, 1/0)', 10], ['ln(exp(2))', 2], ['log10(1000)', 3], ['2 × 3 − 1', 5], ['3²', 9], ['cos(π)', -1],
  ])('%s = %s', (s, x) => expect(calc(s)).toBeCloseTo(x, 12));
  it('reads values by name', () => { expect(calc('a*b_2', { a: 3, b_2: 4 })).toBe(12); expect(namesIn(parseExpression('Q/(B*D) + Q'))).toEqual(['Q', 'B', 'D']); });
  it.each([['', /Enter/], ['2 +', /too early/], ['(1', /missing/], ['2a', /every multiplication/], ['a(b)', /not a function/], ['sqrt 4', /brackets/], ['min(1)', /takes 2/], ['a = 2', /cannot be used/], ['a; alert(1)', /cannot be used/], ['x.constructor', /cannot be used/]])('refuses "%s"', (s, why) => expect(() => parseExpression(s)).toThrow(why));
  it('refuses endless nesting', () => expect(() => parseExpression('('.repeat(300) + '1' + ')'.repeat(300))).toThrow(/nested/));
  it('names from JavaScript itself are not functions', () => { expect(() => parseExpression('constructor(1)')).toThrow(/not a function/); expect(() => parseExpression('toString(1)')).toThrow(/not a function/); });
});

describe('unit hints', () => {
  const u = { Q: 'm³/s', A: 'm²', D: 'm', n: 's/m^(1/3)', S: '1' } as const;
  const hint = (s: string, r: Parameters<typeof unitHint>[2]) => unitHint(parseExpression(s), u, r);
  it('accepts consistent equations, including fractional powers', () => { expect(hint('Q/A', 'm/s')).toBeNull(); expect(hint('(1/n)*D^(2/3)*sqrt(S)', 'm/s')).toBeNull(); expect(hint('sqrt(A)', 'm')).toBeNull(); });
  it('explains a mismatch', () => { expect(hint('Q*A', 'm/s')).toMatch(/m\^5·s\^-1/); expect(hint('A + D', 'm')).toMatch(/Adds or compares/); expect(hint('sin(D)', '1')).toMatch(/sin is given/); });
});

describe('typed-in methodology', () => {
  const draft = practiceDraft('d1', NOW);
  it('compiles, runs with a full trace, and reproduces its example', () => {
    const { method, cases, problems } = compileDraft(draft);
    expect(problems).toEqual([]);
    expect(method!.status).toBe('under-review');
    const r = runCalculation(method!, { a: { value: 300, unit: 'cm' }, b: { value: 4, unit: 'm' } });
    expect(r.status === 'completed' && [r.outputs.A.value, r.outputs.d.value]).toEqual([12, 5]);
    expect(r.trace[2].convergence!.converged).toBe(true);
    expect(verifyCase(method!, cases[0]).outcome).toBe('passed');
  });
  it('a wrong published answer fails verification', () => {
    const bad: MethodDraft = { ...draft, cases: [{ ...draft.cases[0], expected: [{ ...draft.cases[0].expected[0], value: '13' }] }] };
    const { method, cases } = compileDraft(bad);
    expect(verifyCase(method!, cases[0]).outcome).toBe('failed');
  });
  const problemsOf = (d: MethodDraft) => compileDraft(d).problems.map((p) => p.message).join(' ');
  it('will not run without sources', () => {
    expect(compileDraft({ ...draft, reference: { title: '', authors: '', edition: '', year: '' } }).method).toBeNull();
    expect(problemsOf({ ...draft, steps: [{ ...draft.steps[0], locator: ' ' }] })).toMatch(/page and equation number/);
    expect(problemsOf({ ...draft, parameters: [{ ...draft.parameters[0], locator: '' }, draft.parameters[1]] })).toMatch(/page, equation or table/);
  });
  it('finds undefined, repeated and forbidden symbols, and values used too early', () => {
    expect(problemsOf({ ...draft, steps: [{ ...draft.steps[0], expression: 'a*c' }] })).toMatch(/c is not an input/);
    expect(problemsOf({ ...draft, steps: [draft.steps[2], draft.steps[0]] })).toMatch(/A is not an input or an earlier result/);
    expect(problemsOf({ ...draft, parameters: [draft.parameters[0], draft.parameters[0]] })).toMatch(/defined twice/);
    expect(problemsOf({ ...draft, parameters: [{ ...draft.parameters[0], id: 'max' }, draft.parameters[1]] })).toMatch(/cannot be a symbol/);
  });
  it('a tolerance must be explained, and a faulty example does not block the method', () => {
    const d = { ...draft, cases: [{ ...draft.cases[0], expected: [{ ...draft.cases[0].expected[0], reason: '' }] }] };
    expect(problemsOf(d)).toMatch(/Explain the tolerance/);
    expect(compileDraft(d).method).not.toBeNull();
    expect(compileDraft(d).cases).toEqual([]);
  });
  it('limits stop impossible inputs', () => {
    const r = runCalculation(compileDraft(draft).method!, { a: { value: -1, unit: 'm' }, b: { value: 4, unit: 'm' } });
    expect(r.status).toBe('invalid-input');
  });
  it('survives export and import, and refuses damaged files', () => {
    const r = importDraft(exportDraft(draft));
    expect(r.ok && r.draft).toEqual(draft);
    expect(importDraft('{').ok).toBe(false);
    expect(importDraft('{"format":"riversight-method","schema":1,"method":{"id":"x"}}').ok).toBe(false);
    expect(readDraft({ ...draft, parameters: [{ unit: 'furlong' }] })!.parameters[0].unit).toBe('1');
  });
});
