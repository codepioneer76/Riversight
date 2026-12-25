'use client';
import { useMemo, useState } from 'react';
import { Archive as ArchiveIcon, ArchiveRestore, Pencil, Plus, Table2, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Sparkline from '@/components/charts/Sparkline';
import Button from '@/components/ui/Button';
import { CONTROL, SelectField, TextArea } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { ProvenanceTag } from '@/components/ui/Provenance';
import RangeField from '@/components/ui/RangeField';
import Split from '@/components/ui/Split';
import Status, { ThresholdStatus, type Tone } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { linkDataset, useDatasets } from '@/data/datasetStore';
import { mockStations } from '@/data/mockStations';
import { LOG_KINDS, STATION_TYPES, STATUSES, archiveStation, changeDemo, deleteStation, listArchived, saveStation, stationStore, useAllStations, useStationBook, type LogKind, type UserStatus } from '@/data/stationStore';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useDataLabel, useTelemetryState } from '@/hooks/useTelemetry';
import { useSize } from '@/hooks/useSize';
import { QUALITY_DEFAULTS, checkQuality, type QualityFlag } from '@/lib/analysis/quality';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS } from '@/lib/constants';
import { NATURES } from '@/lib/datasets/dataset';
import { formatDuration } from '@/lib/formatters';
import { formatLatLng, parseLatLng } from '@/lib/geo/geodesy';
import { coverage, importedArchive, linkProblem, pointsOf, type Archive } from '@/lib/series/archive';
import { DAY, thin } from '@/lib/simulation/record';
import { stationState } from '@/lib/stationState';
import { axisLabel, axisTicks, formatMoment } from '@/lib/timeAxis';
import type { Station } from '@/types/station';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';
import StationForm from './StationForm';
import { showMode } from '@/workspace/showMode';

const KIND: Record<QualityFlag['kind'], [Tone, string]> = { stuck: ['warn', 'Stuck value'], spike: ['warn', 'Spike'], missing: ['unavailable', 'Gap'] };
type Flag = QualityFlag & { metric: ThresholdMetric };
type Filter = 'all' | 'mine' | 'demo' | 'data' | 'off' | 'archived';
const FILTERS: Record<Filter, string> = { all: 'All stations', mine: 'My stations', demo: 'Demonstration', data: 'With my data', off: 'Not reporting', archived: 'Archived' };

function flagsOf(s: Station, archive: Archive | null, o: typeof QUALITY_DEFAULTS): Flag[] {
  if (!archive) return [];
  const rows = archive.rows(s.id), has = archive.metrics(s.id);
  return s.sensors.filter((m) => has.includes(m)).flatMap((m) => checkQuality(pointsOf(rows, m), archive.step(s.id, m), { ...o, zeroIsNormal: m === 'rainfall' }).map((f) => ({ ...f, metric: m }))).sort((a, b) => a.from - b.from);
}

/** The series on screen when it covers this station; otherwise its imported readings, if it has any. */
const pickSeries = (id: string, screen: Archive, shown: Station[], data: Archive | null): Archive | null => (screen.stationIds.includes(id) && shown.some((x) => x.id === id) ? screen : data?.stationIds.includes(id) ? data : null);

