'use client';
import { useMemo } from 'react';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AXIS_TICK, GRID_STROKE, TOOLTIP_STYLE } from '@/components/charts/theme';
import type { PressurePoint } from '@/data/mockPressure';
import { PRESSURE_LIMITS as L, trailingMean } from '@/lib/pressure/analysis';

const LIMITS = [
  { y: L.baseline, label: `Baseline ${L.baseline} m`, color: '#06b6d4' },
  { y: L.warning, label: `Warning ${L.warning} m`, color: '#f59e0b' },
  { y: L.high, label: `High ${L.high} m`, color: '#fb923c' },
  { y: L.alarm, label: `Alarm ${L.alarm} m`, color: '#ef4444' },
];

export default function PressureChart({ series, step }: { series: PressurePoint[]; step: number }) {
  const data = useMemo(
    () => series.map((p, i) => ({ t: p.t, head: i <= step ? p.pressure : null, mean: i <= step ? trailingMean(series, i, 5) : null })),
    [series, step],
  );
  return (
    <ResponsiveContainer width="100%" height={340}>
      <ComposedChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
        <CartesianGrid stroke={GRID_STROKE} vertical={false} />
        <XAxis type="number" dataKey="t" domain={[0, series.length - 1]} ticks={[0, 20, 40, 60, 80, 100]} tick={AXIS_TICK} label={{ value: 'Step', position: 'insideBottom', offset: -10, fill: '#8b9ab0', fontSize: 12 }} />
        <YAxis domain={[0, 100]} tick={AXIS_TICK} width={48} label={{ value: 'Head (m)', angle: -90, position: 'insideLeft', fill: '#8b9ab0', fontSize: 12 }} />
        <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={(t) => `Step ${t}`} formatter={(v, n) => [`${Number(v).toFixed(1)} m`, n]} />
        {LIMITS.map((l) => (
          <ReferenceLine key={l.y} y={l.y} stroke={l.color} strokeDasharray="4 4" strokeOpacity={0.6} label={{ value: l.label, fill: l.color, fontSize: 11, position: 'insideBottomRight' }} />
        ))}
        <Area type="linear" dataKey="head" name="Head" stroke="#06b6d4" strokeWidth={2} fill="#06b6d4" fillOpacity={0.12} isAnimationActive={false} />
        <Line type="linear" dataKey="mean" name="Mean of last 5" stroke="#a78bfa" strokeWidth={1.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
