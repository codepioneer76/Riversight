'use client';
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import LinesChart, { LineKey, type Row, type Series } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { ThresholdStatus } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { DEMO_THRESHOLDS, type ThresholdMetric } from '@/config/demoThresholds';
import { generateHistoricalData } from '@/data/mockTelemetry';
import StationInspector from '@/features/command/StationInspector';
import { telemetryStore } from '@/hooks/telemetryStore';
import { computeTrend, useRangeReadings, useTelemetryState } from '@/hooks/useTelemetry';
import { useHydrated } from '@/hooks/useHydrated';
import { SENSOR_METRICS } from '@/lib/constants';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { exportTime, formatDayTime, formatDuration, formatTimestamp } from '@/lib/formatters';
import { thin } from '@/lib/simulation/record';
import { correlation, summarise } from '@/lib/stats';
import { evaluateMetric } from '@/lib/thresholds/evaluate';
import type { TelemetryReading } from '@/types/telemetry';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';

const RANGES = { live: { label: 'Live, 3 min', points: 0, step: 0 }, hour: { label: '1 hour', points: 121, step: 30_000 }, day: { label: '24 hours', points: 145, step: 600_000 }, week: { label: '7 days', points: 169, step: 3_600_000 } } as const;
type Range = keyof typeof RANGES;
const DATA = { kind: 'simulated', text: 'Measures are drawn or generated separately, so discharge, velocity and depth do not agree physically.' } as const;
const TREND = { rising: 'Rising', falling: 'Falling', stable: 'Steady' };

export default function TelemetryExplorer() {
  return useHydrated() ? <Explorer /> : <Workspace title="Telemetry explorer" data={DATA}><div className="min-h-96" /></Workspace>;
}

