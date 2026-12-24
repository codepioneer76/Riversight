'use client';
import { ArrowDownToLine } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import GaugeChart from '@/components/charts/GaugeChart';
import TimeSeriesChart from '@/components/charts/TimeSeriesChart';
import StatusBadge from '@/components/ui/StatusBadge';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { cn } from '@/lib/cn';
import { TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { extrapolateLinear } from '@/lib/extrapolate';
import { formatDuration, formatNumber } from '@/lib/formatters';
import { evaluateMetric } from '@/lib/thresholds/evaluate';
import type { TelemetryReading } from '@/types/telemetry';

const { warning, critical } = DEMO_THRESHOLDS.lad;
const COLORS = { normal: '#10b981', warning: '#f59e0b', critical: '#ef4444', unknown: '#64748b' };
const PROJECTION_STEPS = 12;

export default function LADMonitor({ history }: { history: TelemetryReading[] }) {
  if (history.length === 0) return null;

  const lad = history[history.length - 1].lad;
  const state = evaluateMetric('lad', lad);
  const span = history[history.length - 1].timestamp - history[0].timestamp;
  const projected = extrapolateLinear(history.slice(-10).map((r) => r.lad), PROJECTION_STEPS);

  return (
    <GlassCard padding="lg" hover={false}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
          <ArrowDownToLine size={18} className="text-accent-cyan" aria-hidden /> Least Available Depth (LAD)
        </h2>
        <StatusBadge status={state === 'normal' ? 'safe' : state === 'unknown' ? 'offline' : state} label={state === 'normal' ? 'Above demo limit' : `Below ${state} limit`} size="md" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="flex flex-col items-center justify-center">
          <GaugeChart value={lad} max={8} label="Current simulated LAD" unit="m" size={180} decimals={2} thresholds={{ warning, critical }} invertThresholds />
          <dl className="mt-5 grid grid-cols-3 gap-2 w-full text-center">
            <Limit label="Normal" text={`${warning} m or more`} color={COLORS.normal} active={state === 'normal'} />
            <Limit label="Warning" text={`${critical} to ${warning} m`} color={COLORS.warning} active={state === 'warning'} />
            <Limit label="Critical" text={`Below ${critical} m`} color={COLORS.critical} active={state === 'critical'} />
          </dl>
        </div>

        <div className="lg:col-span-2">
          <h3 className="text-sm text-text-secondary mb-2">Last {formatDuration(span)}</h3>
          <TimeSeriesChart data={history.map((r) => ({ timestamp: r.timestamp, value: r.lad }))} color={COLORS[state]} height={200} unit="m" name="LAD" />
          {projected !== null && (
            <p className="mt-3 text-sm text-text-secondary">
              Straight-line continuation for {formatDuration(PROJECTION_STEPS * TELEMETRY_UPDATE_INTERVAL)}:{' '}
              <span className="font-mono text-text-primary">{formatNumber(projected, 2)} m</span>. This is arithmetic on
              the last 10 readings, not a forecast.
            </p>
          )}
        </div>
      </div>
    </GlassCard>
  );
}

function Limit({ label, text, color, active }: { label: string; text: string; color: string; active: boolean }) {
  return (
    <div className={cn('p-2 rounded-lg border', active ? 'border-white/15 bg-white/[0.05]' : 'border-transparent')}>
      <dt className="text-xs font-semibold" style={{ color }}>{label}</dt>
      <dd className="text-xs text-text-secondary mt-0.5">{text}</dd>
    </div>
  );
}
