import { describe, expect, it } from 'vitest';
import {
  MethodologyDefinitionError, REFERENCE_CASES, RIVER_TRAINING_METHODOLOGY, bisect, checkDefinition, compare, convert, runCalculation,
  summarise, validateInputs, verifyCase, type MethodologyDefinition,
} from '..';
import { SELF_TEST_CASES, SELF_TEST_METHOD } from '../selfTest';

const good = SELF_TEST_CASES[0].inputs;
const m = (change: Partial<MethodologyDefinition>): MethodologyDefinition => ({ ...SELF_TEST_METHOD, ...change });
const [area, square] = SELF_TEST_METHOD.steps;

describe('awaiting methodology', () => {
  it('holds no science and refuses to calculate or verify', () => {
    expect(RIVER_TRAINING_METHODOLOGY).toMatchObject({ status: 'awaiting-reference', reference: null, parameters: [], steps: [] });
    expect(REFERENCE_CASES).toEqual([]);
    expect(runCalculation(RIVER_TRAINING_METHODOLOGY, {}).status).toBe('awaiting-methodology');
    expect(summarise([]).verified).toBe(false);
    const report = verifyCase(RIVER_TRAINING_METHODOLOGY, { ...SELF_TEST_CASES[0], methodologyId: 'river-training-works' });
    expect(report.outcome).toBe('not-run');
    expect(summarise([report]).verified).toBe(false);
  });
  it('rejects steps added without a reference', () => {
    expect(() => checkDefinition(m({ status: 'awaiting-reference' }))).toThrow(MethodologyDefinitionError);
  });
});

describe('units', () => {
  it('uses exact definitions', () => {
    expect(convert(1, 'ft', 'm')).toBe(0.3048);
    expect(convert(1, 'ft³/s', 'm³/s')).toBeCloseTo(0.028316846592, 15);
    expect(convert(1, 'lb/ft³', 'kg/m³')).toBeCloseTo(16.01846337396, 10);
    expect(convert(180, '°', 'rad')).toBe(Math.PI);
  });
  it('round-trips and refuses to mix dimensions', () => {
    expect(convert(convert(123.456, 'm³/s', 'ft³/s'), 'ft³/s', 'm³/s')).toBeCloseTo(123.456, 10);
    expect(() => convert(1, 'm', 's')).toThrow(/Cannot convert/);
  });
});

describe('input validation', () => {
  const codes = (inputs: Parameters<typeof validateInputs>[1]) => validateInputs(SELF_TEST_METHOD, inputs).issues.map((i) => i.code);
  it('reports missing values instead of defaulting them', () => expect(codes({ a: good.a })).toEqual(['MISSING']));
  it('rejects non-numbers, wrong units and unknown inputs', () => {
    expect(codes({ ...good, a: { value: NaN, unit: 'm' } })).toEqual(['NOT_FINITE']);
    expect(codes({ ...good, a: { value: 1, unit: 's' } })).toEqual(['WRONG_UNIT']);
    expect(codes({ ...good, z: { value: 1, unit: 'm' } })).toEqual(['UNKNOWN_INPUT']);
  });
  it('applies exclusive and inclusive boundaries exactly', () => {
    expect(codes({ ...good, a: { value: 0, unit: 'm' } })).toEqual(['OUT_OF_RANGE']);
    expect(codes({ ...good, a: { value: Number.MIN_VALUE, unit: 'm' } })).toEqual([]);
    expect(codes({ ...good, b: { value: 100, unit: 'm' } })).toEqual([]);
    expect(codes({ ...good, b: { value: 100.001, unit: 'm' } })).toEqual(['OUTSIDE_APPLICABILITY']);
  });
  it('checks ranges after converting units', () => expect(codes({ ...good, b: { value: 20000, unit: 'cm' } })).toEqual(['OUTSIDE_APPLICABILITY']));
});

