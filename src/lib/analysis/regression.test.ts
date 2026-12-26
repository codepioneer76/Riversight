import { describe, expect, it } from 'vitest';
import { choleskySolve, evaluate, forecastFrom, train, type ModelInput } from './regression';

/** Repeatable made-up noise. */
const noise = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; }; };
const N = 1500;
/** The target follows the upstream series four steps later. */
function pair() {
  const r = noise(7), up = [5];
  for (let i = 1; i < N; i++) up.push(up[i - 1] + 0.4 * r() - 0.02 * (up[i - 1] - 5));
  const y = up.map((_, i) => 2 + 0.8 * up[Math.max(0, i - 4)]);
  return { y, up, inputs: [{ key: 'own', values: y }, { key: 'up', values: up }] as ModelInput[] };
}

describe('training on a series', () => {
  it('learns a delay between two stations, and beats "no change" on unseen data', () => {
    const { y, inputs } = pair(), t = train(y, inputs, { lags: 6, horizon: 4, from: 0, to: 900 });
    if (!t.ok) throw new Error(t.error);
    const e = evaluate(t.model, y, inputs, { from: 900, to: N });
    expect(e.runs).toBeGreaterThan(500);
    for (const h of [0, 3]) expect(e.byLead[h].mae).toBeLessThan(0.05 * e.reference[h].mae);
    const f = forecastFrom(t.model, y, inputs, 1000)!;
    f.values.forEach((v, h) => expect(v).toBeCloseTo(y[1001 + h], 1));
  });
  it('gains nothing from pure noise, and says so on the test part', () => {
    const r = noise(11), y = Array.from({ length: N }, () => 0).reduce<number[]>((a) => [...a.slice(-0), (a.at(-1) ?? 5) + 0.3 * r()], []), inputs = [{ key: 'own', values: y }], t = train(y, inputs, { lags: 4, horizon: 3, from: 0, to: 900 });
    if (!t.ok) throw new Error(t.error);
    const e = evaluate(t.model, y, inputs, { from: 900, to: N });
    expect(e.byLead[2].mae).toBeGreaterThan(0.93 * e.reference[2].mae);
  });
  it('never sees the test part: changing it changes nothing in the model', () => {
    const { y, up, inputs } = pair(), a = train(y, inputs, { lags: 5, horizon: 3, from: 0, to: 900 });
    const y2 = y.map((v, i) => (i >= 900 ? 99 : v)), up2 = up.map((v, i) => (i >= 900 ? -99 : v)), b = train(y2, [{ key: 'own', values: y2 }, { key: 'up', values: up2 }], { lags: 5, horizon: 3, from: 0, to: 900 });
    expect(a.ok && b.ok && b.model).toEqual(a.ok && a.model);
    if (a.ok) { expect(a.fit.to).toBe(a.check.from); expect(a.check.to).toBe(900); }
  });
  it('passes over missing readings instead of filling them', () => {
    const { y, inputs } = pair(), holes = y.map((v, i) => (i % 97 === 0 ? NaN : v)), t = train(holes, [{ key: 'own', values: holes }, inputs[1]], { lags: 4, horizon: 3, from: 0, to: 900 });
    if (!t.ok) throw new Error(t.error);
    expect(t.skipped).toBeGreaterThan(0);
    expect(t.model.weights.flat().every(Number.isFinite)).toBe(true);
    expect(forecastFrom(t.model, holes, [{ key: 'own', values: holes }, inputs[1]], 97 * 5 + 1)).toBeNull();
  });
  it('says when an input is outside what training showed', () => {
    const { y, up, inputs } = pair(), t = train(y, inputs, { lags: 4, horizon: 3, from: 0, to: 900 });
    if (!t.ok) throw new Error(t.error);
    expect(forecastFrom(t.model, y, inputs, 950)!.unseen).toEqual([]);
    const flood = up.map((v, i) => (i >= 948 ? v + 50 : v));
    expect(forecastFrom(t.model, y, [inputs[0], { key: 'up', values: flood }], 950)!.unseen).toEqual(['up']);
  });
  it('refuses too little data, and copes with an input that never changes', () => {
    const { y, inputs } = pair();
    expect(train(y, inputs, { lags: 12, horizon: 12, from: 0, to: 80 })).toMatchObject({ ok: false });
    const t = train(y, [...inputs, { key: 'flat', values: y.map(() => 3) }], { lags: 4, horizon: 2, from: 0, to: 900 });
    expect(t.ok && t.model.weights[0].slice(8)).toEqual([0, 0, 0, 0]);
  });
});
describe('Cholesky solution', () => {
  it('solves a system and refuses one that is not positive definite', () => { expect(choleskySolve([[4, 2], [2, 3]], [[10, 9]])![0].map((v) => Number(v.toFixed(12)))).toEqual([1.5, 2]); expect(choleskySolve([[1, 2], [2, 1]], [[1, 1]])).toBeNull(); });
});
