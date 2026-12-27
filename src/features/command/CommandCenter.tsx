'use client';
import { useState, type ReactNode } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import Status from '@/components/ui/Status';
import ToggleGroup from '@/components/ui/ToggleGroup';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { useBoards } from '@/data/boardStore';
import { INCIDENT_STATUS, useIncidents } from '@/data/incidentStore';
import MapKey from '@/features/map/MapKey';
import { MapView } from '@/features/map/MapFrame';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useDataLabel, useRangeReadings, useTelemetry } from '@/hooks/useTelemetry';
import { SENSOR_METRICS } from '@/lib/constants';
import { isOpen } from '@/lib/events/shelf';
import { formatDuration } from '@/lib/formatters';
import { formatMoment, formatSpan } from '@/lib/timeAxis';
import { allStationStates, stationLabels } from '@/lib/stationState';
import Workspace from '@/workspace/Workspace';
import { COMMAND_PANELS, DEFAULT_ARRANGEMENT, DOCKED_PANELS, togglePanel, useWorkspace, type CommandPanel } from '@/workspace/workspaceStore';
import BoardBar from './BoardBar';
import BoardView from './BoardView';
import DockPanel from './DockPanel';
import EventList from './EventList';
import NetworkHeat from './NetworkHeat';
import NetworkMatrix from './NetworkMatrix';
import StationInspector from './StationInspector';
import Strips from './Strips';

