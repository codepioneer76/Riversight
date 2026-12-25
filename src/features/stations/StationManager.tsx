'use client';
import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { SelectField, TextArea } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import RangeField from '@/components/ui/RangeField';
import Split from '@/components/ui/Split';
import Sparkline from '@/components/charts/Sparkline';
import Status, { ThresholdStatus, type Tone } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { mockStations } from '@/data/mockStations';
import { LOG_KINDS, stationStore, useStationBook, type LogKind, type StationChange } from '@/data/stationStore';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useTelemetryState } from '@/hooks/useTelemetry';
import { useSize } from '@/hooks/useSize';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS } from '@/lib/constants';
import { formatLatLng } from '@/lib/geo/geodesy';
import { formatRecordTime } from '@/lib/formatters';
import { QUALITY_DEFAULTS, checkQuality, type QualityFlag } from '@/lib/analysis/quality';
import { HOUR, RECORD_END, recordFor, thin } from '@/lib/simulation/record';
import { stationState } from '@/lib/stationState';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';

const KIND: Record<QualityFlag['kind'], [Tone, string]> = { stuck: ['warn', 'Stuck value'], spike: ['warn', 'Spike'], missing: ['unavailable', 'Gap'] };
const STATUSES = { active: 'Active', maintenance: 'Under maintenance', inactive: 'Switched off' } as const;

