'use client';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDayTime, formatTimestamp } from '@/lib/formatters';
import { axisLabel, axisTicks } from '@/lib/timeAxis';
import ClockLine from './ClockLine';
import { usePlotPointer } from './usePlotPointer';
import { AXIS_LINE, AXIS_TICK, GRID, REFERENCE, SERIES, TOOLTIP } from './theme';

interface TimeSeriesChartProps {
  /** Null where there is no reading. */
  data: Array<{ timestamp: number; value: number | null }>;
  name: string;
  unit: string;
  decimals?: number;
  height?: number;
  showTime?: boolean;
  /** Charts with the same id show their tooltips together. */
  syncId?: string;
  /** Fixes the vertical axis. The area is filled only when it starts at zero, where its height means something. */
  domain?: [number, number];
  limits?: Array<{ value: number; label: string }>;
  /** Marks the shared clock. */
  clock?: boolean;
  onPick?: (t: number) => void;
}

const DAY = 86_400_000;

export default function TimeSeriesChart({ data, name, unit, decimals = 2, height = 200, showTime = true, syncId, domain, limits = [], clock, onPick }: TimeSeriesChartProps) {
  const span = data.length > 1 ? data[data.length - 1].timestamp - data[0].timestamp : 0;
  const format = span >= DAY ? formatDayTime : formatTimestamp;
  const [from, to] = [data[0]?.timestamp ?? 0, data[data.length - 1]?.timestamp ?? 0];
  const { handlers } = usePlotPointer({ from, to, left: 52, right: 30, xs: data.map((d) => d.timestamp), onPick });
  const plot = (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} syncId={syncId} style={onPick && { cursor: 'pointer' }} margin={{ top: 8, right: 30, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="timestamp" type="number" domain={['dataMin', 'dataMax']} hide={!showTime} ticks={span >= DAY ? axisTicks(from, to) : undefined} tickFormatter={span >= DAY ? (t: number) => axisLabel(t, from, to) : format} minTickGap={span >= DAY ? 20 : 48} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} />
        <YAxis width={52} tickCount={height < 110 ? 3 : 6} domain={domain ?? ['auto', 'auto']} tick={AXIS_TICK} axisLine={false} tickLine={false} />
        <Tooltip {...TOOLTIP} isAnimationActive={false} labelFormatter={(t) => format(Number(t))} formatter={(v) => [`${Number(v).toFixed(decimals)} ${unit}`, name]} />
        {limits.map((l) => (
          <ReferenceLine key={l.label} y={l.value} stroke={REFERENCE} strokeWidth={1.5} strokeDasharray="6 4" ifOverflow="extendDomain" label={{ value: l.label, position: 'insideBottomLeft', fill: REFERENCE, fontSize: 12 }} />
        ))}
        <Area type="linear" dataKey="value" stroke={SERIES[0]} strokeWidth={2} strokeLinejoin="round" fill={SERIES[0]} fillOpacity={domain?.[0] === 0 ? 0.1 : 0} isAnimationActive={false} activeDot={{ r: 4, stroke: 'var(--rs-surface)', strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
  return <div className="relative" data-unit={unit} {...handlers}>{plot}{clock && <ClockLine from={from} to={to} left={52} right={30} top={8} bottom={showTime ? 30 : 0} />}</div>;
}