export default function StationManager() {
  const t = useTelemetryState();
  const label = useDataLabel('Demonstration stations have simulated readings. Changes here affect only this browser.');
  const { stationId, update } = useWorkspace();
  const place = parseLatLng(useSearchParams().get('at') ?? '');
  const book = useStationBook(), all = useAllStations(), datasets = useDatasets();
  const archived = useMemo(() => listArchived(book), [book]);
  const data = useMemo(() => importedArchive(datasets), [datasets]);
  const [options, setOptions] = useState(QUALITY_DEFAULTS);
  const [log, setLog] = useState<{ kind: LogKind; text: string }>({ kind: 'inspection', text: '' });
  const [query, setQuery] = useState(''), [filter, setFilter] = useState<Filter>('all');
  const [panel, setPanel] = useState<'station' | 'form' | 'new' | 'compare'>(place ? 'new' : 'station');
  const [message, setMessage] = useState(''), [asking, setAsking] = useState(false);

  const seriesOf = (s: Station) => pickSeries(s.id, t.archive, t.stations, data);
  const list = filter === 'archived' ? archived : all;
  const station = [...all, ...archived].find((s) => s.id === stationId) ?? all[0], away = archived.some((s) => s.id === station.id);
  const original = mockStations.find((s) => s.id === station.id), measures = SENSOR_METRICS.filter((m) => (original ?? station).sensors.includes(m.key) || (data?.metrics(station.id) ?? []).includes(m.key));
  const words = query.trim().toLowerCase();
  const found = list.filter((s) => `${s.name} ${s.code} ${s.riverName} ${s.description}`.toLowerCase().includes(words) && (filter === 'mine' ? s.own : filter === 'demo' ? !s.own : filter === 'data' ? data?.stationIds.includes(s.id) : filter === 'off' ? s.status !== 'active' : true));
  const series = seriesOf(station), stationKey = `${station.id}`;
  const counts = useMemo(() => Object.fromEntries(t.stations.map((s) => [s.id, flagsOf(s, t.archive, options).length])), [t.stations, t.archive, options]);
  const own = useMemo(() => { const s = [...all, ...archived].find((x) => x.id === stationKey); return s ? flagsOf(s, pickSeries(stationKey, t.archive, t.stations, data), options) : []; }, [all, archived, stationKey, t.archive, t.stations, data, options]);
  const entries = book.log.filter((e) => e.stationId === station.id), linked = datasets.filter((d) => d.stationId === station.id);
  const free = datasets.filter((d) => !d.stationId && linkProblem(d) === null);
  const open = (id: string, said = '') => { update({ stationId: id }); setPanel('station'); setMessage(said); setAsking(false); };
  const toggle = (m: ThresholdMetric) => {
    if (station.own) { const sensors = SENSOR_METRICS.map((x) => x.key).filter((k) => (k === m ? !station.sensors.includes(m) : station.sensors.includes(k))); if (sensors.length) saveStation({ ...station, sensors }); else setMessage('A station needs at least one measure.'); return; }
    const off = book.changes[station.id]?.off ?? []; changeDemo(station.id, { off: off.includes(m) ? off.filter((x) => x !== m) : [...off, m] });
  };
  const show = (f: Flag) => {
    if (!series) return;
    showMode(series.kind === 'imported' ? 'data' : 'record'); telemetryStore.setMetric(f.metric); telemetryStore.setRange(Math.max(series.start, f.from - 3 * DAY), Math.min(series.end, f.to + 3 * DAY)); telemetryStore.seek(f.from);
  };
  const readings = (s: Station) => (data?.stationIds.includes(s.id) ? 'imported' : s.own ? null : 'simulated');

  return (
    <Workspace fill title="Stations and sensors" data={label}
      toolbar={<><Button variant={panel === 'new' ? 'primary' : 'secondary'} onClick={() => { setPanel('new'); setMessage(''); }}><Plus size={15} aria-hidden />New station</Button><Button variant={panel === 'compare' ? 'primary' : 'secondary'} aria-pressed={panel === 'compare'} onClick={() => setPanel(panel === 'compare' ? 'station' : 'compare')}><Table2 size={15} aria-hidden />Compare all</Button>{Object.keys(book.changes).length > 0 && <Button onClick={() => stationStore.set((b) => ({ ...b, changes: {} }))}>Restore demonstration stations</Button>}</>}>
      <Split id="stations-list" label="Width of the station list" axis="x" sized="before" initial={300} min={210} max={460}
        before={<div className="flex min-h-0 flex-1 flex-col bg-chrome">
          <div className="space-y-2 border-b border-line p-3"><input type="search" aria-label="Search stations" placeholder="Search stations" value={query} onChange={(e) => setQuery(e.target.value)} className={cn(CONTROL, 'h-9')} /><select aria-label="Show" value={filter} onChange={(e) => setFilter(e.target.value as Filter)} className={cn(CONTROL, 'h-8 px-2')}>{Object.entries(FILTERS).map(([k, v]) => <option key={k} value={k}>{v}{k === 'archived' ? ` (${archived.length})` : ''}</option>)}</select></div>
          <ul className="flex-1 divide-y divide-line overflow-y-auto">{found.map((s) => { const n = counts[s.id] ?? 0, here = t.stations.some((x) => x.id === s.id), on = s.id === station.id && panel !== 'new'; return (
            <li key={s.id}><button type="button" aria-pressed={on} onClick={() => open(s.id)} className={cn('w-full border-l-2 px-4 py-2.5 text-left -outline-offset-2', on ? 'border-accent bg-interactive' : 'border-transparent hover:bg-interactive/60')}>
              <span className="flex items-center justify-between gap-3"><span className="type-td min-w-0 truncate font-medium text-ink">{s.name}</span>{filter !== 'archived' && here && <ThresholdStatus state={stationState(s, t.confirmed, t.history, t.rules)} />}</span>
              <span className="type-caption flex justify-between gap-3 text-ink-2"><span>{s.code}, {s.sensors.length} measures</span><span className={n > 0 && here ? 'text-warn' : undefined}>{here && n > 0 ? `${n} data flag${n === 1 ? '' : 's'}` : !here ? (readings(s) === 'imported' ? 'Has your data' : readings(s) ? '' : 'No readings') : ''}</span></span></button></li>); })}
            {found.length === 0 && <li className="type-meta px-4 py-3 text-ink-2">{filter === 'archived' ? 'No station is archived.' : 'No station matches.'}</li>}
          </ul></div>}
        after={
          <div className="flex-1 overflow-y-auto">
            {message && <p role="status" className="type-meta border-b border-line bg-interactive px-4 py-2 text-ink">{message}</p>}
            {panel === 'new' ? <StationForm key="new" station={null} at={place ? { latitude: place[1], longitude: place[0] } : undefined} others={[...all, ...archived]} onDone={open} onCancel={() => setPanel('station')} />
              : panel === 'form' ? <StationForm key={station.id} station={station} others={[...all, ...archived].filter((s) => s.id !== station.id)} onDone={open} onCancel={() => setPanel('station')} />
              : panel === 'compare' ? <Compare stations={found} seriesOf={seriesOf} onOpen={open} />
              : <PaneGrid>
                <Pane title={station.name} note={station.own ? 'Your station' : 'Demonstration station'} actions={<span className="flex flex-wrap items-center gap-2">
                  {!away && <label className="type-metric flex items-center gap-2 text-ink-2">Status<select value={station.status} onChange={(e) => { const status = e.target.value as UserStatus; if (station.own) saveStation({ ...station, status }); else changeDemo(station.id, { status }); }} className="type-td h-8 rounded-control border border-line-strong bg-canvas px-2 text-ink">{Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
                  {!away && <Button className="h-8" onClick={() => setPanel('form')}><Pencil size={14} aria-hidden />Edit</Button>}
                  <Button className="h-8" onClick={() => { if (archiveStation(station.id, !away)) setMessage(away ? `${station.name} is back in every view.` : `${station.name} archived. It keeps its details, log and datasets.`); else setMessage('The last demonstration station cannot be archived, because the simulated views need one.'); }}>{away ? <><ArchiveRestore size={14} aria-hidden />Bring back</> : <><ArchiveIcon size={14} aria-hidden />Archive</>}</Button>
                  {station.own && <Button className="h-8" variant="danger" onClick={() => setAsking(true)}><Trash2 size={14} aria-hidden />Delete</Button>}</span>}>
                  {asking && station.own && <div className="mb-3 border-l-2 border-crit pl-3"><p className="type-body text-ink">Delete {station.name} for good? {entries.length > 0 && `Its ${entries.length} log entries go with it. `}{linked.length > 0 && `Its ${linked.length} dataset${linked.length === 1 ? ' is' : 's are'} kept, without a station. `}This cannot be undone. Archiving hides it and keeps everything.</p><div className="mt-2 flex gap-2"><Button variant="danger" onClick={async () => { for (const d of linked) await linkDataset(d.id, null); deleteStation(station.id); setAsking(false); setMessage(`${station.name} deleted.`); }}>Delete station</Button><Button onClick={() => setAsking(false)}>Keep it</Button></div></div>}
                  <p className="type-body text-ink-2">{station.description || 'No description.'}{away ? ' Archived, so it appears nowhere else.' : station.status !== 'active' ? ' It is not reporting, so the map and charts show no readings.' : ''}</p>
                </Pane>
                <Pane title="Measures" note={!series ? undefined : series.kind === 'imported' ? 'From your datasets' : 'Simulated, checked over the whole 90-day record'} pad={false}>
                  <Table inset caption="Measures" columns={[{ label: 'Measure' }, { label: 'On' }, { label: 'Series' }, { label: 'Lowest', numeric: true }, { label: 'Highest', numeric: true }, { label: 'Present', numeric: true }, { label: 'Last reading' }, { label: 'Data check' }]}>
                    {measures.map((m) => {
                      const p = series ? pointsOf(series.rows(station.id), m.key) : [], v = p.map((x) => x.v), n = own.filter((f) => f.metric === m.key).length, on = station.sensors.includes(m.key);
                      return <tr key={m.key} className={cn(!on && 'opacity-60')}><RowHead className="py-2">{m.shortLabel}<span className="type-unit ml-1.5 font-normal text-ink-2">{m.unit}</span></RowHead><Cell className="py-2"><input type="checkbox" aria-label={`${m.label} on`} checked={on} disabled={away || (!station.own && !original!.sensors.includes(m.key))} onChange={() => toggle(m.key)} className="size-4 accent-(--rs-accent)" /></Cell>
                        {p.length < 2 ? <Cell colSpan={6} className="py-2">No readings</Cell> : <><Cell className="py-1"><Sparkline values={thin(v, 120)} width={110} height={26} /></Cell><Cell numeric className="py-2">{v.reduce((a, b) => Math.min(a, b), Infinity).toFixed(m.decimals)}</Cell><Cell numeric className="py-2">{v.reduce((a, b) => Math.max(a, b), -Infinity).toFixed(m.decimals)}</Cell><Cell numeric className="py-2">{Math.round(coverage(p, p[0].t, p[p.length - 1].t, series!.step(station.id, m.key)) * 100)}%</Cell><Cell className="whitespace-nowrap py-2">{formatMoment(p[p.length - 1].t)}</Cell><Cell className="py-2">{!on ? 'Off' : n ? <Status tone="warn">{n} flag{n === 1 ? '' : 's'}</Status> : <Status tone="ok">Clean</Status>}</Cell></>}</tr>;
                    })}
                  </Table>
                </Pane>
                <Pane title="Datasets" note="A measure takes its readings from one dataset only" pad={false}>
                  {linked.length > 0 && <Table inset caption="Linked datasets" columns={[{ label: 'Dataset' }, { label: 'Measures' }, { label: 'Values are' }, { label: 'Source' }, { label: 'Unlink', hidden: true }]}>
                    {linked.map((d) => <tr key={d.id}><RowHead className="py-2"><Link href={`/data?dataset=${d.id}`} className="text-accent underline underline-offset-2">{d.name}</Link></RowHead><Cell className="py-2">{d.fields.flatMap((f) => (f.metric ? [SENSOR_METRICS.find((m) => m.key === f.metric)!.shortLabel] : [])).join(', ')}</Cell><Cell className="py-2">{NATURES[d.nature]}</Cell><Cell className="py-2">{d.source}</Cell><Cell className="py-1 text-right"><Button className="h-8" onClick={async () => setMessage((await linkDataset(d.id, null)) ?? `${d.name} unlinked. The dataset itself is kept.`)}>Unlink</Button></Cell></tr>)}
                  </Table>}
                  <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                    {linked.length === 0 && <span className="type-body text-ink-2">No dataset is linked.</span>}
                    {free.length > 0 && <select aria-label="Link a dataset" value="" onChange={async (e) => setMessage((await linkDataset(e.target.value, station.id, station.name)) ?? 'Linked. Choose “Your data” in the top bar to see it in every workspace.')} className="type-td h-8 max-w-72 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="" disabled>Link a dataset</option>{free.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}
                    <Link href="/data?kind=time-series" className="type-meta text-accent underline underline-offset-2">Import a time series</Link>
                    {linked.length > 0 && t.mode !== 'data' && t.hasData && <Button className="h-8" onClick={() => showMode('data')}>Show your data</Button>}
                  </div>
                </Pane>
                {series && <Pane title="Data flags" note={own.length ? 'Choose one to see it on the timeline' : undefined} pad={false}>
                  <div className="px-4 pt-3"><FlagStrip flags={own} from={series.start} to={series.end} onShow={show} /></div>
                  {own.length === 0 ? <p className="type-body p-4 text-ink-2">The checks found nothing unusual in this station’s readings.</p> : (
                    <ul className="divide-y divide-line">{own.slice(0, 60).map((f) => <li key={`${f.metric}${f.kind}${f.from}`}><button type="button" onClick={() => show(f)} className="grid w-full grid-cols-[7.5rem_10.5rem_minmax(0,1fr)] items-baseline gap-3 px-4 py-2 text-left -outline-offset-2 hover:bg-interactive max-sm:grid-cols-1 max-sm:gap-0"><Status tone={KIND[f.kind][0]}>{KIND[f.kind][1]}</Status><span className="type-meta text-ink-2">{formatMoment(f.from)}</span><span className="type-meta text-ink">{SENSOR_METRICS.find((m) => m.key === f.metric)!.label}: {f.detail}</span></button></li>)}</ul>
                  )}
                  <p className="type-caption border-t border-line px-4 py-2.5 text-ink-2">{own.length > 60 && `The first 60 of ${own.length} are listed. `}{series.kind === 'simulated' && 'Four faults were planted in the record on purpose: one stuck sensor at Assi Ghat and three spikes at Ramnagar. '}The checks only flag. They never delete or repair a reading.</p>
                </Pane>}
                <Pane title="Station log" note={`${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}, saved in this browser`}>
                  <form className="grid grid-cols-1 gap-3 md:grid-cols-[12rem_minmax(0,1fr)_auto] md:items-end" onSubmit={(e) => { e.preventDefault(); if (!log.text.trim()) return; stationStore.set((b) => ({ ...b, log: [{ id: crypto.randomUUID(), stationId: station.id, kind: log.kind, text: log.text.trim(), at: new Date().toISOString() }, ...b.log].slice(0, 500) })); setLog({ ...log, text: '' }); }}>
                    <SelectField label="Kind" value={log.kind} onChange={(e) => setLog({ ...log, kind: e.target.value as LogKind })}>{Object.entries(LOG_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
                    <TextArea label="What was done or seen" rows={1} maxLength={2000} value={log.text} onChange={(e) => setLog({ ...log, text: e.target.value })} className="[&_textarea]:min-h-9" />
                    <Button type="submit" disabled={!log.text.trim()}>Add entry</Button>
                  </form>
                  <ul className="mt-3 divide-y divide-line">{entries.map((e) => <li key={e.id} className="flex items-start gap-3 py-2"><div className="min-w-0 flex-1"><p className="type-meta font-medium text-ink">{LOG_KINDS[e.kind]}<span className="ml-2 font-normal text-ink-2">{new Date(e.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span></p><p className="type-body whitespace-pre-wrap text-ink-2">{e.text}</p></div><button type="button" aria-label="Delete entry" onClick={() => stationStore.set((b) => ({ ...b, log: b.log.filter((x) => x.id !== e.id) }))} className="grid size-8 place-items-center rounded-control text-ink-2 hover:text-crit"><Trash2 size={14} /></button></li>)}</ul>
                </Pane>
              </PaneGrid>}
          </div>
        } />
      <Inspector title={station.name} subtitle={station.own ? 'Your station' : 'Demonstration station'}>
        <InspectorSection><PropertyList items={[['Readings', series ? <ProvenanceTag key="p" kind={series.kind} /> : 'None'], ['Code', station.code], ['River', station.riverName || 'Not given'], ['Position', formatLatLng([station.longitude, station.latitude])], ['Role', STATION_TYPES[station.type]], [station.own ? 'Ground elevation' : 'Elevation, unsourced', station.elevation === null ? 'Not given' : station.elevation.toFixed(1), station.elevation === null ? '' : 'm'], [station.own ? 'Added' : 'Installed, invented', station.installDate]]} />{station.own && <p className="type-caption mt-3 text-ink-2">{station.basis ? `Position from: ${station.basis}` : 'No source is given for the position.'}</p>}</InspectorSection>
        <InspectorSection title="Data checks"><div className="space-y-4">
          <RangeField label="Same value in a row, to call it stuck" unit="" min={3} max={48} step={1} value={options.stuckRun} onChange={(stuckRun) => setOptions({ ...options, stuckRun })} />
          <RangeField label="Jump, in usual steps, to call it a spike" unit="×" min={3} max={40} step={1} value={options.spikeFactor} onChange={(spikeFactor) => setOptions({ ...options, spikeFactor })} />
          <Button onClick={() => setOptions(QUALITY_DEFAULTS)}>Restore starting values</Button>
          <p className="type-caption text-ink-2">Applied to every station. A starting point chosen for the synthetic record, not a standard. The usual step is the median change between readings.</p>
        </div></InspectorSection>
      </Inspector>
    </Workspace>
  );
}

function Compare({ stations, seriesOf, onOpen }: { stations: Station[]; seriesOf: (s: Station) => Archive | null; onOpen: (id: string) => void }) {
  return (
    <Pane title="All stations" note={`${stations.length} shown. The list on the left filters them.`} pad={false}>
      <Table inset caption="All stations" columns={[{ label: 'Station' }, { label: 'Readings' }, { label: 'Status' }, { label: 'Position' }, { label: 'Measures', numeric: true }, { label: 'Datasets', numeric: true }, { label: 'First reading' }, { label: 'Last reading' }, { label: 'Usual step' }]}>
        {stations.map((s) => { const a = seriesOf(s), rows = a?.rows(s.id) ?? []; return (
          <tr key={s.id}><RowHead className="py-2"><button type="button" onClick={() => onOpen(s.id)} className="text-left text-accent underline-offset-2 hover:underline">{s.name}</button><span className="type-caption block font-normal text-ink-2">{s.code}</span></RowHead>
            <Cell className="py-2">{a ? <ProvenanceTag kind={a.kind} /> : 'None'}</Cell><Cell className="py-2">{STATUSES[s.status as UserStatus] ?? s.status}</Cell><Cell className="whitespace-nowrap py-2">{formatLatLng([s.longitude, s.latitude])}</Cell><Cell numeric className="py-2">{s.sensors.length}</Cell><Cell numeric className="py-2">{a?.sources(s.id).length ?? 0}</Cell>
            <Cell className="whitespace-nowrap py-2">{rows.length ? formatMoment(rows[0].timestamp) : '–'}</Cell><Cell className="whitespace-nowrap py-2">{rows.length ? formatMoment(rows[rows.length - 1].timestamp) : '–'}</Cell><Cell className="py-2">{a ? formatDuration(a.step(s.id)) : '–'}</Cell></tr>); })}
      </Table>
    </Pane>
  );
}

function FlagStrip({ flags, from, to, onShow }: { flags: Flag[]; from: number; to: number; onShow: (f: Flag) => void }) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const x = (t: number) => ((t - from) / (to - from)) * width;
  return <div ref={ref}>{width > 0 && <svg width={width} height="34" aria-hidden className="block"><rect y="6" width={width} height="8" fill="var(--rs-interactive)" />{flags.slice(0, 500).map((f) => <rect key={`${f.metric}${f.kind}${f.from}`} x={Math.max(0, x(f.from) - 1.5)} y="2" width={Math.max(4, x(f.to) - x(f.from))} height="16" fill={f.kind === 'missing' ? 'var(--rs-ink-muted)' : 'var(--rs-warn)'} className="cursor-pointer" onClick={() => onShow(f)} />)}{axisTicks(from, to).map((d) => <text key={d} x={x(d)} y="31" fontSize="11.5" textAnchor={x(d) < 30 ? 'start' : x(d) > width - 30 ? 'end' : 'middle'} fill="var(--rs-ink-muted)">{axisLabel(d, from, to)}</text>)}</svg>}</div>;
}
