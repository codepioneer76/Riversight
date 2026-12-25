'use client';
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import Link from 'next/link';
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import LinesChart, { LineKey, type Row } from '@/components/charts/LinesChart';
import TimeSeriesChart from '@/components/charts/TimeSeriesChart';
import { AXIS_LABEL, AXIS_LINE, AXIS_TICK, GRID, SERIES, TOOLTIP } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import { SelectField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import Status, { type Tone } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { useDatasets } from '@/data/datasetStore';
import { sedimentZones } from '@/data/riverGeoJSON';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useRangeReadings, useTelemetryState } from '@/hooks/useTelemetry';
import type { TelemetryReading } from '@/types/telemetry';
import { thin } from '@/lib/simulation/record';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { exportTime, formatDuration } from '@/lib/formatters';
import { gradationSummary, type SievePoint } from '@/lib/sediment/gradation';
import { loadSeries, toTonnesPerDay } from '@/lib/sediment/load';
import { correlation, summarise } from '@/lib/stats';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';

const TONES: Record<(typeof sedimentZones)[number]['severity'], Tone> = { critical: 'crit', high: 'warn', moderate: 'info', low: 'ok' };
const NONE: TelemetryReading[] = [];
const zones = [...sedimentZones].sort((a, b) => a.fromKm - b.fromKm);
const SIEVES = [0.01, 0.1, 1, 10, 100];

