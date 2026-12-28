/** Attempts to make something wrong look verified. Each of these once worked, or is close to one that did. */
import { describe, expect, it } from 'vitest';
import { PUBLISHED, bisect, compareExtractions, compileDraft, halfDigit, practiceDraft, runCalculation, scrutinise, solveTogether, verificationDocument, verifyCase, type DraftExpected, type MethodDraft } from '@/lib/river-training';

const NOW = '2026-12-27T10:00:00.000Z';
const change = (f: (d: MethodDraft) => void): MethodDraft => { const d = practiceDraft('p', NOW); f(d); return d; };
const answer = (id: string, value: string, over: Partial<DraftExpected> = {}): DraftExpected => ({ id, value, unit: 'm²', tolerance: '0.001', relative: false, reason: 'Exact', ...over });
const near = (low: number, high: number) => ({ low, high, tolerance: 1e-9 });
const o = { tolerance: 1e-6, maxIterations: 200 };

describe('a solution is a place where the expression is zero', () => {
  it('and not a pole, where the sign changes without a zero', () => expect(() => bisect((x) => 1 / (x - 3), 0, 10, o)).toThrow(/jumps past zero near 3/));
  it('nor a jump', () => expect(() => bisect((x) => (x < Math.PI ? -1 : 1), 0, 10, o)).toThrow(/without ever being zero/));
  it('is still found beside a pole', () => expect(bisect((x) => (x - 6) / (x - 3), 0, 10, o).value).toBeCloseTo(6, 5));
  it('and steep or flat roots are roots', () => { expect(bisect((x) => Math.cbrt(x - 2) * 1e6, 0, 10, o).value).toBeCloseTo(2, 5); expect(bisect((x) => (x - 2) ** 3, 0, 10, o).value).toBeCloseTo(2, 5); expect(bisect((x) => Math.exp(50 * x) - Math.exp(100), 0, 10, o).value).toBeCloseTo(2, 5); });
});

describe('the program never chooses between solutions', () => {
  it.each([[3, (x: number) => (x - 1) * (x - 2) * (x - 4)], [2, (x: number) => (x - 1) * (x - 2)], ['a whole range of', (x: number) => Math.max(0, x - 5)], ['a zero at the bound and', (x: number) => x * (x - 5)]])('%s solutions stop a calculation with one unknown', (_, f) => expect(() => bisect(f, 0, 10, o)).toThrow(/More than one solution/));
  it('small solutions near the lower bound count too', () => expect(() => bisect((x) => (x - 0.02) * (x - 0.3) * (x - 500), 0, 1000, o)).toThrow(/More than one solution/));
  it('and so do two unknowns, wherever the second solution lies', () => {
    expect(() => solveTogether([(x) => x[0] - x[1], (x) => (x[0] - 5) * (x[0] - 9800)], [near(0, 1e4), near(0, 1e4)])).toThrow(/More than one/);
    // A second solution that shows only within a fortieth of the bounds is found at every place. The first version of this search missed it at 3 of the 29.
    for (let c = 0.6; c < 0.99; c += 0.0137) expect(() => solveTogether([(x) => x[0] - x[1], (x) => (x[0] - 0.5) * (1 - 1.5 * Math.exp(-(((x[0] - c) / 0.02) ** 2)))], [near(0, 1), near(0, 1)])).toThrow(/More than one/);
  });
});

describe('two readings that differ are never called equal', () => {
  const find = (a: string, b: string, min = '0') => {
    const [x, y] = [a, b].map((f) => change((d) => { d.parameters.forEach((p) => { p.min = min; }); d.steps[0].expression = f; }));
    const i = compareExtractions({ id: 'e', title: 't', readerA: 'A', readerB: 'B', a: x, b: y, links: [], resolutions: {}, createdAt: NOW, updatedAt: NOW }).find((k) => k.kind === 'step' && k.label.startsWith('A,'))!;
    return { status: i.status, note: i.fields.find((f) => f.name === 'Formula')!.note ?? '' };
  };
  it.each([
    ['a limit far away', 'if(a > 5000, a*b*2, a*b)', 'a*b'], ['a narrow window', 'if(a > 7, if(a < 7.01, 0, a*b), a*b)', 'a*b'], ['below against up to', 'if(a < 10, a*b, 2*a*b)', 'if(a <= 10, a*b, 2*a*b)'],
    ['a cap that is rarely reached', 'min(a*b, 1e6)', 'a*b'], ['a limit on a ratio', 'if(a/b > 5000, 0, a*b)', 'a*b'], ['no value on one side', 'sqrt(a - 5)^2*b + 5*b', 'a*b'],
  ])('%s', (_, a, b) => expect(find(a, b)).toMatchObject({ status: 'differs', note: expect.stringMatching(/^With a = /) }));
  it('a sign that shows only below zero, where nothing forbids that', () => { expect(find('abs(a)*b', 'a*b', '').status).toBe('differs'); expect(find('abs(a)*b', 'a*b').status).not.toBe('differs'); });
  it('and equal ones with limits still agree', () => expect(find('if(a > 5000, a*b*2, a*b)', 'if(a <= 5000, b*a, 2*a*b)')).toMatchObject({ status: 'agree', note: expect.stringContaining('both sides of every limit') }));
  it('a branch that cannot be reached is left to a person', () => expect(find('if(a < -1, 0, a*b)', 'if(a < -2, 0, a*b)').note).toMatch(/could not be reached/));
});

