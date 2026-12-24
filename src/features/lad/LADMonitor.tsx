'use client';
import StaffGauge from '@/components/charts/StaffGauge';
import TimeSeriesChart from '@/components/charts/TimeSeriesChart';
import Panel from '@/components/ui/Panel';
import { ThresholdStatus } from '@/components/ui/Status';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { extrapolateLinear } from '@/lib/extrapolate';
import { formatDuration, formatNumber } from '@/lib/formatters';
import { evaluateMetric } from '@/lib/thresholds/evaluate';
import type { TelemetryReading } from '@/types/telemetry';

const { warning, critical } = DEMO_THRESHOLDS.lad;
const LIMITS = [{ value: warning, label: 'Warning' }, { value: critical, label: 'Critical' }];
const PROJECTION_STEPS = 12;

export default function LADMonitor({ history }: { history: TelemetryReading[] }) {
  if (history.length === 0) return <Panel title="Least Available Depth" className="h-full min-h-96"><span className="sr-only">Loading</span></Panel>;

  const lad = history[history.length - 1].lad;
  const span = history[history.length - 1].timestamp - history[0].timestamp;
  const projected = extrapolateLinear(history.slice(-10).map((r) => r.lad), PROJECTION_STEPS);

  return (
    <Panel className="h-full" title="Least Available Depth" description="Shallowest simulated depth in the channel, in metres" actions={<ThresholdStatus state={evaluateMetric('lad', lad)} />}>
      <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[232px_minmax(0,1fr)]">
        <div className="justify-self-center"><StaffGauge label="Least Available Depth" value={lad} max={6} unit="m" limits={LIMITS} /></div>
        <div className="min-w-0">
          <h3 className="type-metric mb-1 text-ink-2">Last {formatDuration(span)}, against demonstration limits</h3>
          <TimeSeriesChart data={history.map((r) => ({ timestamp: r.timestamp, value: r.lad }))} height={214} domain={[0, 5]} unit="m" name="LAD" limits={LIMITS.map((l) => ({ ...l, label: `${l.label} ${l.value}` }))} />
          {projected !== null && (
            <p className="type-caption mt-3 text-ink-2">
              Straight-line continuation for {formatDuration(PROJECTION_STEPS * TELEMETRY_UPDATE_INTERVAL)}: <span className="type-td font-medium text-ink">{formatNumber(projected, 2)} m</span>.
              This is arithmetic on the last 10 readings, not a forecast.
            </p>
          )}
        </div>
      </div>
    </Panel>
  );
}
