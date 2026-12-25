'use client';
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import BandChart from '@/components/charts/BandChart';
import LinesChart from '@/components/charts/LinesChart';
import { AXIS_LABEL, AXIS_LINE, AXIS_TICK, GRID, SERIES, TOOLTIP } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import RangeControls from '@/components/ui/RangeControls';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { useAnalysis } from '@/data/analysisStore';
import NetworkHeat from '@/features/command/NetworkHeat';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useDataLabel, useTelemetryState } from '@/hooks/useTelemetry';
import { aggregate, episodes, exceedance, histogram, lagCorrelation } from '@/lib/analysis/history';
import { SENSOR_METRICS } from '@/lib/constants';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { exportTime, formatDuration } from '@/lib/formatters';
import { judge, limitLines } from '@/lib/rules/rules';
import { between, coverage, toGrid } from '@/lib/series/archive';
import { prepare } from '@/lib/series/prepare';
import { DAY, HOUR, thin } from '@/lib/simulation/record';
import { summarise } from '@/lib/stats';
import { PERIODS, axisLabel, axisTicks, formatMoment, formatPeriod, formatSpan, zoneName, type Period } from '@/lib/timeAxis';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';

const PICK = 'type-td max-w-52 h-9 rounded-control border border-line-strong bg-canvas px-2 text-ink';
const PLURAL: Record<Period, string> = { hour: 'hourly', day: 'daily', week: 'weekly', month: 'monthly' };

