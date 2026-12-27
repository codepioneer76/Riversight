'use client';
import { memo, useMemo, useState } from 'react';
import type { ThresholdMetric } from '@/config/demoThresholds';
import ClockLine from '@/components/charts/ClockLine';
import { useSize } from '@/hooks/useSize';
import { SENSOR_METRICS } from '@/lib/constants';
import { formatTimestamp } from '@/lib/formatters';
import { judge, type RuleBook } from '@/lib/rules/rules';
import { pointsOf } from '@/lib/series/archive';
import { DAY, STATION_LAG } from '@/lib/simulation/record';
import { axisLabel, axisTicks, formatMoment } from '@/lib/timeAxis';
import type { Station } from '@/types/station';
import type { TelemetryReading } from '@/types/telemetry';

const LABEL = 92, ROW = 30, CLASSES = 6;

interface NetworkHeatProps { stations: Station[]; data: Record<string, TelemetryReading[]>; metric: ThresholdMetric; rules: RuleBook; stationId?: string; clock?: boolean; onPick: (stationId: string, time: number) => void }

/** Stations against time. Each cell is the mean of the readings in its part of the time axis; a hollow cell has none. Marks above a row show where a rule is met. */
function NetworkHeat({ stations, data, metric, rules, stationId, clock, onPick }: NetworkHeatProps) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [at, setAt] = useState<{ row: number; col: number } | null>(null);
  const m = SENSOR_METRICS.find((x) => x.key === metric)!;
  const rows = useMemo(() => stations.filter((s) => s.sensors.includes(metric)).map((s) => ({ s, points: pointsOf(data[s.id] ?? [], metric) })).filter((r) => r.points.length > 0).sort((a, b) => (STATION_LAG[a.s.id] ?? 99) - (STATION_LAG[b.s.id] ?? 99)), [stations, data, metric]);
  const W = Math.max(0, width - LABEL);
  const grid = useMemo(() => {
    let first = Infinity, last = -Infinity, most = 1;
    for (const { points } of rows) { first = Math.min(first, points[0].t); last = Math.max(last, points[points.length - 1].t); most = Math.max(most, points.length); }
    const cols = Math.max(1, Math.min(Math.floor(W / 5), most)), size = (last - first) / cols || 1;
    const cells = rows.map(({ points }) => {
      const sum = new Float64Array(cols), n = new Uint32Array(cols);
      for (const p of points) { const c = Math.min(cols - 1, Math.floor((p.t - first) / size)); sum[c] += p.v; n[c]++; }
      return Array.from({ length: cols }, (_, c) => { const v = n[c] ? sum[c] / n[c] : NaN; return { t: first + (c + 0.5) * size, v }; });
    });
    let lo = Infinity, hi = -Infinity;
    for (const row of cells) for (const { v } of row) if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const low = lo, span = hi - lo || 1;
    return { cells, cols, first, last, lo, hi, level: (v: number) => 1 + Math.min(CLASSES - 1, Math.floor(((v - low) / span) * CLASSES)) };
  }, [rows, W]);
  if (rows.length === 0) return <p className="type-body p-4 text-ink-2">No station has readings of {m.label.toLowerCase()} in this range.</p>;
  const { cols, first, last } = grid, w = W / cols, long = last - first >= DAY;
  const X = (t: number) => LABEL + ((t - first) / (last - first || 1)) * W;
  const here = at && grid.cells[at.row]?.[at.col];
  const ticks = long ? axisTicks(first, last) : [0, 0.25, 0.5, 0.75, 1].map((f) => first + f * (last - first));
  const box = (i: number, r: number, dx = 0.4) => `M${(LABEL + i * w).toFixed(1)} ${r * ROW + 6}h${(w + dx).toFixed(1)}v${ROW - 8}h-${(w + dx).toFixed(1)}Z`;
  const limits = rules.for(stationId ?? rows[0].s.id, metric);
  return (
    <div>
      <div ref={ref} className="relative w-full">
        {width > 0 && (
          <svg width={width} height={rows.length * ROW + 22} data-picture role="img" aria-label={`${m.label} at ${rows.length} stations over time, from ${grid.lo.toFixed(m.decimals)} to ${grid.hi.toFixed(m.decimals)} ${m.unit}`} className="block cursor-crosshair"
            onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(), col = Math.floor((e.clientX - b.left - LABEL) / w), row = Math.floor((e.clientY - b.top) / ROW); setAt(col >= 0 && col < cols && row >= 0 && row < rows.length ? { row, col } : null); }} onPointerLeave={() => setAt(null)}
            onClick={() => { if (at && here) onPick(rows[at.row].s.id, here.t); }}>
            {rows.map(({ s }, r) => (
              <g key={s.id}>
                <text x="0" y={r * ROW + 20} fontSize="12.5" fontWeight={s.id === stationId ? 650 : 400} fill={s.id === stationId ? 'var(--rs-ink)' : 'var(--rs-ink-2)'}>{s.name.replace(/ (Station|Bridge|Fort).*/, '').slice(0, 14)}</text>
                <rect x={LABEL} y={r * ROW + 6.5} width={W} height={ROW - 9} fill="none" stroke="var(--rs-line)" />
                {Array.from({ length: CLASSES }, (_, k) => <path key={k} fill={`var(--rs-depth-${k + 1})`} d={grid.cells[r].map((c, i) => (Number.isFinite(c.v) && grid.level(c.v) === k + 1 ? box(i, r) : '')).join('')} />)}
                {(['warning', 'critical'] as const).map((state) => <path key={state} stroke={state === 'critical' ? 'var(--rs-crit)' : 'var(--rs-warn)'} strokeWidth="3" d={grid.cells[r].map((c, i) => (judge(rules.for(s.id, metric), c.v).state === state ? `M${(LABEL + i * w).toFixed(1)} ${r * ROW + 3.5}h${w.toFixed(1)}` : '')).join('')} />)}
              </g>
            ))}
            {ticks.map((t, i) => <text key={t} x={X(t)} y={rows.length * ROW + 16} fontSize="12" textAnchor={!long && i === 0 ? 'start' : X(t) > width - 24 ? 'end' : 'middle'} fill="var(--rs-ink-muted)">{long ? axisLabel(t, first, last) : formatTimestamp(t)}</text>)}
            {here && at && <rect x={LABEL + at.col * w} y={at.row * ROW + 6} width={w} height={ROW - 8} fill="none" stroke="var(--rs-ink)" strokeWidth="1.5" />}
          </svg>
        )}
        {clock && width > 0 && <ClockLine from={first} to={last} left={LABEL} right={0} top={0} bottom={22} />}
      </div>
      <div className="type-caption mt-1.5 flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1 text-ink-2">
        <span className="flex items-center gap-1.5">{grid.lo.toFixed(m.decimals)}<span aria-hidden className="flex">{Array.from({ length: CLASSES }, (_, k) => <span key={k} className="h-3 w-4" style={{ background: `var(--rs-depth-${k + 1})` }} />)}</span>{grid.hi.toFixed(m.decimals)} {m.unit}</span>
        {limits.map((l) => <span key={l.id} className="flex items-center gap-1.5"><span aria-hidden className={`h-[3px] w-4 ${l.severity === 'critical' ? 'bg-crit' : 'bg-warn'}`} />{l.severity === 'critical' ? 'Critical' : 'Warning'}, {l.value}</span>)}
        {here && at && <span className="font-medium text-ink">{rows[at.row].s.name}: {Number.isFinite(here.v) ? `${here.v.toFixed(m.decimals)} ${m.unit}` : 'no reading'}, {long ? formatMoment(here.t) : formatTimestamp(here.t)}</span>}
      </div>
    </div>
  );
}

export default memo(NetworkHeat);
