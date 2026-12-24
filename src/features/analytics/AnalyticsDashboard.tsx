'use client';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import GlassCard from '@/components/ui/GlassCard';
import Notice from '@/components/ui/Notice';
import TimeSeriesChart from '@/components/charts/TimeSeriesChart';
import { AXIS_TICK, GRID_STROKE, TOOLTIP_STYLE } from '@/components/charts/theme';
import { MONTHLY_PARAMETERS, monthlySeries, type MonthlyParameter } from '@/data/mockAnalytics';
import { mockStations } from '@/data/mockStations';
import { generateTimeSeriesData } from '@/data/mockTelemetry';
import { useHydrated } from '@/hooks/useHydrated';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS } from '@/lib/constants';
import { formatDuration } from '@/lib/formatters';

const HOUR = 3_600_000;
const POINTS = 49; // 48 intervals, so the span is exactly 48 hours

export default function AnalyticsDashboard() {
  const hydrated = useHydrated();
  return (
    <div className="space-y-6">
      <Notice>All values come from fixed formulas, so they are reproducible. They describe no real season, station or year.</Notice>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-72">
        {hydrated && <Trend id="level" title="Water level" unit="m" base={5.2} variation={1.5} color="#3b82f6" />}
        {hydrated && <Trend id="lad" title="LAD" unit="m" base={3.5} variation={0.8} color="#06b6d4" />}
      </div>
      <Seasonal />
      <Coverage />
    </div>
  );
}

function Trend({ id, title, unit, base, variation, color }: { id: string; title: string; unit: string; base: number; variation: number; color: string }) {
  const [now] = useState(() => Date.now());
  const data = useMemo(() => generateTimeSeriesData(id, base, variation, POINTS, HOUR, now), [id, base, variation, now]);
  return (
    <GlassCard hover={false}>
      <h2 className="font-semibold text-text-primary mb-3">{title}, last {formatDuration(data[data.length - 1].timestamp - data[0].timestamp)}</h2>
      <TimeSeriesChart data={data} color={color} height={210} unit={unit} name={title} />
    </GlassCard>
  );
}

function Seasonal() {
  const [parameter, setParameter] = useState<MonthlyParameter>('waterLevel');
  const p = MONTHLY_PARAMETERS[parameter];
  return (
    <GlassCard hover={false}>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <h2 className="font-semibold text-text-primary">Sample monthly pattern: {p.label.toLowerCase().replace('lad', 'LAD')} ({p.unit})</h2>
        <div role="group" aria-label="Parameter" className="flex flex-wrap gap-2">
          {(Object.keys(MONTHLY_PARAMETERS) as MonthlyParameter[]).map((k) => (
            <button key={k} type="button" aria-pressed={k === parameter} onClick={() => setParameter(k)}
              className={cn('h-9 px-3 rounded-lg border text-sm', k === parameter ? 'border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan' : 'border-border-glass text-text-secondary hover:text-text-primary')}>
              {MONTHLY_PARAMETERS[k].label}
            </button>
          ))}
        </div>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={monthlySeries(parameter)} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} vertical={false} />
          <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={48} />
          <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.03)' }} formatter={(v) => [`${Number(v).toFixed(p.decimals)} ${p.unit}`, p.label]} />
          <Bar dataKey="value" fill={p.color} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </GlassCard>
  );
}

function Coverage() {
  return (
    <GlassCard hover={false}>
      <h2 className="font-semibold text-text-primary">Simulated sensors by station</h2>
      <p className="text-sm text-text-secondary mt-1 mb-4">Uptime and data quality are not shown because no real transmission is measured.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-text-tertiary"><tr className="border-b border-border-glass">
            <th scope="col" className="py-2 pr-6 font-medium">Station</th>
            <th scope="col" className="py-2 pr-6 font-medium">Status</th>
            <th scope="col" className="py-2 font-medium">Sensors</th>
          </tr></thead>
          <tbody>
            {mockStations.map((s) => (
              <tr key={s.id} className="border-b border-border-subtle">
                <th scope="row" className="py-2.5 pr-6 font-normal text-text-primary whitespace-nowrap">{s.name}</th>
                <td className="pr-6 capitalize text-text-secondary">{s.status}</td>
                <td className="font-mono text-text-primary">{s.sensors.length} of {SENSOR_METRICS.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
}
