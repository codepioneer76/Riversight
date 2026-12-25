'use client';
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import BandChart from '@/components/charts/BandChart';
import LinesChart from '@/components/charts/LinesChart';
import { AXIS_LABEL, AXIS_LINE, AXIS_TICK, GRID, SERIES, TOOLTIP } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { DEMO_THRESHOLDS, type ThresholdMetric } from '@/config/demoThresholds';
import NetworkHeat from '@/features/command/NetworkHeat';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useTelemetryState } from '@/hooks/useTelemetry';
import { episodes, exceedance, groupBy, histogram, lagCorrelation } from '@/lib/analysis/history';
import { SENSOR_METRICS } from '@/lib/constants';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { formatDuration, formatRecordTime } from '@/lib/formatters';
import { DAY, HOUR, recordFor, thin } from '@/lib/simulation/record';
import { summarise } from '@/lib/stats';
import { evaluateMetric } from '@/lib/thresholds/evaluate';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';

const PICK = 'type-td h-9 rounded-control border border-line-strong bg-canvas px-2 text-ink';
const dayLabel = (t: number) => `Day ${Math.round(t / DAY)}`;

export default function HistoryLab() {
  const t = useTelemetryState();
  const { stationId, update } = useWorkspace();
  const [reference, setReference] = useState('STN-005');
  const m = SENSOR_METRICS.find((x) => x.key === t.metric)!, limit = DEMO_THRESHOLDS[m.key];
  const usable = t.stations.filter((s) => s.status === 'active' && s.sensors.includes(m.key));
  const station = usable.find((s) => s.id === stationId) ?? usable[0];
  const other = usable.find((s) => s.id === reference && s.id !== station?.id) ?? usable.find((s) => s.id !== station?.id);
  const { stations, shape, from, to, metric } = t;
  const ownId = `${station?.id ?? ''}`, otherId = `${other?.id ?? ''}`;
  const data = useMemo(() => Object.fromEntries(stations.filter((s) => s.status === 'active').map((s) => [s.id, recordFor(s.id, shape).slice(from / HOUR, to / HOUR + 1)])), [stations, shape, from, to]);
  const rows = useMemo(() => (ownId ? data[ownId].map((r) => ({ t: r.timestamp, v: r[metric] })) : []), [data, ownId, metric]);
  const values = useMemo(() => rows.map((r) => r.v), [rows]);
  const days = useMemo(() => groupBy(rows, DAY), [rows]);
  const curve = useMemo(() => exceedance(values), [values]);
  const bins = useMemo(() => histogram(values, 24), [values]);
  const lag = useMemo(() => (otherId && ownId ? lagCorrelation(data[otherId].map((r) => r[metric]), data[ownId].map((r) => r[metric]), 48) : null), [data, otherId, ownId, metric]);
  const low = limit.direction === 'low-is-worse';
  const spells = useMemo(() => episodes(rows, (v) => evaluateMetric(metric, v) !== 'normal', low ? 'min' : 'max').filter((e) => e.to - e.from >= 2 * HOUR), [rows, metric, low]);
  const s = summarise(values);
  const show = (at: number) => { telemetryStore.setMode('record'); telemetryStore.seek(at); };
  if (!station || !s) return <Workspace title="Historical analytics" data={{ kind: 'simulated', text: '90-day synthetic record.' }}><p className="type-body text-ink-2">No reporting station has a sensor for {m.label.toLowerCase()}. Choose another measure, or turn a station on in Stations and sensors.</p></Workspace>;
  const beyond = values.filter((v) => evaluateMetric(m.key, v) !== 'normal').length;

  return (
    <Workspace title="Historical analytics" data={{ kind: 'simulated', text: '90-day synthetic record. It describes no real season, station or year.' }}
      toolbar={<>
        <select aria-label="Station" value={station.id} onChange={(e) => update({ stationId: e.target.value })} className={PICK}>{usable.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <select aria-label="Measure" value={m.key} onChange={(e) => telemetryStore.setMetric(e.target.value as ThresholdMetric)} className={PICK}>{SENSOR_METRICS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select>
        {t.mode === 'live' && <Button onClick={() => telemetryStore.setMode('record')}>Choose range on the timeline</Button>}
        <Button onClick={() => downloadText('Daily summary.csv', toCsv(['record_day', 'min', 'mean', 'p90', 'max', 'unit', 'note'], days.map((d) => [Math.round(d.t / DAY), d.min, d.mean, d.p90, d.max, m.unit, 'synthetic'])), 'text/csv')}><Download size={15} aria-hidden />Export daily values</Button></>}>
      <PaneGrid className="-m-4 lg:-m-5 xl:grid-cols-2">
        <Pane title={`${m.label} by day`} note={`${station.name}, ${formatRecordTime(t.from)} to ${formatRecordTime(t.to)}. Band: lowest to highest. Line: daily mean.`} className="xl:col-span-2">
          <BandChart rows={days.map((d) => ({ x: d.t, band: [d.min, d.max], value: d.mean }))} bandName="Lowest to highest" valueName="Mean" unit={m.unit} decimals={m.decimals} xFormat={dayLabel} hLine={{ y: limit.warning, label: `Demonstration warning ${limit.warning}` }} vLine={t.mode === 'record' ? Math.floor(t.cursor / DAY) * DAY : undefined} onPick={(x) => show(x)} height={260} />
        </Pane>
        <Pane title="Exceedance curve" note={`${beyond ? ((100 * beyond) / values.length).toFixed(1) : '0'}% of hours are past the warning limit`}>
          <LinesChart rows={thin(curve).map((c) => ({ x: c.percent, v: c.value }))} series={[{ key: 'v', name: m.shortLabel, color: SERIES[0] }]} unit={m.unit} decimals={m.decimals} xDomain={[0, 100]} xTicks={[0, 20, 40, 60, 80, 100]} xLabel="Share of hours at or above, %" yLabel={`${m.shortLabel}, ${m.unit}`} xFormat={(x) => String(Number(x.toFixed(1)))} hLines={[{ y: limit.warning, label: 'Warning' }]} height={270} />
        </Pane>
        <Pane title="Distribution" note={`${values.length} hourly values`}>
          <ResponsiveContainer width="100%" height={270}><BarChart data={bins.map((b) => ({ ...b, mid: (b.from + b.to) / 2 }))} margin={{ top: 10, right: 16, left: 4, bottom: 20 }} barCategoryGap={1}>
            <CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="mid" tickFormatter={(v: number) => v.toFixed(Math.min(1, m.decimals))} minTickGap={30} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} label={{ value: `${m.label}, ${m.unit}`, position: 'insideBottom', offset: -12, ...AXIS_LABEL }} /><YAxis width={46} tick={AXIS_TICK} axisLine={false} tickLine={false} label={{ value: 'Hours', angle: -90, position: 'insideLeft', offset: 10, ...AXIS_LABEL }} />
            <Tooltip {...TOOLTIP} cursor={{ fill: 'var(--rs-interactive)' }} isAnimationActive={false} labelFormatter={(_, p) => { const b = p?.[0]?.payload as { from: number; to: number } | undefined; return b ? `${b.from.toFixed(m.decimals)} to ${b.to.toFixed(m.decimals)} ${m.unit}` : ''; }} formatter={(v) => [`${Number(v)} hours`, station.name]} /><Bar dataKey="count" fill={SERIES[0]} radius={[2, 2, 0, 0]} isAnimationActive={false} />
          </BarChart></ResponsiveContainer>
        </Pane>
        <Pane title="Network over time" note="Click to move the record clock" className="xl:col-span-2"><NetworkHeat stations={t.stations} data={data} metric={m.key} stationId={station.id} cursor={t.mode === 'record' ? t.cursor : undefined} onPick={(id, at) => { update({ stationId: id }); show(at); }} /></Pane>
        <Pane title="Delay between two stations" note={lag?.best && other ? `Best match when ${station.name} follows ${other.name} by ${lag.best.lag} h` : undefined} actions={other && <label className="type-metric flex items-center gap-2 text-ink-2">Upstream or reference<select value={other.id} onChange={(e) => setReference(e.target.value)} className="type-td h-8 rounded-control border border-line-strong bg-canvas px-2 text-ink">{usable.filter((x) => x.id !== station.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}>
          {lag && lag.series.length > 0 ? <><LinesChart rows={lag.series.map((x) => ({ x: x.lag, r: x.r }))} series={[{ key: 'r', name: 'Correlation', color: SERIES[0] }]} unit="" decimals={3} xLabel="Delay, hours" yLabel="Correlation" xFormat={(x) => `${x}`} vLines={lag.best ? [{ x: lag.best.lag, label: `${lag.best.lag} h` }] : []} height={230} /><p className="type-caption text-ink-2">The record was drawn with fixed delays between stations, so this recovers the drawing. On real data the best match only suggests a travel time.</p></> : <p className="type-body text-ink-2">A second station with this sensor is needed.</p>}
        </Pane>
        <Pane title="Spells past the warning limit" note={`${spells.length}, each at least 2 hours`} pad={false}>
          {spells.length === 0 ? <p className="type-body p-4 text-ink-2">None in this range.</p> : (
            <Table inset caption="Spells past the warning limit" columns={[{ label: 'Began' }, { label: 'Lasted' }, { label: low ? 'Lowest' : 'Peak', numeric: true }, { label: 'At' }, { label: 'Show', hidden: true }]}>
              {spells.map((e) => <tr key={e.from}><RowHead className="py-2">{formatRecordTime(e.from)}</RowHead><Cell className="py-2">{formatDuration(e.to - e.from)}</Cell><Cell numeric className="py-2">{e.peak.toFixed(m.decimals)} {m.unit}</Cell><Cell className="py-2">{formatRecordTime(e.peakAt)}</Cell><Cell className="py-1 text-right"><Button className="h-8" onClick={() => show(e.peakAt)}>Go to {low ? 'low' : 'peak'}</Button></Cell></tr>)}
            </Table>)}
        </Pane>
      </PaneGrid>
      <Inspector title={m.label} subtitle={`${station.name}, ${m.unit}`}>
        <InspectorSection title="In this range"><PropertyList items={[['Lowest', s.min.toFixed(m.decimals)], ['10th percentile', s.p10.toFixed(m.decimals)], ['Median', s.median.toFixed(m.decimals)], ['Mean', s.mean.toFixed(m.decimals)], ['90th percentile', s.p90.toFixed(m.decimals)], ['Highest', s.max.toFixed(m.decimals)], ['Std. deviation', s.sd.toFixed(m.decimals + 1)]]} /></InspectorSection>
        <InspectorSection title="How the curves are made"><p className="type-caption text-ink-2">Exceedance is rank divided by (n + 1). The delay chart is the Pearson correlation after moving one series by each number of hours. Neighbouring hours are alike, so these are descriptions, not significance tests.</p></InspectorSection>
      </Inspector>
    </Workspace>
  );
}