describe('an example in the wrong unit', () => {
  const d = change((x) => { x.cases[0].expected = [answer('A', '12', { unit: 's' })]; });
  it('is named as a mistake and does not stop the page', () => { const c = compileDraft(d); expect(c.method).not.toBeNull(); expect(c.cases).toEqual([]); expect(c.problems.map((p) => p.message).join()).toContain('is in s, but the method gives A in m²'); });
  it('fails, should it ever get through', () => { const c = compileDraft(practiceDraft('p', NOW)); expect(verifyCase(c.method!, { ...c.cases[0], expected: [{ resultId: 'A', value: 12, unit: 's', tolerance: { absolute: 1 }, toleranceReason: 'x' }] })).toMatchObject({ outcome: 'failed', comparisons: [{ actual: null, passed: false }] }); });
});

describe('how much the examples prove', () => {
  it('half of the last printed digit', () => expect(['1.36', '0.900', '20000', '1.2e3', '-0.5', '12.'].map(halfDigit)).toEqual([expect.closeTo(0.005, 12), expect.closeTo(0.0005, 12), 0.5, expect.closeTo(50, 9), expect.closeTo(0.05, 12), 0.5]));
  it('the published examples catch every single mistake that was tried', () => { for (const make of PUBLISHED) { const s = scrutinise(make())!; expect(s.slips.length).toBeGreaterThan(60); expect(s.slips.filter((x) => !x.caught)).toEqual([]); expect([s.fixed, s.idle, s.unreached, s.results.filter((r) => r.cover === 'untested')]).toEqual([[], [], [], []]); } });
  it('says nothing while an example fails or is missing', () => { expect(scrutinise(change((d) => { d.cases = []; }))).toBeNull(); expect(scrutinise(change((d) => { d.cases[0].expected[0].value = '13'; }))).toBeNull(); });
  it('finds an answer that was typed in instead of calculated', () => {
    const s = scrutinise(change((d) => { d.steps[0].expression = '12.25 + 0*a*b'; d.cases[0].expected = [answer('A', '12.25')]; d.cases[0].inputs = { a: { value: '3.5', unit: 'm' }, b: { value: '3.5', unit: 'm' } }; }))!;
    expect(s.fixed.join()).toMatch(/stays the same when any input changes/); expect(s.fixed.join()).toMatch(/12\.25 in the equation for A equals the printed answer/); expect(s.idle).toEqual(['a', 'b']);
  });
  it('finds a tolerance that lets mistakes through', () => {
    const s = scrutinise(change((d) => { d.cases[0].expected = [answer('A', '12', { tolerance: '50', relative: true, reason: 'Rounding' })]; }))!;
    expect(s.wide).toEqual([{ example: expect.any(String), id: 'A', times: 12, reason: 'Rounding' }]);
    expect(s.results.find((r) => r.id === 'd')!.cover).toBe('untested');
    expect(s.slips.filter((x) => !x.caught).map((x) => x.where)).toContain('Equation for d');
  });
  it('finds a branch that no example leads to', () => {
    const s = scrutinise(change((d) => { d.steps[0].expression = 'if(a > 100, 7*a*b, a*b)'; }))!;
    expect(s.unreached).toEqual(['Equation for A: no example has a case where a > 100 is met.']);
    expect(s.slips.find((x) => x.what.startsWith('7 read as'))!.caught).toBe(false);
  });
  it('is part of the full report', () => {
    const d = change((x) => { x.cases[0].expected = x.cases[0].expected.slice(0, 1); }), c = compileDraft(d), text = JSON.stringify(verificationDocument({ method: c.method!, cases: c.cases, mark: null, producedAt: NOW, appVersion: 't', author: '', scrutiny: scrutinise(d) }).blocks);
    expect(text).toContain('How much the examples prove'); expect(text).toContain('NOT tested'); expect(text).toContain('Mistakes that no example would have caught');
  });
});

it('a pole in a typed-in equation stops the calculation with a reason', () => {
  const d = change((x) => { x.steps[2] = { ...x.steps[2], expression: '1/(s - 3)', solve: { low: '0', high: '10', tolerance: '1e-6' } }; x.cases = []; });
  expect(runCalculation(compileDraft(d).method!, { a: { value: 3, unit: 'm' }, b: { value: 4, unit: 'm' } })).toMatchObject({ status: 'failed', failure: { code: 'no-solution' } });
});
