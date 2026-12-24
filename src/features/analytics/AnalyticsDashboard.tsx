'use client';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import TimeSeriesChart from '@/components/charts/TimeSeriesChart';
import { AXIS_LINE, AXIS_TICK, GRID, SERIES, TOOLTIP } from '@/components/charts/theme';
import Panel from '@/components/ui/Panel';
import { ProvenanceNote } from '@/components/ui/Provenance';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { MONTHLY_PARAMETERS, monthlySeries, type MonthlyParameter } from '@/data/mockAnalytics';
import { mockStations } from '@/data/mockStations';
import { generateTimeSeriesData } from '@/data/mockTelemetry';
import { useHydrated } from '@/hooks/useHydrated';
import { SENSOR_METRICS } from '@/lib/constants';
import { formatDuration } from '@/lib/formatters';

const HOUR = 3_600_000;
const POINTS = 49; // 48 intervals, so the span is exactly 48 hours
const PARAMETERS = (Object.keys(MONTHLY_PARAMETERS) as MonthlyParameter[]).map((k) => ({ value: k, label: MONTHLY_PARAMETERS[k].label }));

export default function AnalyticsDashboard() {
  const hydrated = useHydrated();
  return (
    <div className="space-y-5">
      <ProvenanceNote kind="simulated">All values come from fixed formulas, so they are reproducible. They describe no real season, station or year.</ProvenanceNote>
      <div className="grid min-h-[17.5rem] grid-cols-1 gap-5 lg:grid-cols-2">
        {hydrated && <Trend id="level" title="Water level" base={5.2} variation={1.5} />}
        {hydrated && <Trend id="lad" title="LAD" base={3.5} variation={0.8} />}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7"><Seasonal /></div>
        <div className="xl:col-span-5"><Coverage /></div>
      </div>
    </div>
  );
}

function Trend({ id, title, base, variation }: { id: string; title: string; base: number; variation: number }) {
  const [now] = useState(() => Date.now());
  const data = useMemo(() => generateTimeSeriesData(id, base, variation, POINTS, HOUR, now), [id, base, variation, now]);
  return (
    <Panel title={`${title} (m)`} description={`Last ${formatDuration(data[data.length - 1].timestamp - data[0].timestamp)}, hourly`}>
      <TimeSeriesChart data={data} height={210} unit="m" name={title} />
    </Panel>
  );
}

function Seasonal() {
  const [parameter, setParameter] = useState<MonthlyParameter>('waterLevel');
  const p = MONTHLY_PARAMETERS[parameter];
  return (
    <Panel className="h-full" title={`Monthly pattern: ${p.label} (${p.unit})`} description="One sample value for each month">
      <ToggleGroup label="Parameter" options={PARAMETERS} selected={[parameter]} onToggle={setParameter} />
      <ResponsiveContainer width="100%" height={280} className="mt-4">
        <BarChart data={monthlySeries(parameter)} margin={{ top: 5, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="month" tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} interval="preserveStartEnd" />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={48} />
          <Tooltip {...TOOLTIP} isAnimationActive={false} cursor={{ fill: 'var(--rs-interactive)', opacity: 0.5 }} formatter={(v) => [`${Number(v).toFixed(p.decimals)} ${p.unit}`, p.label]} />
          <Bar dataKey="value" fill={SERIES[0]} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </Panel>
  );
}

function Coverage() {
  return (
    <Panel flush className="h-full" title="Simulated sensors by station" description="Uptime and data quality are absent because nothing real is transmitted">
      <Table inset caption="Simulated sensors by station" columns={[{ label: 'Station' }, { label: 'Status' }, { label: `Sensors of ${SENSOR_METRICS.length}`, numeric: true }]}>
        {mockStations.map((s) => (
          <tr key={s.id} className="h-12">
            <RowHead>{s.name}</RowHead>
            <Cell><Status tone={s.status === 'active' ? 'ok' : 'warn'}><span className="capitalize">{s.status}</span></Status></Cell>
            <Cell numeric>{s.sensors.length}</Cell>
          </tr>
        ))}
      </Table>
    </Panel>
  );
}
