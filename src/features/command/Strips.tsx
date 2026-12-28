'use client';
import { memo } from 'react';
import TimeSeriesChart from '@/components/charts/TimeSeriesChart';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useRangeReadings, useTelemetry, useTelemetryFrame } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS, TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { limitLines } from '@/lib/rules/rules';
import { latestOf, measureIn, sample } from '@/lib/series/archive';
import type { Station } from '@/types/station';

type Metric = (typeof SENSOR_METRICS)[number];

function LastValue({ stationId, m }: { stationId: string; m: Metric }) {
  const last = latestOf(useTelemetry(stationId).history, m.key);
  return last && <span className="type-td font-semibold text-ink">{last.value.toFixed(m.decimals)} <span className="type-unit font-normal text-ink-2">{m.unit}</span></span>;
}

/** Up to four measures of one station, the chosen one first. Only the last values and the clock line follow the clock, not the charts. */
function Strips({ station }: { station: Station }) {
  const { mode, metric, rules, archive } = useTelemetryFrame(), range = useRangeReadings(), record = mode !== 'live';
  return SENSOR_METRICS.filter((m) => station.sensors.includes(m.key)).sort((a, b) => Number(b.key === metric) - Number(a.key === metric)).slice(0, 4).map((x) => measureIn(archive, x.key)).map((m) => {
    const { rows } = sample(range, [station.id], m.key, record ? archive.step(station.id, m.key) : TELEMETRY_UPDATE_INTERVAL, 360), values = rows.flatMap((r) => (r[station.id] === null ? [] : [r[station.id] as number]));
    // A limit far from the values would flatten the curve, so only near ones are drawn.
    const lines = limitLines(rules.for(station.id, m.key)).filter((l) => l.severity === 'warning' && values.length > 0 && (l.side === 'above' ? Math.max(...values) > l.value * 0.6 : Math.min(...values) < l.value * 1.4));
    return (
      <div key={m.key} className="min-h-[186px] bg-surface px-4 py-2.5">
        <h3 className={cn('type-metric flex items-baseline justify-between', m.key === metric ? 'text-ink' : 'text-ink-2')}>{m.label}<LastValue stationId={station.id} m={m} /></h3>
        {rows.length === 0 ? <p className="type-caption py-6 text-ink-2">No readings in this range.</p> : <TimeSeriesChart data={rows.map((r) => ({ timestamp: r.x, value: r[station.id] }))} syncId="command" height={146} unit={m.unit} name={m.label} decimals={m.decimals} clock={record} onPick={record ? telemetryStore.seek : undefined} limits={lines.map((l) => ({ value: l.value, label: `Warning ${l.value}` }))} />}
      </div>
    );
  });
}
export default memo(Strips);
