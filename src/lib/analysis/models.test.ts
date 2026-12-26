import { describe, expect, it } from 'vitest';
import { importedArchive, simulatedArchive } from '@/lib/series/archive';
import { AS_DRAWN, DAY, HOUR } from '@/lib/simulation/record';
import type { Dataset } from '@/lib/datasets/dataset';
import { DEFAULTS } from './forecast';
import { applyModel, buildModel, gridsFor, readModel, testLater, unusable, verdict, type ModelSpec, type SeriesRef } from './models';

const T0 = Date.UTC(2026, 0, 1);
/** Made-up readings: the lower gauge repeats the upper one six hours later. */
function files(hours: number): Dataset[] {
  let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  const up = [4]; for (let i = 1; i < hours; i++) up.push(up[i - 1] + 0.3 * r() - 0.01 * (up[i - 1] - 4));
  const make = (id: string, v: number[]): Dataset => ({ id, name: id, source: 'Made up for a test', kind: 'time-series', columns: ['Time', 'Level'], fields: [{ metric: 'waterLevel', unit: 'm' }], rows: v.map((x, i) => [T0 + i * HOUR, x]), stationId: id, nature: 'observed', importedAt: '2026-01-01', timeNote: '', datum: '', revision: 1, history: [] }) as unknown as Dataset;
  return [make('upper', up), make('lower', up.map((_, i) => up[Math.max(0, i - 6)]))];
}
const lower: SeriesRef = { stationId: 'lower', station: 'Lower Station', metric: 'waterLevel' }, upper: SeriesRef = { stationId: 'upper', station: 'Upper Station', metric: 'waterLevel' };
const archive = importedArchive(files(1000))!;
const spec: ModelSpec = { target: lower, inputs: [lower, upper], step: HOUR, lags: 8, horizon: 6, from: T0, to: T0 + 999 * HOUR, split: 0.6, simple: DEFAULTS };
const build = (s = spec, a = archive) => { const b = buildModel(a, s, 'Test', 'm1', '2026-01-02T00:00:00Z'); if (!b.ok) throw new Error(b.error); return b.model; };

describe('a trained model and its record', () => {
  const m = build();
  it('uses the upstream gauge, and shows that by training without it', () => {
    const v = verdict(m);
    expect(v.gain).toBeGreaterThan(0.8);
    const lost = (k: string) => m.without.find((w) => w.key === k)!.mae;
    expect(lost('upper:waterLevel')).toBeGreaterThan(5 * lost('lower:waterLevel'));
  });
  it('keeps training, validation and test parts apart and in order', () => {
    expect(m.fit.to).toBeLessThan(m.check.from); expect(m.check.to).toBeLessThan(m.test.from);
    expect(m.test.to).toBe(T0 + 999 * HOUR);
    expect(m.data).toMatchObject({ kind: 'imported', sources: [{ name: 'lower', nature: 'observed' }, { name: 'upper' }] });
  });
  it('is checked again only on readings later than everything it was made with', () => {
    expect(testLater(m, gridsFor(archive, m.target, m.inputs, m.step)!)).toBeNull();
    const more = importedArchive(files(1200))!, later = testLater(m, gridsFor(more, m.target, m.inputs, m.step)!)!;
    expect(later.from).toBeGreaterThan(m.test.to);
    expect(later.byLead[5].mae).toBeLessThan(0.2 * later.reference[5].mae);
  });
  it('forecasts from a chosen time, and knows what followed', () => {
    const f = applyModel(m, gridsFor(archive, m.target, m.inputs, m.step)!, T0 + 800.5 * HOUR)!;
    expect(f.at).toBe(T0 + 800 * HOUR);
    f.values.forEach((v, h) => expect(v).toBeCloseTo(f.actual[h]!, 0));
    expect(f.unseen).toEqual([]);
  });
  it('is not used on the other kind of data, or without its inputs', () => {
    expect(unusable(m, archive)).toBeNull();
    expect(unusable(m, simulatedArchive(AS_DRAWN))).toMatch(/imported readings/);
    expect(unusable(m, importedArchive(files(1000).slice(1))!)).toBe('No readings are loaded for Upper, water level.');
    const sim = simulatedArchive(AS_DRAWN), id = sim.stationIds[0], ref = { stationId: id, station: id, metric: 'waterLevel' as const };
    const s = build({ ...spec, target: ref, inputs: [ref], from: 0, to: 60 * DAY }, sim);
    expect(s.data.kind).toBe('simulated'); expect(s.without).toEqual([]);
    expect(unusable(s, archive)).toMatch(/simulated curves/);
  });
  it('explains why it cannot be trained', () => {
    expect(buildModel(archive, { ...spec, to: T0 + 40 * HOUR }, 'x', 'x', 'x')).toMatchObject({ ok: false, error: expect.stringMatching(/Widen the range/) });
  });
  it('can be read back from a file, and a damaged record is refused', () => {
    const saved = JSON.parse(JSON.stringify(m));
    expect(readModel(saved)).toEqual(m);
    for (const change of [{ step: 0 }, { inputs: [] }, { model: { ...saved.model, weights: [] } }, { model: { ...saved.model, keys: ['a', 'b'] } }, { result: { ...saved.result, byLead: [] } }, { data: { ...saved.data, kind: 'real' } }, { simple: [{ id: 'a' }] }]) expect(readModel({ ...saved, ...change })).toBeNull();
    expect(readModel(null)).toBeNull();
  });
});
