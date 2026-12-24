'use client';
import { useMemo } from 'react';
import { Area, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AXIS_LABEL, AXIS_LINE, AXIS_TICK, GRID, REFERENCE, SERIES, TOOLTIP } from '@/components/charts/theme';
import type { PressurePoint } from '@/data/mockPressure';
import { PRESSURE_LIMITS as L, trailingMean } from '@/lib/pressure/analysis';

const LIMITS = [[L.baseline, 'Baseline'], [L.warning, 'Warning'], [L.high, 'High'], [L.alarm, 'Alarm']] as const;

export default function PressureChart({ series, step }: { series: PressurePoint[]; step: number }) {
  const data = useMemo(
    () => series.map((p, i) => ({ t: p.t, head: i <= step ? p.pressure : null, mean: i <= step ? trailingMean(series, i, 5) : null })),
    [series, step],
  );
  return (
    <ResponsiveContainer width="100%" height={360}>
      <ComposedChart data={data} margin={{ top: 4, right: 12, left: 6, bottom: 22 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis type="number" dataKey="t" domain={[0, series.length - 1]} ticks={[0, 20, 40, 60, 80, 100]} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} label={{ value: 'Step', position: 'insideBottom', offset: -12, ...AXIS_LABEL }} />
        <YAxis domain={[0, 100]} tick={AXIS_TICK} axisLine={false} tickLine={false} width={48} label={{ value: 'Head (m)', angle: -90, position: 'insideLeft', ...AXIS_LABEL }} />
        <Tooltip {...TOOLTIP} isAnimationActive={false} labelFormatter={(t) => `Step ${t}`} formatter={(v, n) => [`${Number(v).toFixed(1)} m`, n]} />
        <Legend verticalAlign="top" align="left" height={32} iconType="plainline" formatter={(v) => <span className="type-caption text-ink-2">{v}</span>} />
        {LIMITS.map(([y, name]) => (
          <ReferenceLine key={name} y={y} stroke={REFERENCE} strokeWidth={1.5} strokeDasharray="6 4" strokeOpacity={0.7} label={{ value: `${name} ${y}`, fill: REFERENCE, fontSize: 12, position: 'insideBottomRight' }} />
        ))}
        <Area type="linear" dataKey="head" name="Head" stroke={SERIES[0]} strokeWidth={2} fill={SERIES[0]} fillOpacity={0.1} isAnimationActive={false} />
        <Line type="linear" dataKey="mean" name="Mean of last 5 steps" stroke={SERIES[1]} strokeWidth={2} dot={false} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
