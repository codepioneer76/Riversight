'use client';
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import LinesChart, { LineKey, type Series } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import RangeControls from '@/components/ui/RangeControls';
import { ThresholdStatus } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { useAnalysis } from '@/data/analysisStore';
import { generateHistoricalData } from '@/data/mockTelemetry';
import StationInspector from '@/features/command/StationInspector';
import { telemetryStore } from '@/hooks/telemetryStore';
import { computeTrend, useDataLabel, useRangeReadings, useTelemetryFrame } from '@/hooks/useTelemetry';
import { useHydrated } from '@/hooks/useHydrated';
import { SENSOR_METRICS, TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { exportTime, fixed, formatDayTime, formatDuration, formatTimestamp } from '@/lib/formatters';
import { describeLimit, isDemoRule, judge, limitLines } from '@/lib/rules/rules';
import { measureIn } from '@/lib/series/archive';
import { chartRows, pairUp, prepare } from '@/lib/series/prepare';
import { correlation, summarise } from '@/lib/stats';
import { PERIODS, axisLabel, axisTicks, formatMoment, formatSpan, zoneName, type Period } from '@/lib/timeAxis';
import type { TelemetryReading } from '@/types/telemetry';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';

const RANGES = { live: { label: 'Live, 3 min', points: 0, step: TELEMETRY_UPDATE_INTERVAL }, hour: { label: '1 hour', points: 121, step: 30_000 }, day: { label: '24 hours', points: 145, step: 600_000 }, week: { label: '7 days', points: 169, step: 3_600_000 } } as const;
type Range = keyof typeof RANGES;
const TEXT = 'Measures are drawn or generated separately, so discharge, velocity and depth do not agree physically.';
const TREND = { rising: 'Rising', falling: 'Falling', stable: 'Steady' };
const PICK = 'type-td h-8 rounded-control border border-line-strong bg-canvas px-2 text-ink';

export default function TelemetryExplorer() {
  return useHydrated() ? <Explorer /> : <Workspace title="Telemetry" data={{ kind: 'simulated', text: TEXT }}><div className="min-h-96" /></Workspace>;
}

function Explorer() {
  const router = useRouter();
  const askedId = useSearchParams().get('station');
  const { stations: network, mode, from, to, archive, rules } = useTelemetryFrame();
  const label = useDataLabel(TEXT);
  const all = useRangeReadings();
  const long = mode !== 'live';
  const active = network.filter((s) => s.status === 'active');
  const { stationId, update } = useWorkspace();
  const { metrics: chosen, compare: others, dropFlagged, period, pair, change } = useAnalysis();
  const findStation = (id: string) => network.find((s) => s.id === id);
  const asked = findStation(askedId ?? '');
  const primary = asked ?? findStation(stationId) ?? active[0] ?? network[0];
  const [range, setRange] = useState<Range>('live');
  const [now, setNow] = useState(() => Date.now());

  // At most three stations, one for each line colour. A station keeps its colour while it is shown.
  const stations = [...(primary.status === 'active' ? [primary.id] : []), ...others.filter((id) => id !== primary.id && active.some((s) => s.id === id))].slice(0, 3);
  const choosePrimary = (id: string) => { update({ stationId: id }); change({ compare: others.filter((x) => x !== id) }); if (asked) router.replace('/telemetry', { scroll: false }); };
  const toggleStation = (id: string) => change({ compare: others.includes(id) ? others.filter((x) => x !== id) : [...others.filter((x) => active.some((s) => s.id === x)), id].slice(-2) });
  const { points, step } = RANGES[range];
  const past = useMemo(() => (points && !long ? Object.fromEntries(network.filter((s) => s.status === 'active').map((s) => [s.id, generateHistoricalData(s.id, points, step, now)])) : null), [points, step, now, long, network]);
  const data: Record<string, TelemetryReading[]> = past ?? all;
  const metrics = SENSOR_METRICS.filter((m) => chosen.includes(m.key));
  const series: Series[] = stations.map((id, i) => ({ key: id, name: findStation(id)!.name, color: SERIES[i] }));
  const has = (id: string, m: ThresholdMetric) => findStation(id)!.sensors.includes(m);
  const format = long ? formatMoment : range === 'live' || range === 'hour' ? formatTimestamp : formatDayTime;
  // Charts, statistics, correlation and exports all start from these same prepared series.
  const ready = (id: string, m: ThresholdMetric) => prepare(data[id] ?? [], m, long ? archive.step(id, m) : step, long ? { dropFlagged, period } : { dropFlagged, period: null });
  const views = metrics.map((x) => measureIn(archive, x.key)).map((m) => ({ m, series: stations.filter((id) => has(id, m.key)).map((id) => ({ id, p: ready(id, m.key) })) }));
  const seek = long ? telemetryStore.seek : undefined, zoom = long ? telemetryStore.setRange : undefined;
  const own = data[primary.id] ?? [], span = own.length > 1 ? own[own.length - 1].timestamp - own[0].timestamp : 0;
  const [a, b] = pair, first = stations[0];
  const A = first && has(first, a) ? ready(first, a) : null, B = first && has(first, b) ? ready(first, b) : null;
  const paired = A && B && a !== b ? pairUp(A.points, B.points) : [];
  const r = correlation(paired.map((x) => x.a), paired.map((x) => x.b));
  const sensors = SENSOR_METRICS.filter((m) => primary.sensors.includes(m.key));
  const dropped = views.reduce((n, v) => n + v.series.reduce((k, s) => k + s.p.dropped, 0), 0);
  const nature = mode === 'data' ? 'imported by the user' : 'simulated';

  const exportCsv = () => downloadText(`RIVERSIGHT ${mode === 'data' ? 'imported' : 'simulated'} telemetry.csv`, toCsv(['station', 'station_code', 'time', 'measure', 'value', 'unit', 'averaging', 'data'],
    views.flatMap(({ m, series: list }) => list.flatMap(({ id, p }) => p.points.map((x) => [findStation(id)!.name, findStation(id)!.code, exportTime(x.t), m.key, x.v, m.unit, long && period ? `mean of each ${period}` : 'none', nature])))), 'text/csv');
  const exportJson = () => downloadText(`RIVERSIGHT ${mode === 'data' ? 'imported' : 'simulated'} telemetry.json`, JSON.stringify({
    application: 'RIVERSIGHT', data: nature, range: { from: exportTime(own[0]?.timestamp ?? from), to: exportTime(own[own.length - 1]?.timestamp ?? to) }, averaging: long ? period : null, flaggedReadingsLeftOut: dropFlagged,
    series: views.flatMap(({ m, series: list }) => list.map(({ id, p }) => ({ station: findStation(id)!.name, code: findStation(id)!.code, measure: m.key, unit: m.unit, sources: archive.sources(id).filter((s) => s.metrics.includes(m.key)).map((s) => ({ name: s.name, source: s.source, nature: s.nature })), statistics: summarise(p.points.map((x) => x.v)), readings: p.points.map((x) => [exportTime(x.t), x.v]) }))),
  }, null, 1), 'application/json');

  return (
    <Workspace title="Telemetry" data={label}
      toolbar={<>{!long && <ToggleGroup label="Period" options={(Object.keys(RANGES) as Range[]).map((value) => ({ value, label: RANGES[value].label }))} selected={[range]} onToggle={(v) => { setNow(Date.now()); setRange(v); }} />}<RangeControls /><Button onClick={exportCsv} disabled={!stations.length}><Download size={15} aria-hidden />CSV</Button><Button onClick={exportJson} disabled={!stations.length}><Download size={15} aria-hidden />JSON</Button></>}>
      <PaneGrid className="-m-4 lg:-m-5">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3 bg-surface px-4 py-3">
          <label className="type-metric block text-ink-2">Main station<select value={primary.id} onChange={(e) => choosePrimary(e.target.value)} className="type-td mt-1 block h-9 max-w-56 rounded-control border border-line-strong bg-canvas px-2 text-ink">{network.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          {active.length > 1 && <div><p className="type-metric mb-1 text-ink-2">Compare with, up to two</p><ToggleGroup label="Compare with" options={active.filter((s) => s.id !== primary.id).slice(0, 12).map((s) => ({ value: s.id, label: s.name.replace(' Station', '') }))} selected={others} onToggle={toggleStation} /></div>}
          <div><p className="type-metric mb-1 text-ink-2">Measures</p><ToggleGroup label="Measures" options={SENSOR_METRICS.map((m) => ({ value: m.key, label: m.shortLabel }))} selected={chosen} onToggle={(m) => change({ metrics: chosen.includes(m) ? (chosen.length > 1 ? chosen.filter((x) => x !== m) : chosen) : [...chosen, m] })} /></div>
          {long && <label className="type-metric block text-ink-2">Show<select value={period ?? ''} onChange={(e) => change({ period: (e.target.value || null) as Period | null })} className="type-td mt-1 block h-9 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="">Every reading</option>{(Object.keys(PERIODS) as Period[]).map((p) => <option key={p} value={p}>Mean of each {PERIODS[p].toLowerCase()}</option>)}</select></label>}
          <label className="type-body flex h-9 items-center gap-2 text-ink"><input type="checkbox" checked={dropFlagged} onChange={(e) => change({ dropFlagged: e.target.checked })} className="size-4 accent-(--rs-accent)" />Leave out flagged readings{dropFlagged && <span className="type-caption text-ink-2">{dropped} left out</span>}</label>
        </div>
        {!stations.length && <p className="type-body bg-surface p-4 text-ink-2">{primary.name} is shown as under {primary.status}, so it has no readings. Choose another station, or compare others.</p>}
        {stations.length > 0 && (
          <>
            <Pane title={long ? formatSpan(from, to) : range === 'live' ? `Last ${formatDuration(span)}` : RANGES[range].label} note={long ? `Click a chart to move the clock, or drag across it to look closer.${mode === 'data' ? ` Times are in ${zoneName()}.` : ''}` : range === 'live' ? undefined : 'Generated baseline. The simulated condition applies to the live view only.'} actions={<LineKey series={series} />} pad={false} bodyClassName="grid grid-cols-1 gap-px bg-line 2xl:grid-cols-2 2xl:[&>:last-child:nth-child(odd)]:col-span-2">
              {views.map(({ m, series: list }) => {
                const shown = series.filter((s) => list.some((x) => x.id === s.key && x.p.points.length > 0)), silent = series.filter((s) => !shown.includes(s));
                const rows = chartRows(Object.fromEntries(shown.map((s) => [s.key, list.find((x) => x.id === s.key)!.p.points])), Math.max(...list.map((x) => x.p.step), 1));
                const lines = primary.id === shown[0]?.key ? limitLines(rules.for(primary.id, m.key)).filter((l) => rows.some((q) => { const v = q[primary.id]; return v !== null && (l.side === 'above' ? v > l.value * 0.75 : v < l.value * 1.25); })) : [];
                const x0 = rows[0]?.x ?? 0, x1 = rows[rows.length - 1]?.x ?? 0;
                return (
                  <div key={m.key} id={m.key} data-chart-title={m.label} className="min-h-[236px] bg-surface px-4 py-2.5">
                    <h3 className="type-metric text-ink-2">{m.label}, {m.unit}{silent.length > 0 && shown.length > 0 && <span className="text-ink-muted"> (nothing from {silent.map((s) => s.name).join(', ')})</span>}</h3>
                    {rows.length > 0 ? <LinesChart rows={rows} series={shown} unit={m.unit} decimals={m.decimals} xFormat={format} tickFormat={long ? (t) => axisLabel(t, x0, x1) : format} xTicks={long ? axisTicks(x0, x1) : undefined} height={196} clock={long} onPick={seek} onZoom={zoom} syncId="telemetry" breaks={long} hLines={lines.map((l) => ({ y: l.value, label: l.label }))} gaps={shown.length === 1 ? list.find((x) => x.id === shown[0].key)!.p.gaps : []} />
                      : <p className="type-body py-8 text-ink-2">{list.length === 0 ? 'None of these stations measures this.' : 'No readings in this range.'}</p>}
                  </div>
                );
              })}
            </Pane>
            <Pane title="Statistics" note={`Of the ${long && period ? `${period} means` : 'readings'} in this range. 10% and 90% are percentiles, SD is the standard deviation.`} pad={false}>
              <Table inset caption="Statistics for the period" columns={[{ label: 'Measure' }, { label: 'Station' }, ...['Values', 'Present', 'Latest', 'Low', '10%', 'Median', '90%', 'High', 'Mean', 'SD'].map((label) => ({ label, numeric: true })), { label: 'Trend' }, { label: 'State' }]}>
                {views.flatMap(({ m, series: list }) => list.map(({ id, p }) => {
                  const v = p.points.map((x) => x.v), s = summarise(v);
                  const expected = long && p.points.length ? Math.round(((long ? to : now) - from) / p.step) + 1 : p.points.length;
                  return <tr key={`${m.key}${id}`}><RowHead className="py-1.5">{m.shortLabel} ({m.unit})</RowHead><Cell className="whitespace-nowrap py-1.5">{findStation(id)!.name.replace(' Station', '')}</Cell>
                    {s ? <><Cell numeric className="py-1.5">{s.count}</Cell><Cell numeric className="py-1.5">{Math.min(100, Math.round((100 * s.count) / Math.max(1, expected)))}%</Cell>{[v[v.length - 1], s.min, s.p10, s.median, s.p90, s.max, s.mean].map((x, i) => <Cell key={i} numeric className="py-1.5">{x.toFixed(m.decimals)}</Cell>)}<Cell numeric className="py-1.5">{fixed(s.sd, m.decimals + 1)}</Cell><Cell className="py-1.5">{TREND[computeTrend(v)]}</Cell><Cell className="py-1.5"><ThresholdStatus state={judge(rules.for(id, m.key), v[v.length - 1]).state} /></Cell></>
                      : <td colSpan={12} className="type-td px-3 py-1.5 text-ink-2">No readings in this range</td>}</tr>;
                }))}
              </Table>
            </Pane>
            <Pane title="Compare two measures" note={`${findStation(first)!.name}, in time order`} actions={([0, 1] as const).map((k) => <label key={k} className="type-metric flex items-center gap-2 text-ink-2">{k ? 'Against' : 'Plot'}<select value={pair[k]} onChange={(e) => change({ pair: k ? [a, e.target.value as ThresholdMetric] : [e.target.value as ThresholdMetric, b] })} className={PICK}>{SENSOR_METRICS.map((m) => <option key={m.key} value={m.key} disabled={!sensors.includes(m)}>{m.shortLabel}</option>)}</select></label>)}>
              {paired.length > 2 ? (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
                  <div className="space-y-1">{([['a', a], ['b', b]] as const).map(([k, key], i) => { const m = measureIn(archive, key); return <div key={k}><p className="type-metric text-ink-2">{m.label}, {m.unit}</p><LinesChart rows={chartRows({ v: paired.map((x) => ({ t: x.t, v: x[k] })) }, Math.max(A!.step, B!.step))} series={[{ key: 'v', name: m.shortLabel, color: SERIES[i] }]} unit={m.unit} decimals={m.decimals} xFormat={format} tickFormat={long ? (t) => axisLabel(t, paired[0].t, paired[paired.length - 1].t) : format} xTicks={long ? axisTicks(paired[0].t, paired[paired.length - 1].t) : undefined} height={120} clock={long} onPick={seek} onZoom={zoom} syncId="pair" /></div>; })}</div>
                  <div><p className="type-metric text-ink-2">Correlation, r</p><p className="type-value-lg text-ink">{r === null ? 'n/a' : r.toFixed(2)}</p><p className="type-caption mt-1 text-ink-2">Pearson coefficient from {paired.length} pairs measured at the same time. {mode === 'data' ? 'Two measures that rise together need not cause each other, and neighbouring readings are alike, so this is a description and not a test.' : long ? 'The record is drawn so that measures rise and fall together, so a strong value here describes the drawing, not a river.' : 'The live simulation has no physical link between measures, so a strong value comes from a simulated condition moving both, or from chance.'}</p></div>
                </div>
              ) : <p className="type-body text-ink-2">{a === b ? 'Choose two different measures.' : `Choose two measures that ${primary.name} has at the same times. A mean of each day can bring uneven readings together.`}</p>}
            </Pane>
            <Pane title="Rules in force" note={primary.name} pad={false}>
              {metrics.every((m) => rules.for(primary.id, m.key).length === 0) ? <p className="type-body p-4 text-ink-2">No rule applies to these measures. {mode === 'data' && 'Demonstration limits are never used on imported data. '}Write your own in Alerts and incidents.</p> : (
                <Table inset caption="Rules in force" columns={[{ label: 'Measure' }, { label: 'State' }, { label: 'When' }, { label: 'Basis' }]}>{metrics.flatMap((m) => rules.for(primary.id, m.key).map((x) => <tr key={x.id}><RowHead className="py-1.5">{m.label}</RowHead><Cell className="py-1.5"><ThresholdStatus state={x.severity} /></Cell><Cell className="py-1.5">{describeLimit(x)} {m.unit}</Cell><Cell className="py-1.5">{isDemoRule(x) ? 'Demonstration value, no source' : x.basis}</Cell></tr>))}</Table>
              )}
            </Pane>
          </>
        )}
      </PaneGrid>
      <StationInspector station={primary} />
    </Workspace>
  );
}