function Explorer() {
  const router = useRouter();
  const askedId = useSearchParams().get('station');
  const { stations: network, mode, from, to, cursor } = useTelemetryState();
  const all = useRangeReadings();
  const record = mode === 'record';
  const active = network.filter((s) => s.status === 'active');
  const { stationId, update } = useWorkspace();
  const findStation = (id: string) => network.find((s) => s.id === id);
  const asked = findStation(askedId ?? '');
  const primary = asked ?? findStation(stationId) ?? active[0];
  const [others, setOthers] = useState<string[]>([]);
  const [chosen, setMetrics] = useState<ThresholdMetric[]>(['waterLevel', 'discharge', 'turbidity']);
  const [range, setRange] = useState<Range>('live');
  const [now, setNow] = useState(() => Date.now());
  const [pair, setPair] = useState<[ThresholdMetric, ThresholdMetric]>(['discharge', 'sedimentConcentration']);

  // At most three stations, one for each line colour. A station keeps its colour while it is shown.
  const stations = [...(primary.status === 'active' ? [primary.id] : []), ...others.filter((id) => id !== primary.id)].slice(0, 3);
  const choosePrimary = (id: string) => { update({ stationId: id }); setOthers((o) => o.filter((x) => x !== id)); if (asked) router.replace('/telemetry', { scroll: false }); };
  const toggleStation = (id: string) => {
    if (id === primary.id) return;
    setOthers((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id].slice(-2)));
  };
  const { points, step } = RANGES[range];
  const past = useMemo(() => (points && !record ? Object.fromEntries(network.filter((s) => s.status === 'active').map((s) => [s.id, generateHistoricalData(s.id, points, step, now)])) : null), [points, step, now, record, network]);
  const data: Record<string, TelemetryReading[]> = past ?? all;
  const metrics = SENSOR_METRICS.filter((m) => chosen.includes(m.key));
  const format = record || range === 'live' || range === 'hour' ? formatTimestamp : formatDayTime;
  const series: Series[] = stations.map((id, i) => ({ key: id, name: findStation(id)!.name, color: SERIES[i] }));
  const has = (id: string, m: ThresholdMetric) => findStation(id)!.sensors.includes(m);
  const base = data[stations[0]] ?? [];
  const every = Math.max(1, Math.ceil(base.length / 400));
  const drawn = base.map((x, i) => [x, i] as const).filter(([, i]) => i % every === 0 || i === base.length - 1);
  const clock = record ? [{ x: cursor, label: '' }] : [];
  const seek = record ? telemetryStore.seek : undefined;
  const span = base.length > 1 ? base[base.length - 1].timestamp - base[0].timestamp : 0;
  const [a, b] = pair;
  const paired = stations[0] && has(stations[0], a) && has(stations[0], b) ? base : [];
  const r = correlation(paired.map((x) => x[a]), paired.map((x) => x[b]));
  const sensors = SENSOR_METRICS.filter((m) => primary.sensors.includes(m.key));

  const exportCsv = () => downloadText('RIVERSIGHT simulated telemetry.csv', toCsv(['station', 'time', ...metrics.map((m) => `${m.key}_${m.unit}`), 'note'],
    stations.flatMap((id) => (data[id] ?? []).map((x) => [id, exportTime(x.timestamp), ...metrics.map((m) => (has(id, m.key) ? x[m.key] : '')), 'simulated']))), 'text/csv');

  return (
    <Workspace title="Telemetry explorer" data={DATA}
      toolbar={<>{!record && <ToggleGroup label="Period" options={(Object.keys(RANGES) as Range[]).map((value) => ({ value, label: RANGES[value].label }))} selected={[range]} onToggle={(v) => { setNow(Date.now()); setRange(v); }} />}<Button onClick={exportCsv} disabled={!stations.length}><Download size={15} aria-hidden />Export CSV</Button></>}>
      <PaneGrid className="-m-4 lg:-m-5">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3 bg-surface px-4 py-3">
          <label className="type-metric block text-ink-2">Main station<select value={primary.id} onChange={(e) => choosePrimary(e.target.value)} className="type-td mt-1 block h-9 rounded-control border border-line-strong bg-canvas px-2 text-ink">{network.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <div><p className="type-metric mb-1 text-ink-2">Compare with, up to two</p><ToggleGroup label="Compare with" options={active.filter((s) => s.id !== primary.id).map((s) => ({ value: s.id, label: s.name.replace(' Station', '') }))} selected={others} onToggle={toggleStation} /></div>
          <div><p className="type-metric mb-1 text-ink-2">Measures</p><ToggleGroup label="Measures" options={SENSOR_METRICS.map((m) => ({ value: m.key, label: m.shortLabel }))} selected={chosen} onToggle={(m) => setMetrics((l) => (l.includes(m) ? (l.length > 1 ? l.filter((x) => x !== m) : l) : [...l, m]))} /></div>
        </div>
        {!stations.length && <p className="type-body bg-surface p-4 text-ink-2">{primary.name} is shown as under {primary.status}, so it has no readings. Choose another station, or compare others.</p>}
        {stations.length > 0 && (
          <>
            <Pane title={record ? `${formatTimestamp(from)} to ${formatTimestamp(to)}` : range === 'live' ? `Last ${formatDuration(span)}` : RANGES[range].label} note={record ? 'The timeline sets this range. Click a chart to move the clock.' : range === 'live' ? undefined : 'Generated baseline. The simulated condition applies to the live view only.'} actions={<LineKey series={series} />} pad={false} bodyClassName="grid grid-cols-1 gap-px bg-line 2xl:grid-cols-2 2xl:[&>:last-child:nth-child(odd)]:col-span-2">
              {metrics.map((m) => {
                const shown = series.filter((s) => has(s.key, m.key));
                const rows: Row[] = drawn.map(([x, i]) => ({ x: x.timestamp, ...Object.fromEntries(shown.map((s) => [s.key, data[s.key]?.[i]?.[m.key] ?? null])) }));
                return (
                  <div key={m.key} id={m.key} className="min-h-[236px] bg-surface px-4 py-2.5">
                    <h3 className="type-metric text-ink-2">{m.label}, {m.unit}{shown.length < series.length && <span className="text-ink-muted"> (no sensor at {series.filter((s) => !shown.includes(s)).map((s) => s.name).join(', ')})</span>}</h3>
                    {shown.length > 0 && rows.length > 0 && <LinesChart rows={rows} series={shown} unit={m.unit} decimals={m.decimals} xFormat={format} height={196} vLines={clock} onPick={seek} />}
                  </div>
                );
              })}
            </Pane>
            <Pane title="Statistics" note={`${base.length} readings for each station. 10% and 90% are percentiles, SD is the standard deviation.`} pad={false}>
              <Table inset caption="Statistics for the period" columns={[{ label: 'Measure' }, { label: 'Station' }, ...['Latest', 'Low', '10%', 'Median', '90%', 'High', 'Mean', 'SD'].map((label) => ({ label, numeric: true })), { label: 'Trend' }, { label: 'State' }]}>
                {metrics.flatMap((m) => stations.filter((id) => has(id, m.key)).map((id) => {
                  const v = (data[id] ?? []).map((x) => x[m.key]), s = summarise(v), last = v[v.length - 1];
                  if (!s) return null;
                  return <tr key={`${m.key}${id}`}><RowHead className="py-1.5">{m.shortLabel} ({m.unit})</RowHead><Cell className="whitespace-nowrap py-1.5">{findStation(id)!.name.replace(' Station', '')}</Cell>{[last, s.min, s.p10, s.median, s.p90, s.max, s.mean].map((x, i) => <Cell key={i} numeric className="py-1.5">{x.toFixed(m.decimals)}</Cell>)}<Cell numeric className="py-1.5">{s.sd.toFixed(m.decimals + 1)}</Cell><Cell className="py-1.5">{TREND[computeTrend(v)]}</Cell><Cell className="py-1.5"><ThresholdStatus state={evaluateMetric(m.key, last)} /></Cell></tr>;
                }))}
              </Table>
            </Pane>
            <Pane title="Compare two measures" note={`${findStation(stations[0])!.name}, in time order`} actions={([0, 1] as const).map((k) => <label key={k} className="type-metric flex items-center gap-2 text-ink-2">{k ? 'Against' : 'Plot'}<select value={pair[k]} onChange={(e) => setPair(k ? [a, e.target.value as ThresholdMetric] : [e.target.value as ThresholdMetric, b])} className="type-td h-8 rounded-control border border-line-strong bg-canvas px-2 text-ink">{SENSOR_METRICS.map((m) => <option key={m.key} value={m.key} disabled={!sensors.includes(m)}>{m.shortLabel}</option>)}</select></label>)}>
              {paired.length > 2 && a !== b ? (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
                  <div className="space-y-1">{[a, b].map((k, i) => { const m = SENSOR_METRICS.find((x) => x.key === k)!; return <div key={k}><p className="type-metric text-ink-2">{m.label}, {m.unit}</p><LinesChart rows={thin(paired).map((x) => ({ x: x.timestamp, v: x[k] }))} series={[{ key: 'v', name: m.shortLabel, color: SERIES[i] }]} unit={m.unit} decimals={m.decimals} xFormat={format} height={120} vLines={clock} onPick={seek} /></div>; })}</div>
                  <div><p className="type-metric text-ink-2">Correlation, r</p><p className="type-value-lg text-ink">{r === null ? 'n/a' : r.toFixed(2)}</p><p className="type-caption mt-1 text-ink-2">Pearson coefficient from {paired.length} pairs. {record ? 'The record is drawn so that measures rise and fall together, so a strong value here describes the drawing, not a river.' : 'The live simulation has no physical link between measures, so a strong value comes from a simulated condition moving both, or from chance.'}</p></div>
                </div>
              ) : <p className="type-body text-ink-2">Choose two different measures that {primary.name} has sensors for.</p>}
            </Pane>
            <Pane title="Demonstration limits" note="No authoritative source" pad={false}>
              <Table inset caption="Demonstration limits" columns={[{ label: 'Measure' }, { label: 'Unit' }, { label: 'Warning', numeric: true }, { label: 'Critical', numeric: true }, { label: 'Direction' }]}>{metrics.map((m) => { const t = DEMO_THRESHOLDS[m.key]; return <tr key={m.key}><RowHead className="py-1.5">{m.label}</RowHead><Cell className="py-1.5">{m.unit}</Cell><Cell numeric className="py-1.5">{t.warning}</Cell><Cell numeric className="py-1.5">{t.critical}</Cell><Cell className="py-1.5">{t.direction === 'low-is-worse' ? 'Lower is worse' : 'Higher is worse'}</Cell></tr>; })}</Table>
            </Pane>
          </>
        )}
      </PaneGrid>
      <StationInspector station={primary} />
    </Workspace>
  );
}