export default function SedimentWorkspace() {
  const { stationId, update } = useWorkspace();
  const series = useDatasets('time-series');
  const [source, setSource] = useState('');
  const [columns, setColumns] = useState<[number, number]>([0, 0]);
  const dataset = series.find((d) => d.id === source) ?? null;
  const { stations, mode, cursor } = useTelemetryState();
  const usable = stations.filter((s) => s.status === 'active' && s.sensors.includes('discharge') && s.sensors.includes('sedimentConcentration'));
  const station = usable.find((s) => s.id === stationId) ?? usable[0];
  const history = useRangeReadings()[station?.id ?? ''] ?? NONE;
  const record = mode === 'record' && !dataset;
  const [c, q] = columns;
  const readings = useMemo(() => (dataset ? (c > 0 && q > 0 ? dataset.rows.map((r) => ({ timestamp: r[0], sedimentConcentration: r[c], discharge: r[q] })) : []) : history), [dataset, c, q, history]);
  const loads = useMemo(() => loadSeries(readings), [readings]);
  const stats = summarise(loads.map((l) => l.load));
  const r = correlation(readings.map((x) => x.discharge), readings.map((x) => x.sedimentConcentration));
  const total = loads.length ? loads[loads.length - 1].cumulative : 0;
  const span = loads.length > 1 ? loads[loads.length - 1].timestamp - loads[0].timestamp : 0;

  return (
    <Workspace title="Sediment" data={dataset ? { kind: 'none', text: `Your dataset “${dataset.name}”. Source: ${dataset.source}` } : { kind: 'simulated', text: 'Concentration and discharge are drawn or generated, so any link between them is part of the drawing.' }}
      toolbar={
        <>
          <label className="type-metric flex items-center gap-2 text-ink-2">Source
            <select value={dataset ? source : station?.id ?? ''} onChange={(e) => { const v = e.target.value; if (stations.some((x) => x.id === v)) { setSource(''); update({ stationId: v }); } else { setSource(v); setColumns([0, 0]); } }} className="type-td h-9 max-w-60 rounded-control border border-line-strong bg-canvas px-2 text-ink">
              <optgroup label="Simulated stations">{usable.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
              {series.length > 0 && <optgroup label="Your datasets">{series.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup>}
            </select>
          </label>
          <Button disabled={!loads.length} onClick={() => downloadText('Sediment load.csv', toCsv(['time', 'load_kg_s', 'cumulative_t'], loads.map((l) => [exportTime(l.timestamp), l.load, l.cumulative])), 'text/csv')}><Download size={15} aria-hidden />Export</Button>
        </>
      }>
      <PaneGrid className="-m-4 lg:-m-5 xl:grid-cols-3">
        {dataset && (
          <Pane title="Which columns to use" className="xl:col-span-3"><div className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
            {(['Concentration, in mg/L', 'Discharge, in m³/s'] as const).map((label, k) => <SelectField key={label} label={label} value={columns[k]} onChange={(e) => setColumns(k === 0 ? [Number(e.target.value), q] : [c, Number(e.target.value)])}><option value={0} disabled>Choose a column</option>{dataset.columns.slice(1).map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</SelectField>)}
          </div><p className="type-caption mt-2 text-ink-2">The program cannot check units. Convert the file first if its units differ.</p></Pane>
        )}
        <Pane title="Suspended load" note="kg/s" className="xl:col-span-2">
          {loads.length > 1 ? <TimeSeriesChart cursor={record ? cursor : undefined} onPick={record ? telemetryStore.seek : undefined} data={thin(loads).map((l) => ({ timestamp: l.timestamp, value: l.load }))} name="Suspended load" unit="kg/s" decimals={0} height={250} /> : <p className="type-body text-ink-2">{dataset ? 'Choose both columns to calculate the load.' : 'Waiting for readings.'}</p>}
        </Pane>
        <Pane title="Concentration and discharge" note={r === null ? undefined : `r = ${r.toFixed(2)}, ${readings.length} readings`}>
          <ResponsiveContainer width="100%" height={250}>
            <ScatterChart margin={{ top: 8, right: 14, bottom: 20, left: 0 }}>
              <CartesianGrid stroke={GRID} />
              <XAxis dataKey="discharge" type="number" name="Discharge" domain={['auto', 'auto']} tickFormatter={(v) => String(Math.round(v))} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} label={{ value: 'Discharge, m³/s', position: 'insideBottom', offset: -12, ...AXIS_LABEL }} />
              <YAxis dataKey="sedimentConcentration" type="number" name="Concentration" domain={['auto', 'auto']} width={62} tickFormatter={(v) => String(Math.round(v))} tick={AXIS_TICK} axisLine={false} tickLine={false} label={{ value: 'mg/L', angle: -90, position: 'insideLeft', offset: 8, ...AXIS_LABEL }} />
              <Tooltip {...TOOLTIP} isAnimationActive={false} formatter={(v, n) => `${Number(v).toFixed(0)} ${n === 'Discharge' ? 'm³/s' : 'mg/L'}`} />
              <Scatter data={thin(readings, 600)} fill={SERIES[0]} fillOpacity={0.7} isAnimationActive={false} />
            </ScatterChart>
          </ResponsiveContainer>
        </Pane>
        <Gradation />
        <Pane title="Sample sediment zones" note="Invented values, no survey" pad={false} className="xl:col-span-3" actions={<Link href="/gis" className="type-meta text-accent underline underline-offset-2">See them on the map</Link>}>
          <Table inset caption="Sample sediment zones" columns={[{ label: 'Zone' }, { label: 'River km' }, { label: 'Sample level' }, { label: 'Score of 100', numeric: true }, { label: 'Rate (mm/yr)', numeric: true }]}>
            {zones.map((z) => <tr key={z.id}><RowHead>{z.name}</RowHead><Cell>{z.fromKm} to {z.toKm}</Cell><Cell><Status tone={TONES[z.severity]}><span className="capitalize">{z.severity}</span></Status></Cell><Cell numeric>{z.riskScore}</Cell><Cell numeric>{z.accumulationRate.toFixed(1)}</Cell></tr>)}
          </Table>
        </Pane>
      </PaneGrid>
      <Inspector title="Suspended load" subtitle={dataset?.name ?? station?.name ?? 'No station with both sensors'}>
        <InspectorSection>{stats ? <PropertyList items={[[record ? 'End of range' : 'Now', loads[loads.length - 1].load.toFixed(0), 'kg/s'], ['Mean', stats.mean.toFixed(0), 'kg/s'], ['Highest', stats.max.toFixed(0), 'kg/s'], ['Mean as a daily rate', toTonnesPerDay(stats.mean).toLocaleString('en-IN', { maximumFractionDigits: 0 }), 't/day'], [`Carried in ${formatDuration(span)}`, total.toFixed(1), 't']]} /> : <p className="type-body text-ink-2">No readings yet.</p>}</InspectorSection>
        <InspectorSection title="How it is found"><p className="type-equation text-ink">Load = C × Q / 1000</p><p className="type-caption mt-1.5 text-ink-2">C in mg/L and Q in m³/s give kg/s. This is unit arithmetic. It treats one concentration as the average of the whole section and leaves out sediment moving along the bed. The total uses the trapezoidal rule.</p></InspectorSection>
      </Inspector>
    </Workspace>
  );
}

function Gradation() {
  const samples = useDatasets('gradation');
  const [shown, setShown] = useState<string[]>([]);
  const list = samples.slice(-3).length && shown.length === 0 ? samples.slice(-1) : samples.filter((s) => shown.includes(s.id)).slice(0, 3);
  const points = (rows: number[][]): SievePoint[] => rows.map(([size, finer]) => ({ size, finer }));
  const rows: Row[] = [...new Set(list.flatMap((d) => d.rows.map((x) => x[0])))].sort((a, b) => a - b).map((x) => ({ x, ...Object.fromEntries(list.map((d) => [d.id, d.rows.find((v) => v[0] === x)?.[1] ?? null])) }));
  const series = list.map((d, i) => ({ key: d.id, name: d.name, color: SERIES[i] }));
  const toggle = (id: string) => { const now = list.map((d) => d.id); setShown(now.includes(id) ? (now.length > 1 ? now.filter((x) => x !== id) : now) : [...now, id].slice(-3)); };
  if (samples.length === 0) return <Pane title="Grain size" className="xl:col-span-3"><p className="type-body max-w-[75ch] text-ink-2">Import a sieve analysis to draw its grain size curve and find sizes such as D50. The file needs two columns: sieve size in mm and percent finer. <Link href="/data?kind=gradation" className="text-accent underline underline-offset-2">Import a sieve analysis</Link></p></Pane>;
  return (
    <Pane title="Grain size" note="Percent finer by mass" className="xl:col-span-3" actions={samples.map((d) => <Button key={d.id} className="h-8" aria-pressed={list.includes(d)} onClick={() => toggle(d.id)}>{list.includes(d) ? '✓ ' : ''}{d.name}</Button>)}>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div><LineKey series={series} /><LinesChart rows={rows} series={series} dots unit="%" decimals={1} xScale="log" xDomain={[0.01, 100]} xTicks={SIEVES} yDomain={[0, 100]} xLabel="Grain size, mm (logarithmic)" yLabel="Finer, %" xFormat={(x) => `${x} mm`} height={260} /></div>
        <Table caption="Grain sizes in millimetres" columns={[{ label: 'Sample' }, ...['D10', 'D16', 'D50', 'D84', 'D90', 'Cu', 'Cc'].map((label) => ({ label, numeric: true }))]}>
          {list.map((d) => { const g = gradationSummary(points(d.rows)); const f = (v: number | null) => (v === null ? 'Outside' : v.toFixed(v < 1 ? 3 : 2)); return <tr key={d.id}><RowHead>{d.name}</RowHead>{([10, 16, 50, 84, 90] as const).map((k) => <Cell key={k} numeric>{f(g.d[k])}</Cell>)}<Cell numeric>{g.uniformity === null ? 'n/a' : g.uniformity.toFixed(1)}</Cell><Cell numeric>{g.curvature === null ? 'n/a' : g.curvature.toFixed(1)}</Cell></tr>; })}
        </Table>
      </div>
      <p className="type-caption mt-2 text-ink-2">Sizes are read between sieves on a logarithmic scale. “Outside” means the size lies beyond the sieves used, and the program does not extend the curve.</p>
    </Pane>
  );
}
