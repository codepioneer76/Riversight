'use client';
import { useMemo } from 'react';
import LinesChart from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import { SELECT_STYLE } from './style';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useRangeReadings, useTelemetryState } from '@/hooks/useTelemetry';
import { SENSOR_METRICS, TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { limitLines } from '@/lib/rules/rules';
import { pointsOf } from '@/lib/series/archive';
import { chartRows } from '@/lib/series/prepare';
import { axisLabel, axisTicks, formatMoment } from '@/lib/timeAxis';
import { formatTimestamp } from '@/lib/formatters';
import type { Station } from '@/types/station';

/** Readings of the station chosen on the map. Choosing a time moves the clock, and with it the marks on the map. */
export default function StationChart({ station }: { station: Station | undefined }) {
  const { metric, mode, archive, cursor, from, to, rules } = useTelemetryState(), data = useRangeReadings();
  const m = SENSOR_METRICS.find((x) => x.key === metric)!, id = `${station?.id ?? ''}`, live = mode === 'live';
  const rows = useMemo(() => chartRows({ v: pointsOf(data[id] ?? [], metric) }, live ? TELEMETRY_UPDATE_INTERVAL : archive.step(id, metric), 500), [data, id, metric, live, archive]);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-surface px-4 py-2">
      <div className="flex items-center justify-between gap-3"><p className="type-td font-medium text-ink">{station ? station.name : 'No station chosen'}</p><select aria-label="Measure" value={metric} onChange={(e) => telemetryStore.setMetric(e.target.value as ThresholdMetric)} className={SELECT_STYLE}>{SENSOR_METRICS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select></div>
      {rows.length < 2 ? <p className="type-body py-6 text-ink-2">{station ? `No readings of ${m.label.toLowerCase()} here in this range.` : 'Choose a station on the map.'}</p>
        : <LinesChart rows={rows} series={[{ key: 'v', name: m.label, color: SERIES[0] }]} unit={m.unit} decimals={m.decimals} breaks height={180} xFormat={live ? formatTimestamp : formatMoment} tickFormat={live ? formatTimestamp : (x) => axisLabel(x, from, to)} xTicks={live ? undefined : axisTicks(from, to)} vLines={live ? [] : [{ x: cursor, label: '' }]} hLines={limitLines(rules.for(id, metric)).map((l) => ({ y: l.value, label: l.label }))} onPick={live ? undefined : (x) => telemetryStore.seek(x)} />}
    </div>
  );
}
