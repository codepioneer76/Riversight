import { describe, expect, it } from 'vitest';
import { mockBathymetryProfiles } from './mockBathymetry';
import { mockPressureData } from './mockPressure';
import { mockStations } from './mockStations';
import { calculateDemoRiverIndex, generateHistoricalData, generateTelemetryReading, SIMULATION_MODEL } from './mockTelemetry';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { computeTrend } from '@/hooks/useTelemetry';
import { depthBands, summariseSection } from '@/lib/bathymetry';
import { extrapolateLinear } from '@/lib/extrapolate';
import { formatDuration } from '@/lib/formatters';
import { findEvents, findPulses, pressureBand, trailingMean } from '@/lib/pressure/analysis';
import { searchCommands } from '@/workspace/commands';
import { evaluateMetric, evaluateThreshold } from '@/lib/thresholds/evaluate';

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
    expect([9.99, 10, 12].map((v) => evaluateThreshold(v, DEMO_THRESHOLDS.waterLevel))).toEqual(['normal', 'warning', 'critical']);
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
  const events = findEvents(mockPressureData);
  const rises = (limit: number) => events.filter((e) => e.kind === 'rise' && e.text.includes(`${limit} m`)).map((e) => e.step);
  it('finds crossings at the steps in the data', () => {
    expect(rises(20)).toEqual([4, 54]);
    expect(rises(50)).toEqual([9, 60]);
    expect(rises(80)).toEqual([17]);
  });
  it('finds both pulses', () => {
    expect(findPulses(mockPressureData)).toEqual([{ start: 0, end: 39, peakStep: 21, peakHead: 82.4 }, { start: 50, end: 75, peakStep: 63, peakHead: 52.1 }]);
  });
  it('classifies at the limits and averages past values only', () => {
    expect([19.9, 20, 50, 80].map(pressureBand)).toEqual(['normal', 'warning', 'high', 'alarm']);
    expect(trailingMean(mockPressureData, 2, 5)).toBeCloseTo((0 + 6.3 + 12.9) / 3, 12);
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
    expect(searchCommands('rajghat')[0]).toMatchObject({ group: 'Station', action: { type: 'station', id: 'STN-004' } });
    expect(searchCommands('river train')[0].action).toEqual({ type: 'go', path: '/river-training' });
    expect(searchCommands('least available')[0].action).toEqual({ type: 'go', path: '/depth' });
    expect(searchCommands('zzzz')).toEqual([]);
  });
});
