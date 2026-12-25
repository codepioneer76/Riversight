'use client';
import { useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AXIS_LABEL, AXIS_LINE, AXIS_TICK, GRID, REFERENCE, TOOLTIP } from './theme';

export interface Series { key: string; name: string; color: string; dashed?: boolean }
export type Row = Record<string, number | null> & { x: number };

interface LinesChartProps {
  rows: Row[];
  series: Series[];
  height?: number;
  xLabel?: string;
  yLabel?: string;
  unit: string;
  decimals?: number;
  xFormat?: (x: number) => string;
  /** For the axis, when it should be shorter than in the tooltip. */
  tickFormat?: (x: number) => string;
  xScale?: 'linear' | 'log';
  xDomain?: [number | 'dataMin', number | 'dataMax'];
  xTicks?: number[];
  yDomain?: [number | 'auto', number | 'auto'];
  reversedY?: boolean;
  dots?: boolean;
  hLines?: Array<{ y: number; label: string }>;
  vLines?: Array<{ x: number; label: string }>;
  bands?: Array<{ from: number; to: number }>;
  /** Periods without readings, shaded in grey. */
  gaps?: Array<{ from: number; to: number }>;
  /** Leaves a break where a value is missing, instead of drawing across it. */
  breaks?: boolean;
  /** Charts with the same id show their tooltips together. */
  syncId?: string;
  onPick?: (x: number) => void;
  /** Dragging across the plot chooses a part of it. */
  onZoom?: (from: number, to: number) => void;
}

const plain = (x: number) => String(Number(x.toPrecision(6)));

/** Up to three lines on one pair of axes. Lines are named above the plot by LineKey. */
export default function LinesChart({ rows, series, height = 260, xLabel, yLabel, unit, decimals = 2, xFormat = plain, tickFormat = xFormat, xScale = 'linear', xDomain = ['dataMin', 'dataMax'], xTicks, yDomain = ['auto', 'auto'], reversedY, dots, hLines = [], vLines = [], bands = [], gaps = [], breaks, syncId, onPick, onZoom }: LinesChartProps) {
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null);
  const label = (s: unknown) => { const v = (s as { activeLabel?: string | number } | null)?.activeLabel; return v === undefined ? null : Number(v); };
  const release = () => {
    if (!drag) return;
    setDrag(null);
    const [a, b] = [Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)];
    if (a !== b) onZoom?.(a, b); else onPick?.(a);
  };
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={rows} syncId={syncId} syncMethod="value" margin={{ top: 10, right: 24, left: 4, bottom: xLabel ? 20 : 4 }} style={{ ...(onPick && { cursor: onZoom ? 'crosshair' : 'pointer' }), userSelect: 'none' }}
        onClick={(s) => { const x = label(s); if (!onZoom && onPick && x !== null) onPick(x); }}
        onMouseDown={(s) => { const x = label(s); if (onZoom && x !== null) setDrag({ a: x, b: x }); }}
        onMouseMove={(s) => { const x = label(s); if (drag && x !== null && x !== drag.b) setDrag({ ...drag, b: x }); }}
        onMouseUp={release} onMouseLeave={() => setDrag(null)}>
        <CartesianGrid stroke={GRID} vertical={xScale === 'log'} />
        <XAxis dataKey="x" type="number" scale={xScale} domain={xDomain} ticks={xTicks} allowDataOverflow={xScale === 'log' || xDomain[0] !== 'dataMin'} tickFormatter={tickFormat} minTickGap={36} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} label={xLabel ? { value: xLabel, position: 'insideBottom', offset: -12, ...AXIS_LABEL } : undefined} />
        <YAxis width={yLabel ? 62 : 52} domain={yDomain} reversed={reversedY} tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={plain} label={yLabel ? { value: yLabel, angle: -90, position: 'insideLeft', offset: 8, style: { textAnchor: 'middle' }, ...AXIS_LABEL } : undefined} />
        {gaps.map((g) => <ReferenceArea key={`g${g.from}`} x1={g.from} x2={g.to} fill="var(--rs-ink-muted)" fillOpacity={0.16} ifOverflow="hidden" />)}
        {bands.map((b) => <ReferenceArea key={b.from} x1={b.from} x2={b.to} fill="var(--rs-crit)" fillOpacity={0.12} />)}
        <Tooltip {...TOOLTIP} isAnimationActive={false} labelFormatter={(x) => xFormat(Number(x))} formatter={(v, n) => [`${Number(v).toFixed(decimals)} ${unit}`, n]} />
        {hLines.map((l) => <ReferenceLine key={l.label} y={l.y} stroke={REFERENCE} strokeDasharray="6 4" ifOverflow="extendDomain" label={{ value: l.label, position: 'insideBottomLeft', fill: REFERENCE, fontSize: 12 }} />)}
        {vLines.map((l) => <ReferenceLine key={l.label} x={l.x} stroke="var(--rs-ink)" strokeWidth={1.25} label={{ value: l.label, position: 'insideTopRight', fill: REFERENCE, fontSize: 12 }} />)}
        {series.map((s) => <Line key={s.key} dataKey={s.key} name={s.name} type="linear" stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? '6 4' : undefined} dot={dots ? { r: 3.5, fill: s.color, strokeWidth: 0 } : false} connectNulls={!breaks} isAnimationActive={false} activeDot={{ r: 4, stroke: 'var(--rs-surface)', strokeWidth: 2 }} />)}
        {drag && drag.a !== drag.b && <ReferenceArea x1={drag.a} x2={drag.b} fill="var(--rs-accent)" fillOpacity={0.18} />}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function LineKey({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="type-caption flex flex-wrap gap-x-5 gap-y-1 text-ink-2">
      {series.map((s) => <li key={s.key} className="flex items-center gap-2"><span aria-hidden className="w-4 border-t-2" style={{ borderColor: s.color, borderStyle: s.dashed ? 'dashed' : 'solid' }} />{s.name}</li>)}
    </ul>
  );
}