export default function StationManager() {
  const { stations, confirmed, history, shape } = useTelemetryState();
  const { stationId, update } = useWorkspace();
  const book = useStationBook();
  const [options, setOptions] = useState(QUALITY_DEFAULTS);
  const [log, setLog] = useState<{ kind: LogKind; text: string }>({ kind: 'inspection', text: '' });
  const station = stations.find((s) => s.id === stationId) ?? stations[0];
  const original = mockStations.find((s) => s.id === station.id)!;

  const flags = useMemo(() => Object.fromEntries(mockStations.map((s) => [s.id, s.sensors.flatMap((m) => checkQuality(recordFor(s.id, shape).map((r) => ({ t: r.timestamp, v: r[m] })), HOUR, { ...options, zeroIsNormal: m === 'rainfall' }).map((f) => ({ ...f, metric: m })))])), [options, shape]);
  const own = flags[station.id];
  const entries = book.log.filter((e) => e.stationId === station.id);
  const change = (c: Partial<StationChange>) => stationStore.set((b) => {
    const next: StationChange = { ...(b.changes[station.id] ?? { off: [] }), ...c };
    const rest = Object.fromEntries(Object.entries(b.changes).filter(([id]) => id !== station.id));
    const plain = !next.off.length && (next.status === undefined || next.status === original.status);
    return { ...b, changes: plain ? rest : { ...rest, [station.id]: next } };
  });
  const toggle = (m: ThresholdMetric) => { const off = book.changes[station.id]?.off ?? []; change({ off: off.includes(m) ? off.filter((x) => x !== m) : [...off, m] }); };
  const show = (f: QualityFlag & { metric: ThresholdMetric }) => { telemetryStore.setMode('record'); telemetryStore.setMetric(f.metric); telemetryStore.setRange(Math.max(0, f.from - 72 * HOUR), Math.min(RECORD_END, f.to + 72 * HOUR)); telemetryStore.seek(f.from); };

  return (
    <Workspace fill title="Stations and sensors" data={{ kind: 'simulated', text: 'Demonstration stations. No instrument is installed or controlled. Changes here affect only this browser.' }}
      toolbar={Object.keys(book.changes).length > 0 && <Button onClick={() => stationStore.set((b) => ({ ...b, changes: {} }))}>Restore all stations</Button>}>
      <Split id="stations-list" label="Width of the station list" axis="x" sized="before" initial={290} min={200} max={460}
        before={<ul className="flex-1 divide-y divide-line overflow-y-auto bg-chrome">{stations.map((s) => {
          const n = flags[s.id].length;
          return <li key={s.id}><button type="button" aria-pressed={s.id === station.id} onClick={() => update({ stationId: s.id })} className={cn('w-full border-l-2 px-4 py-2.5 text-left -outline-offset-2', s.id === station.id ? 'border-accent bg-interactive' : 'border-transparent hover:bg-interactive/60')}>
            <span className="flex items-center justify-between gap-3"><span className="type-td font-medium text-ink">{s.name}</span><ThresholdStatus state={stationState(s, confirmed, history)} /></span>
            <span className="type-caption flex justify-between text-ink-2"><span>{s.code}, {s.sensors.length} sensors on</span>{n > 0 && <span className="text-warn">{n} data flag{n === 1 ? '' : 's'}</span>}</span></button></li>;
        })}</ul>}
        after={
          <div className="flex-1 overflow-y-auto">
            <PaneGrid>
              <Pane title={station.name} note={station.description} actions={<label className="type-metric flex items-center gap-2 text-ink-2">Status<select value={station.status} onChange={(e) => change({ status: e.target.value as StationChange['status'] })} className="type-td h-8 rounded-control border border-line-strong bg-canvas px-2 text-ink">{Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}>
                {station.status !== 'active' ? <p className="type-body text-ink-2">This station sends no readings, so the map and every chart show it as not reporting.</p> : <p className="type-body text-ink-2">Setting a station to maintenance, or switching a sensor off, removes it from the map, charts, limits and events everywhere.</p>}
              </Pane>
              <Pane title="Sensors" note="Checked over the whole 90-day record" pad={false}>
                <Table inset caption="Sensors" columns={[{ label: 'Sensor' }, { label: 'On' }, { label: 'Record' }, { label: 'Readings', numeric: true }, { label: 'Lowest', numeric: true }, { label: 'Highest', numeric: true }, { label: 'Data check' }]}>
                  {SENSOR_METRICS.filter((m) => original.sensors.includes(m.key)).map((m) => {
                    const rows = recordFor(station.id, shape), v = rows.map((r) => r[m.key]), n = own.filter((f) => f.metric === m.key).length, on = station.sensors.includes(m.key);
                    return <tr key={m.key} className={cn(!on && 'opacity-60')}><RowHead className="py-2">{m.label}<span className="type-unit ml-1.5 font-normal text-ink-2">{m.unit}</span></RowHead><Cell className="py-2"><input type="checkbox" aria-label={`${m.label} on`} checked={on} onChange={() => toggle(m.key)} className="size-4 accent-(--rs-accent)" /></Cell><Cell className="py-1"><Sparkline values={thin(v, 120)} width={150} height={26} /></Cell><Cell numeric className="py-2">{rows.length}</Cell><Cell numeric className="py-2">{Math.min(...v).toFixed(m.decimals)}</Cell><Cell numeric className="py-2">{Math.max(...v).toFixed(m.decimals)}</Cell><Cell className="py-2">{n ? <Status tone="warn">{n} flag{n === 1 ? '' : 's'}</Status> : <Status tone="ok">Clean</Status>}</Cell></tr>;
                  })}
                </Table>
              </Pane>
              <Pane title="Data flags" note={own.length ? 'Choose one to see it on the timeline' : undefined} pad={false}>
                <div className="px-4 pt-3"><FlagStrip flags={own} onShow={show} /></div>
                {own.length === 0 ? <p className="type-body p-4 text-ink-2">The checks found nothing unusual in this station’s record.</p> : (
                  <ul className="divide-y divide-line">{own.slice(0, 60).map((f) => <li key={`${f.metric}${f.kind}${f.from}`}><button type="button" onClick={() => show(f)} className="grid w-full grid-cols-[7.5rem_8rem_minmax(0,1fr)] items-baseline gap-3 px-4 py-2 text-left -outline-offset-2 hover:bg-interactive max-sm:grid-cols-1 max-sm:gap-0"><Status tone={KIND[f.kind][0]}>{KIND[f.kind][1]}</Status><span className="type-meta text-ink-2">{formatRecordTime(f.from)}</span><span className="type-meta text-ink">{SENSOR_METRICS.find((m) => m.key === f.metric)!.label}: {f.detail}</span></button></li>)}</ul>
                )}
                <p className="type-caption border-t border-line px-4 py-2.5 text-ink-2">Four faults were planted in the record on purpose: one stuck sensor at Assi Ghat and three spikes at Ramnagar. The checks only flag. They never delete or repair a reading.</p>
              </Pane>
              <Pane title="Station log" note={`${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}, saved in this browser`}>
                <form className="grid grid-cols-1 gap-3 md:grid-cols-[12rem_minmax(0,1fr)_auto] md:items-end" onSubmit={(e) => { e.preventDefault(); if (!log.text.trim()) return; stationStore.set((b) => ({ ...b, log: [{ id: crypto.randomUUID(), stationId: station.id, kind: log.kind, text: log.text.trim(), at: new Date().toISOString() }, ...b.log].slice(0, 500) })); setLog({ ...log, text: '' }); }}>
                  <SelectField label="Kind" value={log.kind} onChange={(e) => setLog({ ...log, kind: e.target.value as LogKind })}>{Object.entries(LOG_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
                  <TextArea label="What was done or seen" rows={1} maxLength={2000} value={log.text} onChange={(e) => setLog({ ...log, text: e.target.value })} className="[&_textarea]:min-h-9" />
                  <Button type="submit" disabled={!log.text.trim()}>Add entry</Button>
                </form>
                <ul className="mt-3 divide-y divide-line">{entries.map((e) => <li key={e.id} className="flex items-start gap-3 py-2"><div className="min-w-0 flex-1"><p className="type-meta font-medium text-ink">{LOG_KINDS[e.kind]}<span className="ml-2 font-normal text-ink-2">{new Date(e.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span></p><p className="type-body whitespace-pre-wrap text-ink-2">{e.text}</p></div><button type="button" aria-label="Delete entry" onClick={() => stationStore.set((b) => ({ ...b, log: b.log.filter((x) => x.id !== e.id) }))} className="grid size-8 place-items-center rounded-control text-ink-2 hover:text-crit"><Trash2 size={14} /></button></li>)}</ul>
              </Pane>
            </PaneGrid>
          </div>
        } />
      <Inspector title="Data checks" subtitle="Applied to every station">
        <InspectorSection><div className="space-y-4">
          <RangeField label="Same value in a row, to call it stuck" unit="" min={3} max={48} step={1} value={options.stuckRun} onChange={(stuckRun) => setOptions({ ...options, stuckRun })} />
          <RangeField label="Jump, in usual steps, to call it a spike" unit="×" min={3} max={40} step={1} value={options.spikeFactor} onChange={(spikeFactor) => setOptions({ ...options, spikeFactor })} />
          <Button onClick={() => setOptions(QUALITY_DEFAULTS)}>Restore starting values</Button>
          <p className="type-caption text-ink-2">These settings are a starting point chosen for this synthetic record. They are not a standard. The usual step is the median change between readings.</p>
        </div></InspectorSection>
        <InspectorSection title="Station record"><PropertyList items={[['Code', station.code], ['Position', formatLatLng([station.longitude, station.latitude])], ['Role', <span key="r" className="capitalize">{station.type}</span>], ['Elevation, unsourced', station.elevation.toFixed(1), 'm'], ['Installed, invented', station.installDate]]} /></InspectorSection>
      </Inspector>
    </Workspace>
  );
}

function FlagStrip({ flags, onShow }: { flags: Array<QualityFlag & { metric: ThresholdMetric }>; onShow: (f: QualityFlag & { metric: ThresholdMetric }) => void }) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const x = (t: number) => (t / RECORD_END) * width;
  return <div ref={ref}>{width > 0 && <svg width={width} height="34" aria-hidden className="block"><rect y="6" width={width} height="8" fill="var(--rs-interactive)" />{flags.map((f) => <rect key={`${f.metric}${f.kind}${f.from}`} x={Math.max(0, x(f.from) - 1.5)} y="2" width={Math.max(4, x(f.to) - x(f.from))} height="16" fill="var(--rs-warn)" className="cursor-pointer" onClick={() => onShow(f)} />)}{[0, 30, 60, 90].map((d) => <text key={d} x={(d / 90) * width} y="31" fontSize="11.5" textAnchor={d === 0 ? 'start' : d === 90 ? 'end' : 'middle'} fill="var(--rs-ink-muted)">Day {d}</text>)}</svg>}</div>;
}
