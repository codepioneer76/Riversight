'use client';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AXIS_LINE, AXIS_TICK, GRID, REFERENCE, SERIES, TOOLTIP } from './theme';

export interface BandRow { x: number; band: [number, number] | null; value: number | null; other?: number | null }
interface BandChartProps { rows: BandRow[]; bandName: string; valueName: string; otherName?: string; unit: string; decimals: number; height?: number; xFormat: (x: number) => string; xTicks?: number[]; tickFormat?: (x: number) => string; hLine?: { y: number; label: string }; vLine?: number; onPick?: (x: number) => void }

/** A line with the range around it, and an optional second line. */
export default function BandChart({ rows, bandName, valueName, otherName, unit, decimals, height = 260, xFormat, xTicks, tickFormat = xFormat, hLine, vLine, onPick }: BandChartProps) {
  const n = (v: unknown) => Number(v).toFixed(decimals);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={rows} margin={{ top: 10, right: 34, left: 4, bottom: 4 }} style={onPick && { cursor: 'pointer' }} onClick={(s) => { if (onPick && s?.activeLabel !== undefined) onPick(Number(s.activeLabel)); }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="x" type="number" domain={['dataMin', 'dataMax']} ticks={xTicks} tickFormatter={tickFormat} minTickGap={24} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} />
        <YAxis width={56} domain={['auto', 'auto']} tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={(v: number) => String(Number(v.toPrecision(6)))} />
        <Tooltip {...TOOLTIP} isAnimationActive={false} labelFormatter={(x) => xFormat(Number(x))} formatter={(v, name) => [Array.isArray(v) ? `${n(v[0])} to ${n(v[1])} ${unit}` : `${n(v)} ${unit}`, name]} />
        {hLine && <ReferenceLine y={hLine.y} stroke={REFERENCE} strokeDasharray="6 4" ifOverflow="extendDomain" label={{ value: hLine.label, position: 'insideBottomLeft', fill: REFERENCE, fontSize: 12 }} />}
        {vLine !== undefined && <ReferenceLine x={vLine} stroke="var(--rs-ink)" strokeWidth={1.25} />}
        <Area dataKey="band" name={bandName} stroke="none" fill={SERIES[0]} fillOpacity={0.2} isAnimationActive={false} activeDot={false} />
        {otherName && <Line dataKey="other" name={otherName} type="linear" stroke={SERIES[1]} strokeWidth={2} strokeDasharray="6 4" dot={false} isAnimationActive={false} />}
        <Line dataKey="value" name={valueName} type="linear" stroke={SERIES[0]} strokeWidth={2} dot={false} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
