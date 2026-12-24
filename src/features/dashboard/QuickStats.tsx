'use client';
import MetricCard from '@/components/ui/MetricCard';
import { computeTrend } from '@/hooks/useTelemetry';
import { SENSOR_METRICS } from '@/lib/constants';
import { evaluateMetric, toBadgeStatus } from '@/lib/thresholds/evaluate';
import type { TelemetryReading } from '@/types/telemetry';

export default function QuickStats({ history }: { history: TelemetryReading[] }) {
  if (history.length === 0) return <div className="h-72" aria-busy="true" />;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
      {SENSOR_METRICS.map((metric) => {
        const values = history.map((r) => r[metric.key]);
        const value = values[values.length - 1];
        return (
          <MetricCard
            key={metric.key}
            label={metric.label}
            value={value}
            unit={metric.unit}
            icon={metric.icon}
            color={metric.color}
            trend={computeTrend(values)}
            status={toBadgeStatus(evaluateMetric(metric.key, value))}
            decimals={metric.decimals}
            sparklineData={values}
          />
        );
      })}
    </div>
  );
}