export default function HistoryLab() {
  const t = useTelemetryState();
  const label = useDataLabel('90-day synthetic record. It describes no real season, station or year.');
  const { stationId, update } = useWorkspace();
  const { reference, dropFlagged, change } = useAnalysis();
  const [by, setBy] = useState<Period>('day');
  const { stations, archive, from, to, metric, rules, mode } = t;
  const m = SENSOR_METRICS.find((x) => x.key === metric)!;
  const usable = stations.filter((s) => s.status === 'active' && s.sensors.includes(m.key));
  const station = usable.find((s) => s.id === stationId) ?? usable[0];
  const other = usable.find((s) => s.id === reference && s.id !== station?.id) ?? usable.find((s) => s.id !== station?.id);
  const ownId = `${station?.id ?? ''}`, otherId = `${other?.id ?? ''}`;
  const data = useMemo(() => Object.fromEntries(stations.filter((s) => s.status === 'active').map((s) => [s.id, between(archive.rows(s.id), from, to)])), [stations, archive, from, to]);
  const step = ownId ? archive.step(ownId, metric) : HOUR;
  const ready = useMemo(() => prepare(data[ownId] ?? [], metric, step, { dropFlagged, period: null }), [data, ownId, metric, step, dropFlagged]);
  const rows = ready.points, values = useMemo(() => rows.map((r) => r.v), [rows]);
  const groups = useMemo(() => aggregate(rows, by, step), [rows, by, step]);
  const curve = useMemo(() => exceedance(values), [values]);
  const bins = useMemo(() => histogram(values, 24), [values]);
  const lagStep = Math.max(step, otherId ? archive.step(otherId, metric) : step), most = Math.max(14, Math.min(96, Math.round((2 * DAY) / lagStep)));
  const lag = useMemo(() => {
    if (!otherId || !ownId) return null;
    const p = prepare(data[otherId] ?? [], metric, lagStep, { dropFlagged, period: null }).points;
    return lagCorrelation(toGrid(p, from, to, lagStep), toGrid(rows, from, to, lagStep), most);
  }, [data, otherId, ownId, metric, lagStep, most, rows, from, to, dropFlagged]);
  const own = rules.for(ownId, metric), low = own[0]?.side === 'below';
  const spells = useMemo(() => episodes(rows, (v) => { const s = judge(own, v).state; return s === 'warning' || s === 'critical'; }, low ? 'min' : 'max', 3 * step).filter((e) => e.to - e.from >= 2 * step), [rows, own, low, step]);
  const s = summarise(values);
  const show = (at: number) => { if (mode === 'live') telemetryStore.setMode('record'); telemetryStore.seek(at); };
  const pickers = <>
    {usable.length > 0 && <select aria-label="Station" value={station.id} onChange={(e) => update({ stationId: e.target.value })} className={PICK}>{usable.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
    <select aria-label="Measure" value={m.key} onChange={(e) => telemetryStore.setMetric(e.target.value as ThresholdMetric)} className={PICK}>{SENSOR_METRICS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select>
    {mode === 'live' ? <Button onClick={() => telemetryStore.setMode('record')}>Choose range on the timeline</Button> : <RangeControls />}</>;
  if (!station || !s) return <Workspace title="Historical analytics" data={label} toolbar={pickers}><p className="type-body text-ink-2">{station ? `${station.name} has no readings of ${m.label.toLowerCase()} in this range. Widen it, or choose another measure.` : `No station here measures ${m.label.toLowerCase()}. Choose another measure.`}</p></Workspace>;

  const warning = limitLines(own).filter((l) => l.severity === 'warning'), beyond = values.filter((v) => ['warning', 'critical'].includes(judge(own, v).state)).length;
  const share = coverage(rows, Math.max(from, archive.start), Math.min(to, archive.end), step), thinnest = groups.filter((g) => g.coverage < 0.75);
  const exportGroups = (json: boolean) => {
    const list = groups.map((g) => ({ start: exportTime(g.t), min: g.min, mean: g.mean, p90: g.p90, max: g.max, readings: g.count, present: Number(g.coverage.toFixed(3)) })), note = mode === 'data' ? 'imported by the user' : 'simulated';
    if (json) return downloadText('Summary by period.json', JSON.stringify({ application: 'RIVERSIGHT', station: station.name, measure: m.key, unit: m.unit, period: by, timeZone: mode === 'data' ? zoneName() : 'record days', data: note, sources: archive.sources(station.id).map((x) => ({ name: x.name, source: x.source, nature: x.nature })), flaggedReadingsLeftOut: dropFlagged, statistics: s, periods: list }, null, 1), 'application/json');
    downloadText('Summary by period.csv', toCsv(['period_start', 'min', 'mean', 'p90', 'max', 'readings', 'share_present', 'unit', 'data'], list.map((g) => [g.start, g.min, g.mean, g.p90, g.max, g.readings, g.present, m.unit, note])), 'text/csv');
  };

  return (
    <Workspace title="Historical analytics" data={label} toolbar={pickers}>
      <PaneGrid className="-m-4 lg:-m-5 xl:grid-cols-2">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-surface px-4 py-2.5 xl:col-span-2">
          <ToggleGroup label="Group by" options={(Object.keys(PERIODS) as Period[]).map((value) => ({ value, label: PERIODS[value] }))} selected={[by]} onToggle={setBy} />
          <label className="type-body flex items-center gap-2 text-ink"><input type="checkbox" checked={dropFlagged} onChange={(e) => change({ dropFlagged: e.target.checked })} className="size-4 accent-(--rs-accent)" />Leave out flagged readings{dropFlagged && <span className="type-caption text-ink-2">{ready.dropped} left out</span>}</label>
          <span className="ml-auto flex gap-2"><Button className="h-8" onClick={() => exportGroups(false)}><Download size={14} aria-hidden />CSV</Button><Button className="h-8" onClick={() => exportGroups(true)}><Download size={14} aria-hidden />JSON</Button></span>
        </div>
        <Pane title={`${m.label}, ${PLURAL[by]}`} note={`${station.name}, ${formatSpan(from, to)}. Band: lowest to highest. Line: mean.${mode === 'data' ? ` ${by === 'hour' ? 'Times' : 'Days'} are in ${zoneName()}.` : ''}`} className="xl:col-span-2">
          <BandChart rows={thin(groups, 500).map((d) => ({ x: d.t, band: [d.min, d.max], value: d.mean }))} bandName="Lowest to highest" valueName="Mean" unit={m.unit} decimals={m.decimals} xFormat={(x) => formatPeriod(x, by)} tickFormat={(x) => axisLabel(x, from, to)} xTicks={axisTicks(from, to)} hLine={warning[0] && { y: warning[0].value, label: warning[0].label }} vLine={mode !== 'live' ? t.cursor : undefined} onPick={show} height={260} />
          <p className="type-caption mt-1 text-ink-2">{Math.round(share * 100)}% of the readings expected in this range are there, at one every {formatDuration(step)}.{thinnest.length > 0 && ` ${thinnest.length} of ${groups.length} periods have less than three quarters of theirs, so their means are weaker: ${thinnest.slice(0, 3).map((g) => formatPeriod(g.t, by)).join('; ')}${thinnest.length > 3 ? ' and others' : ''}.`}</p>
        </Pane>
        <Pane title="Exceedance curve" note={own.length ? `${((100 * beyond) / values.length).toFixed(1)}% of readings meet a rule` : 'No rule is set for this measure'}>
          <LinesChart rows={thin(curve).map((c) => ({ x: c.percent, v: c.value }))} series={[{ key: 'v', name: m.shortLabel, color: SERIES[0] }]} unit={m.unit} decimals={m.decimals} xDomain={[0, 100]} xTicks={[0, 20, 40, 60, 80, 100]} xLabel="Share of readings at or above, %" yLabel={`${m.shortLabel}, ${m.unit}`} xFormat={(x) => String(Number(x.toFixed(1)))} hLines={warning.map((l) => ({ y: l.value, label: l.label }))} height={270} />
        </Pane>
        <Pane title="Distribution" note={`${values.length} readings`}>
          <ResponsiveContainer width="100%" height={270}><BarChart data={bins.map((b) => ({ ...b, mid: (b.from + b.to) / 2 }))} margin={{ top: 10, right: 16, left: 4, bottom: 20 }} barCategoryGap={1}>
            <CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="mid" tickFormatter={(v: number) => v.toFixed(Math.min(1, m.decimals))} minTickGap={30} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} label={{ value: `${m.label}, ${m.unit}`, position: 'insideBottom', offset: -12, ...AXIS_LABEL }} /><YAxis width={46} tick={AXIS_TICK} axisLine={false} tickLine={false} label={{ value: 'Readings', angle: -90, position: 'insideLeft', offset: 10, ...AXIS_LABEL }} />
            <Tooltip {...TOOLTIP} cursor={{ fill: 'var(--rs-interactive)' }} isAnimationActive={false} labelFormatter={(_, p) => { const b = p?.[0]?.payload as { from: number; to: number } | undefined; return b ? `${b.from.toFixed(m.decimals)} to ${b.to.toFixed(m.decimals)} ${m.unit}` : ''; }} formatter={(v) => [`${Number(v)} readings`, station.name]} /><Bar dataKey="count" fill={SERIES[0]} radius={[2, 2, 0, 0]} isAnimationActive={false} />
          </BarChart></ResponsiveContainer>
        </Pane>
        <Pane title="Network over time" note="Click to move the clock" className="xl:col-span-2"><NetworkHeat stations={stations} data={data} metric={m.key} rules={rules} stationId={station.id} cursor={mode !== 'live' ? t.cursor : undefined} onPick={(id, at) => { update({ stationId: id }); show(at); }} /></Pane>
        <Pane title="Delay between two stations" note={lag?.best && other ? `Best match when ${station.name} follows ${other.name} by ${formatDuration(Math.abs(lag.best.lag) * lagStep)}${lag.best.lag < 0 ? ' or, read the other way, leads it' : ''}` : undefined} actions={other && <label className="type-metric flex items-center gap-2 text-ink-2">Upstream or reference<select value={other.id} onChange={(e) => change({ reference: e.target.value })} className="type-td h-8 max-w-52 rounded-control border border-line-strong bg-canvas px-2 text-ink">{usable.filter((x) => x.id !== station.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}>
          {lag && lag.series.length > 0 ? <><LinesChart rows={lag.series.map((x) => ({ x: (x.lag * lagStep) / HOUR, r: x.r }))} series={[{ key: 'r', name: 'Correlation', color: SERIES[0] }]} unit="" decimals={3} xLabel="Delay, hours" yLabel="Correlation" xFormat={(x) => String(Number(x.toFixed(2)))} vLines={lag.best ? [{ x: (lag.best.lag * lagStep) / HOUR, label: `${Number(((lag.best.lag * lagStep) / HOUR).toFixed(2))} h` }] : []} height={230} /><p className="type-caption text-ink-2">{mode === 'data' ? 'The best match only suggests a travel time. Rain that falls on both stations at once, or a pattern they share, can move it.' : 'The record was drawn with fixed delays between stations, so this recovers the drawing. On real data the best match only suggests a travel time.'}</p></> : <p className="type-body text-ink-2">{other ? 'The two stations have too few readings at the same times.' : 'A second station that measures this is needed.'}</p>}
        </Pane>
        <Pane title="Spells that meet a rule" note={own.length ? `${spells.length}, each lasting at least ${formatDuration(2 * step)}` : undefined} pad={false}>
          {own.length === 0 ? <p className="type-body p-4 text-ink-2">No rule applies to this measure here. Write one in Alerts and incidents to list the times it is met.</p> : spells.length === 0 ? <p className="type-body p-4 text-ink-2">None in this range.</p> : (
            <Table inset caption="Spells that meet a rule" columns={[{ label: 'Began' }, { label: 'Lasted' }, { label: low ? 'Lowest' : 'Peak', numeric: true }, { label: 'At' }, { label: 'Show', hidden: true }]}>
              {spells.slice(0, 100).map((e) => <tr key={e.from}><RowHead className="py-2">{formatMoment(e.from)}</RowHead><Cell className="py-2">{formatDuration(e.to - e.from)}</Cell><Cell numeric className="py-2">{e.peak.toFixed(m.decimals)} {m.unit}</Cell><Cell className="py-2">{formatMoment(e.peakAt)}</Cell><Cell className="py-1 text-right"><Button className="h-8" onClick={() => show(e.peakAt)}>Go to {low ? 'low' : 'peak'}</Button></Cell></tr>)}
            </Table>)}
          {spells.length > 100 && <p className="type-caption border-t border-line px-4 py-2 text-ink-2">The first 100 are listed.</p>}
        </Pane>
        <Pane title="Missing readings" note={`${ready.gaps.length} gap${ready.gaps.length === 1 ? '' : 's'} longer than one reading`} className="xl:col-span-2" pad={false}>
          {ready.gaps.length === 0 ? <p className="type-body p-4 text-ink-2">None in this range.</p> : <ul className="grid grid-cols-1 gap-px bg-line md:grid-cols-2 xl:grid-cols-3">{ready.gaps.slice(0, 30).map((g) => <li key={g.from} className="bg-surface"><button type="button" onClick={() => show(g.from)} className="type-meta w-full px-4 py-2 text-left text-ink -outline-offset-2 hover:bg-interactive">{formatDuration(g.to - g.from)}<span className="block text-ink-2">after {formatMoment(g.from)}</span></button></li>)}</ul>}
          {ready.gaps.length > 30 && <p className="type-caption border-t border-line px-4 py-2 text-ink-2">The first 30 of {ready.gaps.length} are listed.</p>}
        </Pane>
      </PaneGrid>
      <Inspector title={m.label} subtitle={`${station.name}, ${m.unit}`}>
        <InspectorSection title="In this range"><PropertyList items={[['Readings', s.count], ['Lowest', s.min.toFixed(m.decimals)], ['10th percentile', s.p10.toFixed(m.decimals)], ['Median', s.median.toFixed(m.decimals)], ['Mean', s.mean.toFixed(m.decimals)], ['90th percentile', s.p90.toFixed(m.decimals)], ['Highest', s.max.toFixed(m.decimals)], ['Std. deviation', s.sd.toFixed(m.decimals + 1)]]} /></InspectorSection>
        <InspectorSection title="How the curves are made"><p className="type-caption text-ink-2">Exceedance is rank divided by (n + 1). The delay chart is the Pearson correlation after moving one series by each number of steps; steps without both readings are left out. Neighbouring readings are alike, so these are descriptions, not significance tests.</p></InspectorSection>
      </Inspector>
    </Workspace>
  );
}