const PANELS = (Object.keys(COMMAND_PANELS) as CommandPanel[]).map((value) => ({ value, label: COMMAND_PANELS[value] }));
export default function CommandCenter() {
  const { stationId, panels, widths, update } = useWorkspace();
  const { all, archive, confirmed, events, stations, allStations, mode, cursor, from, to, metric, rules } = useTelemetry(stationId);
  const range = useRangeReadings();
  const incidents = useIncidents().filter((i) => i.status !== 'resolved');
  const boards = useBoards(), board = boards.list.find((b) => b.id === boards.open);
  const [arranging, setArranging] = useState(false);
  const [dragged, setDragged] = useState<string | null>(null);
  const station = stations.find((s) => s.id === stationId) ?? stations[0];
  const states = allStationStates(stations, confirmed, all, rules);
  const count = (s: string) => Object.values(states).filter((x) => x === s).length;
  const open = events.filter(isOpen);
  const record = mode !== 'live';
  // Your own stations stay on the map in every view. In the simulated ones they simply have no reading.
  const onMap = [...stations, ...allStations.filter((s) => s.own && !stations.some((x) => x.id === s.id))];
  const pick = (id: string, m?: ThresholdMetric) => { update({ stationId: id }); if (m) telemetryStore.setMetric(m); };
  const seek = record ? telemetryStore.seek : undefined;
  const own = range[station.id] ?? [];
  const period = record ? formatSpan(from, to) : `Last ${formatDuration(own.length > 1 ? own.at(-1)!.timestamp - own[0].timestamp : 0)}`;
  const docked = panels.filter((p) => DOCKED_PANELS.includes(p));

  const label = useDataLabel(`Ganga at Varanasi, demonstration network. ${count('normal')} stations normal, ${count('warning')} warning, ${count('critical')} critical, ${count('unknown')} not reporting.`);

  const move = (id: CommandPanel, before: CommandPanel | null) => {
    if (id === before) return;
    const rest = panels.filter((p) => p !== id), i = before ? rest.indexOf(before) : rest.length;
    update({ panels: [...rest.slice(0, i), id, ...rest.slice(i)] });
  };
  const nudge = (id: CommandPanel, d: number) => { const i = docked.indexOf(id), j = i + d; if (j < 0 || j >= docked.length) return; const next = [...docked]; [next[i], next[j]] = [next[j], next[i]]; update({ panels: [...next, ...panels.filter((p) => !DOCKED_PANELS.includes(p))] }); };

  const content: Partial<Record<CommandPanel, { title: ReactNode; note?: ReactNode; actions?: ReactNode; body: ReactNode; bodyClass?: string }>> = {
    map: { title: 'River map', note: `${SENSOR_METRICS.find((m) => m.key === metric)!.label}${record ? `, ${formatMoment(cursor)}` : ', now'}`, body: <><div className="relative isolate h-[400px] xl:h-[max(380px,calc(100dvh-500px))]"><MapView stations={onMap} states={states} labels={stationLabels(stations, all, metric)} selection={{ type: 'station', id: stationId }} onSelect={(s) => { if (s.type === 'station') pick(s.id); }} /></div><MapKey /></> },
    events: {
      title: 'Limit events', note: open.length > 0 ? `${open.length} open` : undefined, bodyClass: 'overflow-y-auto',
      actions: open.length > 1 && <Button className="h-8" onClick={() => telemetryStore.acknowledge(open.map((e) => e.id))}>Acknowledge all</Button>,
      body: <EventList events={events.filter((e) => !e.shelved).slice(0, 40)} onSelect={(e) => pick(e.stationId, e.metric)} empty={mode === 'data' ? (rules.rules.length ? 'No rule has been met up to this point. Move the clock forward.' : 'Your data is judged only by rules you write, and there are none yet. Add one in Alerts and incidents.') : record ? 'No limit has been crossed up to this point in the record. Press play, or move the clock to day 36.' : 'No limit has been crossed since you opened the app. Choose another condition in the top bar, or switch to the 90-day record.'} />,
    },
    network: { title: 'Network', note: `Latest value${mode === 'data' ? '' : ' and warning limit'}. Choose a cell to focus it everywhere.`, body: <NetworkMatrix rules={rules} archive={archive} stations={stations} all={all} confirmed={confirmed} stationId={stationId} metric={metric} onPick={pick} /> },
    heat: {
      title: 'Network over time', note: period, bodyClass: 'p-4',
      actions: <select aria-label="Measure" value={metric} onChange={(e) => telemetryStore.setMetric(e.target.value as ThresholdMetric)} className="type-meta h-8 rounded-control border border-line-strong/60 bg-canvas px-2 text-ink">{SENSOR_METRICS.map((m) => <option key={m.key} value={m.key}>{m.shortLabel}</option>)}</select>,
      body: <NetworkHeat rules={rules} stations={stations} data={range} metric={metric} stationId={stationId} clock={record} onPick={(id, t) => { pick(id); seek?.(t); }} />,
    },
    incidents: {
      title: 'Open incidents', note: String(incidents.length), actions: <Link href="/alerts" className="type-meta text-accent underline underline-offset-2">Manage</Link>, bodyClass: 'overflow-y-auto',
      body: incidents.length === 0 ? <p className="type-body p-4 text-ink-2">None. Group related events into an incident in Alerts and incidents.</p>
        : <ul className="divide-y divide-line">{incidents.slice(0, 20).map((i) => <li key={i.id}><Link href={`/alerts?incident=${i.id}`} className="block px-4 py-2.5 -outline-offset-2 hover:bg-interactive"><Status tone={i.severity === 'critical' ? 'crit' : 'warn'} className="capitalize">{i.severity}</Status><span className="type-td block font-medium text-ink">{i.title}</span><span className="type-caption text-ink-2">{INCIDENT_STATUS[i.status]}{i.owner && `, ${i.owner}`}, {i.events.length} events</span></Link></li>)}</ul>,
    },
    strips: {
      title: station.name, note: `${period}.${record ? ' Click a strip to move the clock.' : ''}`, bodyClass: 'grid grid-cols-1 gap-px bg-line xl:grid-cols-2',
      body: station.status !== 'active' ? <p className="type-body bg-surface p-4 text-ink-2 xl:col-span-2">{station.name} is not reporting. Choose another station.</p> : <Strips station={station} />,
    },
  };

  if (board) return (
    <Workspace fill title={board.name} data={label} toolbar={<BoardBar board={board} arranging={arranging} onArrange={setArranging} />}>
      <BoardView key={board.id} board={board} arranging={arranging} />
      <StationInspector station={station} />
    </Workspace>
  );
  return (
    <Workspace fill title="River Intelligence Command Center"
      data={label}
      toolbar={<><BoardBar arranging={arranging} onArrange={setArranging} /><Button aria-pressed={arranging} onClick={() => setArranging(!arranging)}><SlidersHorizontal size={15} aria-hidden />{arranging ? 'Finish arranging' : 'Arrange panels'}</Button></>}>
      {arranging && <div className="animate-reveal flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-chrome px-4 py-2.5"><ToggleGroup label="Panels to show" options={PANELS} selected={panels} onToggle={togglePanel} /><p className="type-caption text-ink-2">Drag a panel by its title, or use its arrows. Save the result from the Layouts menu.</p><Button className="h-8" onClick={() => update({ panels: DEFAULT_ARRANGEMENT.panels, widths: DEFAULT_ARRANGEMENT.widths })}>Restore original</Button></div>}
      <div className="flex-1 bg-surface lg:overflow-y-auto">
        <div className="grid grid-cols-1 gap-px bg-line xl:grid-cols-12">
          {docked.map((id, i) => {
            const c = content[id]!;
            return (
              <DockPanel key={id} id={id} name={COMMAND_PANELS[id]} dock={{ arranging, dragged, setDragged }} first={i === 0} last={i === docked.length - 1} width={widths[id]} title={c.title} note={c.note} actions={c.actions} bodyClass={c.bodyClass} follows={(id === 'events' || id === 'incidents') && widths[id] < 12}
                onDropBefore={(from) => move(from as CommandPanel, id)} onNudge={(by) => nudge(id, by)} onWidth={(w) => update({ widths: { ...widths, [id]: w } })} onRemove={() => togglePanel(id)}>{c.body}</DockPanel>
            );
          })}
          {docked.length === 0 && <p className="type-body bg-surface p-6 text-ink-2 xl:col-span-12">Every panel is hidden. Use Arrange panels to bring them back.</p>}
        </div>
      </div>
      {(panels.includes('gauge') || panels.includes('readings')) && <StationInspector station={station} gauge={panels.includes('gauge')} readings={panels.includes('readings')} />}
    </Workspace>
  );
}

