'use client';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import TimeSeriesChart from '@/components/charts/TimeSeriesChart';
import { ThresholdStatus } from '@/components/ui/Status';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { computeTrend } from '@/hooks/useTelemetry';
import { SENSOR_METRICS } from '@/lib/constants';
import { formatNumber } from '@/lib/formatters';
import { evaluateMetric } from '@/lib/thresholds/evaluate';
import type { Station } from '@/types/station';
import type { TelemetryReading } from '@/types/telemetry';

const TREND = { rising: [TrendingUp, 'Rising'], falling: [TrendingDown, 'Falling'], stable: [Minus, 'Steady'] } as const;

/** Strips on one time axis, like a chart recorder, so readings can be compared at the same moment. */
export default function TelemetryGrid({ station, history }: { station: Station; history: TelemetryReading[] }) {
  if (history.length === 0) return null;
  const metrics = SENSOR_METRICS.filter((m) => station.sensors.includes(m.key));

  return (
    <div className="divide-y divide-line rounded-panel border border-line bg-surface shadow-panel">
      {metrics.map((m, i) => {
        const values = history.map((r) => r[m.key]);
        const value = values[values.length - 1];
        const [TrendIcon, trend] = TREND[computeTrend(values)];
        const limit = DEMO_THRESHOLDS[m.key];
        const side = limit.direction === 'low-is-worse' ? 'below' : 'from';
        const last = i === metrics.length - 1;
        return (
          <section key={m.key} id={m.key} className="grid scroll-mt-20 grid-cols-1 gap-x-6 px-5 py-3 md:grid-cols-[250px_minmax(0,1fr)]">
            <div>
              <h2 className="type-metric text-ink-2">{m.label}</h2>
              <p className="type-value mt-0.5 text-ink">{formatNumber(value, m.decimals)}<span className="type-unit ml-1.5 text-ink-2">{m.unit}</span></p>
              <p className="mt-1 flex items-center gap-4">
                <ThresholdStatus state={evaluateMetric(m.key, value)} />
                <span className="type-meta inline-flex items-center gap-1.5 text-ink-2"><TrendIcon size={14} aria-hidden />{trend}</span>
              </p>
              <p className="type-caption mt-1 text-ink-muted">Demo limits {side} {limit.warning} and {limit.critical}</p>
            </div>
            <TimeSeriesChart data={history.map((r) => ({ timestamp: r.timestamp, value: r[m.key] }))} syncId="telemetry" showTime={last} height={last ? 128 : 100} unit={m.unit} name={m.label} decimals={m.decimals} />
          </section>
        );
      })}
    </div>
  );
}
