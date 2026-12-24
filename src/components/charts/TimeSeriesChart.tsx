'use client';
import { useId } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { formatDayTime, formatTimestamp } from '@/lib/formatters';

interface TimeSeriesChartProps {
  data: Array<Record<string, number>>;
  dataKey?: string;
  color?: string;
  unit?: string;
  name?: string;
  decimals?: number;
  height?: number;
  showGrid?: boolean;
  showAxis?: boolean;
  showTooltip?: boolean;
  strokeWidth?: number;
  animated?: boolean;
}

export default function TimeSeriesChart({
  data, dataKey = 'value', color = '#06b6d4', unit = '', name = 'Value', decimals = 2,
  height = 200, showGrid = true, showAxis = true, showTooltip = true,
  strokeWidth = 2, animated = false,
}: TimeSeriesChartProps) {
  const gradientId = `ts-${useId().replace(/[^\w-]/g, '')}`;
  const span = data.length > 1 ? data[data.length - 1].timestamp - data[0].timestamp : 0;
  const formatTick = span >= 86_400_000 ? formatDayTime : formatTimestamp;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 5, right: span >= 86_400_000 ? 48 : 28, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.25} />
            <stop offset="95%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        {showGrid && <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />}
        {showAxis && (
          <>
            <XAxis
              dataKey="timestamp"
              minTickGap={40}
              tickFormatter={(v) => formatTick(v)}
              stroke="rgba(255,255,255,0.1)"
              tick={{ fontSize: 11, fill: '#8b9ab0' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              stroke="rgba(255,255,255,0.1)"
              tick={{ fontSize: 11, fill: '#8b9ab0' }}
              axisLine={false}
              tickLine={false}
              width={48}
              domain={['auto', 'auto']}
            />
          </>
        )}
        {showTooltip && (
          <Tooltip
            contentStyle={{
              background: '#1e293b',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '8px',
              fontSize: '12px',
              color: '#f1f5f9',
              fontFamily: 'JetBrains Mono',
            }}
            labelFormatter={(v) => formatTick(v as number)}
            formatter={(v) => [`${Number(v).toFixed(decimals)} ${unit}`, name]}
          />
        )}
        <Area
          type="monotone"
          dataKey={dataKey}
          stroke={color}
          strokeWidth={strokeWidth}
          fill={`url(#${gradientId})`}
          isAnimationActive={animated}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
