import { describe, expect, it } from 'vitest';
import { mockBathymetryProfiles } from './mockBathymetry';
import { mockPressureData } from './mockPressure';
import { mockStations } from './mockStations';
import { calculateDemoRiverIndex, generateHistoricalData, generateTelemetryReading, SIMULATION_MODEL } from './mockTelemetry';
import { computeTrend } from '@/hooks/useTelemetry';
import { depthBands, summariseSection } from '@/lib/bathymetry';
import { extrapolateLinear } from '@/lib/extrapolate';
import { formatDuration } from '@/lib/formatters';
import { findCrossings, findPulses, limitOf, trailingMean } from '@/lib/pressure/analysis';
import { savedItems, searchCommands } from '@/workspace/commands';
import { evaluateMetric } from '@/lib/thresholds/evaluate';

const T0 = 1_798_000_000_000;

describe('telemetry simulation', () => {
  it('is reproducible, and history agrees with single readings', () => {
    const h = generateHistoricalData('STN-001', 30, 2000, T0);
    expect(h).toEqual(generateHistoricalData('STN-001', 30, 2000, T0));
    expect(h[29]).toEqual(generateTelemetryReading('STN-001', T0));
    expect(h[29].timestamp - h[0].timestamp).toBe(58_000);
    expect(new Set(h.map((r) => r.discharge)).size).toBe(30);
  });
  it('stays inside the documented range', () => {
    for (const s of mockStations) for (const r of generateHistoricalData(s.id, 2000, 2000, T0)) {
      for (const [k, m] of Object.entries(SIMULATION_MODEL)) {
        const v = r[k as keyof typeof SIMULATION_MODEL];
        expect(v).toBeGreaterThanOrEqual(Math.max(m.min, m.base + m.offset[0] - m.noise - Math.abs(m.wave)));
        expect(v).toBeLessThanOrEqual(m.base + m.offset[1] + m.noise + Math.abs(m.wave));
      }
    }
  });
  it('index responds to the reading it is given', () => {
    const r = generateTelemetryReading('STN-001', T0);
    expect(calculateDemoRiverIndex({ ...r, turbidity: 500 })).toBeLessThan(calculateDemoRiverIndex(r));
  });
});

describe('thresholds', () => {
  it('treats LAD limits as minimums', () => {
    expect([2.5, 2.49, 1.5, 1.49, NaN].map((v) => evaluateMetric('lad', v))).toEqual(['normal', 'warning', 'warning', 'critical', 'unknown']);
  });
  it('treats other limits as reached when equal', () => {
    expect([9.99, 10, 12].map((v) => evaluateMetric('waterLevel', v))).toEqual(['normal', 'warning', 'critical']);
  });
});

describe('bathymetry', () => {
  it('computes a known section: triangle 10 m wide, 4 m deep', () => {
    const p = [{ distance: 0, depth: 0, elevation: 4 }, { distance: 5, depth: 4, elevation: 0 }, { distance: 10, depth: 0, elevation: 4 }];
    expect(summariseSection(p)).toEqual({ minDepth: 0, maxDepth: 4, avgDepth: 2, channelWidth: 10, flowArea: 20 });
    expect(() => summariseSection([p[1], p[0]])).toThrow(/increase/);
  });
  it('statistics come from the plotted points, and depth bands cover the width', () => {
    for (const s of mockBathymetryProfiles) {
      expect(s.maxDepth).toBe(Math.max(...s.crossSection.map((p) => p.depth)));
      expect(depthBands(s.crossSection).reduce((a, b) => a + b.percentage, 0)).toBeCloseTo(100, 9);
    }
  });
});

describe('pressure analysis', () => {
  const points = mockPressureData.map((p) => ({ t: p.t, v: p.pressure })), limits = [{ name: 'Alarm', value: 80 }, { name: 'Warning', value: 20 }, { name: 'High', value: 50 }];
  const reached = (value: number) => findCrossings(points, limits).filter((c) => c.direction === 'reached' && c.limit.value === value).map((c) => c.t);
  it('finds crossings at the steps in the data', () => { expect([20, 50, 80].map(reached)).toEqual([[4, 54], [9, 60], [17]]); });
  it('finds both pulses, with their steepest changes', () => {
    const p = findPulses(points, 0);
    expect(p.map(({ start, end, peakAt, peak, cut }) => ({ start, end, peakAt, peak, cut }))).toEqual([{ start: 0, end: 39, peakAt: 21, peak: 82.4, cut: false }, { start: 50, end: 75, peakAt: 63, peak: 52.1, cut: false }]);
    expect(p[0].steepestRise).toBeCloseTo(6.8, 9);
  });
  it('says when a pulse was only partly seen', () => {
    expect(findPulses([{ t: 0, v: 5 }, { t: 1, v: 0 }, { t: 2, v: 3 }], 1).map((p) => p.cut)).toEqual([true, true]);
    expect(findPulses([{ t: 0, v: 0 }, { t: 1, v: 5 }, { t: 9, v: 5 }, { t: 10, v: 0 }], 1, 3)).toMatchObject([{ start: 0, end: 1, cut: true }, { start: 9, end: 10, cut: true }]);
  });
  it('classifies at the limits and averages past values only', () => {
    expect([19.9, 20, 50, 80].map((v) => limitOf(v, limits)?.name ?? null)).toEqual([null, 'Warning', 'High', 'Alarm']);
    expect(trailingMean(points, 5)[2]).toBeCloseTo((0 + 6.3 + 12.9) / 3, 12);
    expect(trailingMean(points, 2)[2]).toBeCloseTo((6.3 + 12.9) / 2, 12);
  });
});

describe('small helpers', () => {
  it('extrapolates a straight line', () => {
    expect(extrapolateLinear([1, 2, 3], 2)).toBe(5);
    expect(extrapolateLinear([1], 2)).toBeNull();
  });
  it('names durations from the data', () => expect([58_000, 1_800_000, 172_800_000].map(formatDuration)).toEqual(['58 seconds', '30 minutes', '48 hours']));
  it('finds trends with a dead band', () => expect([computeTrend([10, 10, 10.05]), computeTrend([10, 11, 12]), computeTrend([12, 11, 10])]).toEqual(['stable', 'rising', 'falling']));
  it('finds workspaces, stations and measures from the command palette', () => {
    expect(searchCommands('rajghat', savedItems())[0]).toMatchObject({ group: 'Station', action: { type: 'station', id: 'STN-004' } });
    expect(searchCommands('river train')[0].action).toEqual({ type: 'go', path: '/river-training' });
    expect(searchCommands('least available')[0].action).toEqual({ type: 'go', path: '/depth' });
    expect(searchCommands('zzzz')).toEqual([]);
  });
});
