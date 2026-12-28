/** What is kept of a calculation: enough for someone else to follow it by hand and to repeat it. */
import { describe, expect, it } from 'vitest';
import { bisect, buildReport, compileDraft, createScenario, fingerprint, makeRun, markOfRun, practiceDraft, repeatRun, runCalculation, runMark, solveTogether, verifyCase, type Quantity } from '@/lib/river-training';

const NOW = '2026-12-27T10:00:00.000Z', draft = practiceDraft('p', NOW), method = compileDraft(draft).method!, inputs: Record<string, Quantity> = { a: { value: 300, unit: 'cm' }, b: { value: 4, unit: 'm' } };

describe('the record of a calculation', () => {
  const r = runCalculation(method, inputs);
  if (r.status !== 'completed') throw new Error(r.status);
  it('keeps each input as it was given and as it was used', () => expect(r.given).toEqual([{ id: 'a', symbol: 'a', name: 'Side a', given: { value: 300, unit: 'cm' }, used: { value: 3, unit: 'm' } }, { id: 'b', symbol: 'b', name: 'Side b', given: { value: 4, unit: 'm' }, used: { value: 4, unit: 'm' } }]));
  it('keeps the whole course of an iteration', () => {
    const c = r.trace.find((t) => t.convergence)!.convergence!;
    expect(c).toMatchObject({ method: 'Bisection', converged: true, most: 200, start: expect.stringMatching(/^Between /), criterion: expect.any(String), tolerance: expect.any(Number) });
    expect(c.path).toHaveLength(c.iterations);
    // The last value tried is the result, and each step halves the distance to the one before.
    expect(c.path.at(-1)!.at[0]).toBe(r.outputs.s.value); expect(c.path.at(-1)!.residual).toBe(c.residual);
    const steps = c.path.slice(1).map((p, i) => Math.abs(p.at[0] - c.path[i].at[0])); steps.slice(1).forEach((s, i) => expect(s / steps[i]).toBeCloseTo(0.5, 6));
  });
  it('and that of several unknowns, down to the solution', () => {
    const { values, convergence: c } = solveTogether([(x) => x[0] * x[1] - 12, (x) => x[0] ** 2 + x[1] ** 2 - 25], [{ low: 0, high: 3.4, tolerance: 1e-9 }, { low: 3.5, high: 10, tolerance: 1e-9 }]);
    expect(c.path.at(-1)!.at).toEqual(values); expect(c.path.map((p) => p.residual).at(-1)).toBeLessThan(1e-9); expect(c.path).toHaveLength(c.iterations); expect(c.start).toMatch(/the first of \d+ places/);
  });
  it('a search that does not converge says how far it came', () => { const { convergence: c } = bisect((x) => x - Math.PI, 0, 10, { tolerance: 1e-12, maxIterations: 5 }); expect(c).toMatchObject({ converged: false, iterations: 5, most: 5 }); expect(c.path).toHaveLength(5); });
});

describe('the repeat mark', () => {
  const mark = (i = inputs, m = fingerprint(draft), v = '2.0.0') => runMark(m, i, v);
  it('is the same for the same calculation, in whatever order the inputs stand', () => expect(mark({ b: inputs.b, a: inputs.a })).toBe(mark()));
  it('changes with an input, its unit, the method and the version', () => expect(new Set([mark(), mark({ ...inputs, a: { value: 301, unit: 'cm' } }), mark({ ...inputs, a: { value: 300, unit: 'm' } }), mark(inputs, fingerprint({ ...draft, steps: draft.steps.slice(0, 2) })), mark(inputs, fingerprint(draft), '2.0.1')]).size).toBe(5));
  it('goes with a saved run, which repeats digit for digit', () => {
    const run = makeRun({ id: 'r', name: 'r', at: NOW, appVersion: '2.0.0', caseId: 'c', caseName: 'c', method: draft, inputs: { a: { value: '300', unit: 'cm' }, b: { value: '4', unit: 'm' } } })!;
    expect(markOfRun(run)).toBe(mark()); expect(repeatRun(run).same).toBe(true);
  });
  it('stands in the report, with inputs as given and as used, and the course of the search', () => {
    const text = buildReport({ scenario: createScenario('s', 'Case', NOW), methodology: method, result: runCalculation(method, inputs), verification: compileDraft(draft).cases.map((c) => verifyCase(method, c)), dataChangedAt: NOW, appVersion: '2.0.0', attribution: '', mark: mark() });
    for (const part of [mark(), '| Side a, a | 300 cm | 3 m |', '| Side b, b | 4 m | the same |', '### Search for s', '| Began | Between ', 'of at most 200']) expect(text).toContain(part);
  });
});
