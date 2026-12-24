'use client';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import TimeSeriesChart from '@/components/charts/TimeSeriesChart';
import StatusBadge from '@/components/ui/StatusBadge';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { computeTrend } from '@/hooks/useTelemetry';
import { SENSOR_METRICS } from '@/lib/constants';
import { formatNumber, formatTimestamp } from '@/lib/formatters';
import { evaluateMetric, toBadgeStatus } from '@/lib/thresholds/evaluate';
import type { Station } from '@/types/station';
import type { TelemetryReading } from '@/types/telemetry';

const TREND_ICONS = { rising: TrendingUp, falling: TrendingDown, stable: Minus };

export default function TelemetryGrid({ station, history }: { station: Station; history: TelemetryReading[] }) {
  if (history.length === 0) return null;
  const metrics = SENSOR_METRICS.filter((m) => station.sensors.includes(m.key));

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {metrics.map((metric) => {
        const values = history.map((r) => r[metric.key]);
        const value = values[values.length - 1];
        const state = evaluateMetric(metric.key, value);
        const trend = computeTrend(values);
        const TrendIcon = TREND_ICONS[trend];
        const limit = DEMO_THRESHOLDS[metric.key];
        const side = limit.direction === 'low-is-worse' ? 'below' : 'from';

        return (
          <GlassCard key={metric.key} hover={false}>
            <div id={metric.key} className="scroll-mt-24 flex items-start justify-between gap-3 mb-3">
              <h2 className="text-sm font-medium text-text-primary">{metric.label}</h2>
              <div className="flex items-center gap-2 shrink-0">
                <TrendIcon size={14} aria-label={trend} className="text-text-secondary" />
                <StatusBadge status={toBadgeStatus(state)} label={state === 'normal' ? 'Normal' : undefined} pulse={false} />
              </div>
            </div>
            <p className="flex items-baseline gap-1.5 mb-3">
              <span className="metric-value text-3xl" style={{ color: metric.color }}>{formatNumber(value, metric.decimals)}</span>
              <span className="text-sm text-text-secondary">{metric.unit}</span>
            </p>
            <TimeSeriesChart
              data={history.map((r) => ({ timestamp: r.timestamp, value: r[metric.key] }))}
              color={metric.color} height={140} unit={metric.unit} name={metric.label} decimals={metric.decimals}
            />
            <div className="flex flex-wrap justify-between gap-x-4 mt-2 text-xs text-text-tertiary">
              <span>Updated {formatTimestamp(history[history.length - 1].timestamp)}</span>
              <span>Demo limits: warning {side} {limit.warning}, critical {side} {limit.critical}</span>
            </div>
          </GlassCard>
        );
      })}
    </div>
  );
}
