'use client';
import { useMemo, useState } from 'react';
import { DEMO_THRESHOLDS, type ThresholdMetric } from '@/config/demoThresholds';
import { useSize } from '@/hooks/useSize';
import { SENSOR_METRICS } from '@/lib/constants';
import { formatTimestamp } from '@/lib/formatters';
import { STATION_LAG } from '@/lib/simulation/record';
import { evaluateMetric } from '@/lib/thresholds/evaluate';
import type { Station } from '@/types/station';
import type { TelemetryReading } from '@/types/telemetry';

const LABEL = 92, ROW = 30, CLASSES = 6;

interface NetworkHeatProps { stations: Station[]; data: Record<string, TelemetryReading[]>; metric: ThresholdMetric; stationId?: string; cursor?: number; onPick: (stationId: string, time: number) => void }

/** Stations from upstream to downstream against time. Darker is higher. Marks above a row show where a limit is passed. */
export default function NetworkHeat({ stations, data, metric, stationId, cursor, onPick }: NetworkHeatProps) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [at, setAt] = useState<{ row: number; col: number } | null>(null);
  const m = SENSOR_METRICS.find((x) => x.key === metric)!;
  const rows = useMemo(() => stations.filter((s) => s.sensors.includes(metric) && data[s.id]?.length).sort((a, b) => (STATION_LAG[a.id] ?? 0) - (STATION_LAG[b.id] ?? 0)), [stations, data, metric]);
  const W = Math.max(0, width - LABEL);
  const cols = Math.max(1, Math.min(Math.floor(W / 5), data[rows[0]?.id]?.length ?? 1));
  const grid = useMemo(() => {
    const cells = rows.map((s) => { const d = data[s.id]; return Array.from({ length: cols }, (_, c) => { const part = d.slice(Math.floor((c * d.length) / cols), Math.max(Math.floor((c * d.length) / cols) + 1, Math.floor(((c + 1) * d.length) / cols))); return { t: part[0].timestamp, v: part.reduce((a, r) => a + r[metric], 0) / part.length }; }); });
    const all = cells.flat().map((c) => c.v), lo = Math.min(...all), hi = Math.max(...all);
    return { cells, lo, hi, level: (v: number) => 1 + Math.min(CLASSES - 1, Math.floor(((v - lo) / (hi - lo || 1)) * CLASSES)) };
  }, [rows, data, metric, cols]);
  if (rows.length === 0) return <p className="type-body p-4 text-ink-2">No reporting station has a sensor for {m.label.toLowerCase()}.</p>;
  const w = W / cols, first = grid.cells[0][0].t, last = data[rows[0].id].at(-1)!.timestamp;
  const X = (t: number) => LABEL + ((t - first) / (last - first || 1)) * W;
  const here = at && grid.cells[at.row]?.[at.col];
  return (
    <div>
      <div ref={ref} className="w-full">
        {width > 0 && (
          <svg width={width} height={rows.length * ROW + 22} role="img" aria-label={`${m.label} at ${rows.length} stations over time, from ${grid.lo.toFixed(m.decimals)} to ${grid.hi.toFixed(m.decimals)} ${m.unit}`} className="block cursor-crosshair"
            onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(), col = Math.floor((e.clientX - b.left - LABEL) / w), row = Math.floor((e.clientY - b.top) / ROW); setAt(col >= 0 && col < cols && row >= 0 && row < rows.length ? { row, col } : null); }} onPointerLeave={() => setAt(null)}
            onClick={() => { if (at && here) onPick(rows[at.row].id, here.t); }}>
            {rows.map((s, r) => (
              <g key={s.id}>
                <text x="0" y={r * ROW + 20} fontSize="12.5" fontWeight={s.id === stationId ? 650 : 400} fill={s.id === stationId ? 'var(--rs-ink)' : 'var(--rs-ink-2)'}>{s.name.replace(/ (Station|Bridge|Fort).*/, '')}</text>
                {Array.from({ length: CLASSES }, (_, k) => <path key={k} fill={`var(--rs-depth-${k + 1})`} d={grid.cells[r].map((c, i) => (grid.level(c.v) === k + 1 ? `M${(LABEL + i * w).toFixed(1)} ${r * ROW + 6}h${(w + 0.4).toFixed(1)}v${ROW - 8}h-${(w + 0.4).toFixed(1)}Z` : '')).join('')} />)}
                {(['warning', 'critical'] as const).map((state) => <path key={state} stroke={state === 'critical' ? 'var(--rs-crit)' : 'var(--rs-warn)'} strokeWidth="3" d={grid.cells[r].map((c, i) => (evaluateMetric(metric, c.v) === state ? `M${(LABEL + i * w).toFixed(1)} ${r * ROW + 3.5}h${w.toFixed(1)}` : '')).join('')} />)}
              </g>
            ))}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => <text key={f} x={LABEL + f * W} y={rows.length * ROW + 16} fontSize="12" textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'} fill="var(--rs-ink-muted)">{formatTimestamp(first + f * (last - first))}</text>)}
            {cursor !== undefined && cursor >= first && cursor <= last && <line x1={X(cursor)} x2={X(cursor)} y1="0" y2={rows.length * ROW} stroke="var(--rs-ink)" strokeWidth="1.75" />}
            {here && at && <rect x={LABEL + at.col * w} y={at.row * ROW + 6} width={w} height={ROW - 8} fill="none" stroke="var(--rs-ink)" strokeWidth="1.5" />}
          </svg>
        )}
      </div>
      <div className="type-caption mt-1.5 flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1 text-ink-2">
        <span className="flex items-center gap-1.5">{grid.lo.toFixed(m.decimals)}<span aria-hidden className="flex">{Array.from({ length: CLASSES }, (_, k) => <span key={k} className="h-3 w-4" style={{ background: `var(--rs-depth-${k + 1})` }} />)}</span>{grid.hi.toFixed(m.decimals)} {m.unit}</span>
        <span className="flex items-center gap-1.5"><span aria-hidden className="h-[3px] w-4 bg-warn" />Warning, {DEMO_THRESHOLDS[metric].warning}</span><span className="flex items-center gap-1.5"><span aria-hidden className="h-[3px] w-4 bg-crit" />Critical, {DEMO_THRESHOLDS[metric].critical}</span>
        {here && at && <span className="font-medium text-ink">{rows[at.row].name}: {here.v.toFixed(m.decimals)} {m.unit}, {formatTimestamp(here.t)}</span>}
      </div>
    </div>
  );
}
