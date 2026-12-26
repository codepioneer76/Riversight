'use client';
import { useMemo, type ReactNode } from 'react';
import Link from 'next/link';
import BandChart, { type BandRow } from '@/components/charts/BandChart';
import LinesChart, { LineKey } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Status, { ThresholdStatus } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { INCIDENT_STATUS, useIncidents } from '@/data/incidentStore';
import { useModels } from '@/data/modelStore';
import { MapView } from '@/features/map/MapFrame';
import MapKey from '@/features/map/MapKey';
import { useApplied } from '@/features/predictions/useApplied';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useRangeReadings, useTelemetryState } from '@/hooks/useTelemetry';
import { refMetric, type TrainedModel } from '@/lib/analysis/models';
import type { Tile } from '@/lib/boards';
import { SENSOR_METRICS, TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { fixed } from '@/lib/formatters';
import { limitLines } from '@/lib/rules/rules';
import { latestOf, pointsOf, sample } from '@/lib/series/archive';
import { allStationStates, metricState, stationLabels } from '@/lib/stationState';
import { summarise } from '@/lib/stats';
import { axisLabel, axisTicks, formatMoment, formatSpan } from '@/lib/timeAxis';
import { useWorkspace } from '@/workspace/workspaceStore';
import EventList from './EventList';

const short = (name: string) => name.replace(' Station', '');
const measure = (m: ThresholdMetric) => SENSOR_METRICS.find((x) => x.key === m)!;
const Quiet = ({ children }: { children: ReactNode }) => <p className="type-body p-4 text-ink-2">{children}</p>;

/** What a tile is about, from its settings and what is chosen in the application. */
export function useSubject(t: Tile) {
  const { stations, metric } = useTelemetryState(), { stationId } = useWorkspace();
  const m = measure(t.metric ?? metric), ids = t.stations.length ? t.stations : [stationId], here = ids.flatMap((id) => { const s = stations.find((x) => x.id === id); return s ? [s] : []; });
  return { m, ids, here, missing: ids.length - here.length };
}
/** The heading when the user has not written one. */
export function useTileName(t: Tile): { title: string; note?: string } {
  const { m, here } = useSubject(t), models = useModels(), where = here.map((s) => short(s.name)).join(', ') || 'No station';
  switch (t.type) {
    case 'value': return { title: m.label, note: where };
    case 'chart': return { title: m.label, note: where };
    case 'statistics': return { title: `${m.label}, statistics`, note: where };
    case 'map': return { title: 'Map', note: m.label };
    case 'events': return { title: 'Limit events', note: t.stations.length ? where : 'Every station' };
    case 'incidents': return { title: 'Open incidents' };
    case 'forecast': return { title: 'Forecast', note: models.find((x) => x.id === t.modelId)?.name };
    case 'text': return { title: 'Text' };
  }
}

export default function TileBody({ tile: t }: { tile: Tile }) {
  switch (t.type) {
    case 'value': return <Value t={t} />;
    case 'chart': return <Chart t={t} />;
    case 'statistics': return <Statistics t={t} />;
    case 'map': return <MapTile t={t} />;
    case 'events': return <Events t={t} />;
    case 'incidents': return <Incidents />;
    case 'forecast': return <Forecast t={t} />;
    case 'text': return t.text.trim() ? <p className="type-body max-w-[75ch] whitespace-pre-wrap p-4 text-ink">{t.text}</p> : <Quiet>Nothing written yet. Choose Arrange tiles to write here.</Quiet>;
  }
}

function Value({ t }: { t: Tile }) {
  const { m, here } = useSubject(t), { history, confirmed, rules, mode } = useTelemetryState(), s = here[0];
  if (!s) return <Quiet>This station is not in the view you have chosen.</Quiet>;
  const last = latestOf(history[s.id] ?? [], m.key), p = pointsOf(history[s.id] ?? [], m.key), before = p.at(-5);
  return (
    <div className="px-4 py-3">
      <p className="text-ink">{last ? <><span className="text-[2rem] font-semibold leading-tight">{fixed(last.value, m.decimals)}</span> <span className="type-unit text-ink-2">{m.unit}</span></> : <span className="type-body text-ink-2">No reading now</span>}</p>
      <ThresholdStatus state={last ? metricState(s.id, m.key, confirmed, rules) : 'unknown'} />
      <p className="type-caption mt-1 text-ink-2">{last && before ? `${last.value >= before.v ? '+' : '−'}${fixed(Math.abs(last.value - before.v), m.decimals)} ${m.unit} over the last four readings. ` : ''}{last && mode !== 'live' && formatMoment(last.at)}</p>
    </div>
  );
}

function Chart({ t }: { t: Tile }) {
  const { m, here, missing } = useSubject(t), { archive, mode, rules } = useTelemetryState(), range = useRangeReadings(), long = mode !== 'live', ids = here.map((s) => s.id), key = ids.join();
  const { rows } = useMemo(() => { const list = key ? key.split(',') : []; return sample(range, list, m.key, long ? Math.min(...list.map((id) => archive.step(id, m.key))) : TELEMETRY_UPDATE_INTERVAL, 400); }, [range, key, m.key, long, archive]);
  if (rows.length < 2) return <Quiet>No readings of {m.label.toLowerCase()} here in this range.</Quiet>;
  const series = here.map((s, i) => ({ key: s.id, name: short(s.name), color: SERIES[i] })), a = rows[0].x, b = rows[rows.length - 1].x, lines = here.length === 1 ? limitLines(rules.for(here[0].id, m.key)) : [];
  return (
    <div className="px-4 pb-2 pt-3">
      {series.length > 1 && <LineKey series={series} />}
      <LinesChart rows={rows} series={series} unit={m.unit} decimals={m.decimals} height={230} xFormat={formatMoment} tickFormat={(x) => axisLabel(x, a, b)} xTicks={axisTicks(a, b)} hLines={lines.map((l) => ({ y: l.value, label: l.label }))} clock={long} onPick={long ? telemetryStore.seek : undefined} />
      {missing > 0 && <p className="type-caption text-ink-2">{missing} chosen station{missing === 1 ? ' is' : 's are'} not in this view.</p>}
    </div>
  );
}

function Statistics({ t }: { t: Tile }) {
  const { m, here } = useSubject(t), range = useRangeReadings();
  if (here.length === 0) return <Quiet>The chosen stations are not in this view.</Quiet>;
  return (
    <Table inset caption={`${m.label} statistics`} columns={[{ label: 'Station' }, { label: 'Readings', numeric: true }, { label: 'Lowest', numeric: true }, { label: 'Mean', numeric: true }, { label: 'Highest', numeric: true }]}>
      {here.map((s) => { const v = summarise(pointsOf(range[s.id] ?? [], m.key).map((p) => p.v)); return <tr key={s.id}><RowHead>{short(s.name)}</RowHead><Cell numeric>{v?.count ?? 0}</Cell>{[v?.min, v?.mean, v?.max].map((x, i) => <Cell key={i} numeric>{x === undefined ? '–' : `${fixed(x, m.decimals)} ${m.unit}`}</Cell>)}</tr>; })}
    </Table>
  );
}

function MapTile({ t }: { t: Tile }) {
  const { m } = useSubject(t), { stations, history, confirmed, rules } = useTelemetryState(), { stationId, update } = useWorkspace();
  return <><div className="relative isolate h-[320px]"><MapView stations={stations} states={allStationStates(stations, confirmed, history, rules)} labels={stationLabels(stations, history, m.key)} selection={{ type: 'station', id: stationId }} onSelect={(s) => { if (s.type === 'station') update({ stationId: s.id }); }} /></div><MapKey /></>;
}

function Events({ t }: { t: Tile }) {
  const { events } = useTelemetryState(), { update } = useWorkspace(), shown = events.filter((e) => !e.shelved && (t.stations.length === 0 || t.stations.includes(e.stationId)));
  return <div className="max-h-[320px] overflow-y-auto"><EventList events={shown.slice(0, 40)} onSelect={(e) => update({ stationId: e.stationId })} empty="No rule has been met up to this point." /></div>;
}

function Incidents() {
  const open = useIncidents().filter((i) => i.status !== 'resolved');
  if (open.length === 0) return <Quiet>None.</Quiet>;
  return <ul className="max-h-[320px] divide-y divide-line overflow-y-auto">{open.slice(0, 20).map((i) => <li key={i.id}><Link href={`/alerts?incident=${i.id}`} className="block px-4 py-2.5 -outline-offset-2 hover:bg-interactive"><Status tone={i.severity === 'critical' ? 'crit' : 'warn'} className="capitalize">{i.severity}</Status><span className="type-td block font-medium text-ink">{i.title}</span><span className="type-caption text-ink-2">{INCIDENT_STATUS[i.status]}{i.owner && `, ${i.owner}`}, {i.events.length} events</span></Link></li>)}</ul>;
}

function Forecast({ t }: { t: Tile }) {
  const models = useModels(), m = models.find((x) => x.id === t.modelId);
  return m ? <Forecasted m={m} /> : <Quiet>{models.length ? 'Choose a model for this tile under Arrange tiles.' : <>No model has been trained yet. <Link href="/predictions" className="text-accent underline underline-offset-2">Train one in Forecast lab</Link>.</>}</Quiet>;
}
function Forecasted({ m }: { m: TrainedModel }) {
  const { archive, cursor } = useTelemetryState(), { problem, grids, forecast: f } = useApplied(m, archive, cursor);
  if (problem || !grids || !f) return <Quiet>{problem ?? 'No forecast from here: a reading it needs is missing.'}</Quiet>;
  const x = refMetric(m.target), o = Math.round((f.at - grids.start) / m.step), before = Math.max(0, o - m.model.horizon * 2), last = grids.target[o];
  const rows: BandRow[] = [...Array.from({ length: o - before }, (_, i) => { const v = grids.target[before + i]; return { x: grids.start + (before + i) * m.step, band: null, value: null, other: Number.isFinite(v) ? v : null }; }), { x: f.at, band: [last, last], value: last, other: last },
    ...f.values.map((v, i): BandRow => ({ x: f.at + (i + 1) * m.step, band: [v + m.validation[i].low, v + m.validation[i].high], value: v }))], end = rows[rows.length - 1].x;
  return (
    <div className="px-4 pb-3 pt-3">
      <BandChart rows={rows} bandName="8 in 10 validation errors" valueName="Forecast" otherName="Readings" unit={x.unit} decimals={x.decimals} xFormat={formatMoment} tickFormat={(k) => axisLabel(k, rows[0].x, end)} xTicks={axisTicks(rows[0].x, end)} vLine={f.at} height={210} />
      <p className="type-caption text-ink-2">{formatSpan(f.at, end)}. {m.data.kind === 'simulated' ? 'Trained on simulated readings. ' : ''}{f.unseen.length > 0 && 'An input is beyond anything in training, so do not rely on this. '}Not a flood or navigation warning.</p>
    </div>
  );
}