describe('engine', () => {
  it('traces every step and is deterministic', () => {
    const r = runCalculation(SELF_TEST_METHOD, good);
    expect(r).toEqual(runCalculation(SELF_TEST_METHOD, good));
    if (r.status !== 'completed') throw new Error(r.status);
    expect(r.trace.map((t) => t.stepId)).toEqual(['area', 'square']);
    expect(r.trace[0].inputs).toEqual([{ id: 'a', symbol: 'a', value: 2, unit: 'm' }, { id: 'b', symbol: 'b', value: 8, unit: 'm' }]);
    expect(r.trace[1].convergence?.converged).toBe(true);
    expect(r.outputs.s.value).toBeCloseTo(4, 8);
  });
  it('does not calculate with invalid input', () => {
    const r = runCalculation(SELF_TEST_METHOD, {});
    expect(r.status).toBe('invalid-input');
    expect(r.trace).toEqual([]);
  });
  it('stops at a step that reads an undeclared value, is not finite, or does not converge', () => {
    const fail = (evaluate: typeof square.evaluate) => {
      const r = runCalculation(m({ steps: [area, { ...square, evaluate }] }), good);
      if (r.status !== 'failed') throw new Error(r.status);
      expect(r.trace).toHaveLength(1);
      expect(r).not.toHaveProperty('outputs');
      return r.failure.message;
    };
    expect(fail((v) => v.a)).toMatch(/without declaring/);
    expect(fail(() => Infinity)).toMatch(/finite/);
    expect(fail((v) => bisect((x) => x * x - v.A, 0, 17, { tolerance: 1e-12, maxIterations: 3 }))).toMatch(/did not converge/);
  });
  it('rejects untraceable or badly ordered definitions', () => {
    expect(() => checkDefinition(m({ steps: [{ ...area, source: { documentId: 'self-test', locator: ' ' } }] }))).toThrow(/no page/);
    expect(() => checkDefinition(m({ steps: [{ ...area, source: { documentId: 'other', locator: 'p. 1' } }] }))).toThrow(/unknown document/);
    expect(() => checkDefinition(m({ steps: [square, area] }))).toThrow(/before it is known/);
    expect(() => checkDefinition(m({ steps: [area, { ...area, id: 'again' }] }))).toThrow(/defined twice/);
    expect(() => checkDefinition(m({ reference: null }))).toThrow(/reference document/);
  });
});

describe('bisection', () => {
  const o = { tolerance: 1e-10, maxIterations: 100 };
  it('finds a bracketed root, including at a bound', () => {
    expect(bisect((x) => x * x - 2, 0, 2, o).value).toBeCloseTo(Math.SQRT2, 9);
    expect(bisect((x) => x, 0, 1, o).value).toBe(0);
  });
  it('refuses an unbracketed root or bad options', () => {
    expect(() => bisect((x) => x * x + 1, -1, 1, o)).toThrow(/bracketed/);
    expect(() => bisect((x) => x, -1, 1, { tolerance: 0, maxIterations: 5 })).toThrow(/positive tolerance/);
  });
});

describe('verification', () => {
  const e = { resultId: 'x', value: 10, unit: 'm' as const, toleranceReason: 'test' };
  it('passes the self-test case', () => expect(verifyCase(SELF_TEST_METHOD, SELF_TEST_CASES[0]).outcome).toBe('passed'));
  it('fails a wrong expected value and reports both errors', () => {
    const c = { ...SELF_TEST_CASES[0], expected: [{ ...SELF_TEST_CASES[0].expected[0], value: 20 }] };
    const r = verifyCase(SELF_TEST_METHOD, c);
    expect(r.outcome).toBe('failed');
    expect(r.comparisons[0]).toMatchObject({ actual: 16, absoluteError: 4, relativeError: 0.2, passed: false });
  });
  it('requires every tolerance given to hold', () => {
    const actual = { value: 10.05, unit: 'm' as const };
    expect(compare({ ...e, tolerance: { relative: 0.01 } }, actual).passed).toBe(true);
    expect(compare({ ...e, tolerance: { relative: 0.01, absolute: 0.01 } }, actual).passed).toBe(false);
  });
  it('compares across units and treats a missing result as a failure', () => {
    expect(compare({ ...e, tolerance: { absolute: 1e-9 } }, { value: 1000, unit: 'cm' }).passed).toBe(true);
    expect(compare({ ...e, tolerance: { absolute: 1 } }, undefined)).toMatchObject({ actual: null, passed: false });
  });
  it('has no relative error at zero, so only an exact match passes one', () => {
    const zero = { ...e, value: 0, tolerance: { relative: 0.5 } };
    expect(compare(zero, { value: 0.001, unit: 'm' })).toMatchObject({ relativeError: null, passed: false });
    expect(compare(zero, { value: 0, unit: 'm' }).passed).toBe(true);
  });
  it('requires a justified, non-negative tolerance', () => {
    expect(() => compare({ ...e, tolerance: {} }, undefined)).toThrow(/tolerance is required/);
    expect(() => compare({ ...e, tolerance: { absolute: -1 } }, undefined)).toThrow(/negative/);
    expect(() => compare({ ...e, tolerance: { absolute: 1 }, toleranceReason: '' }, undefined)).toThrow(/justified/);
  });
  it('never counts a case with nothing to compare as verified', () => {
    const r = verifyCase(SELF_TEST_METHOD, { ...SELF_TEST_CASES[0], expected: [] });
    expect(r.outcome).toBe('not-run');
  });
});
