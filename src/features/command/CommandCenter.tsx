'use client';
import { useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, GripVertical, SlidersHorizontal, X } from 'lucide-react';
import Link from 'next/link';
import TimeSeriesChart from '@/components/charts/TimeSeriesChart';
import Button from '@/components/ui/Button';
import Status from '@/components/ui/Status';
import ToggleGroup from '@/components/ui/ToggleGroup';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { INCIDENT_STATUS, useIncidents } from '@/data/incidentStore';
import MapKey from '@/features/map/MapKey';
import { MapView } from '@/features/map/MapFrame';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useDataLabel, useRangeReadings, useTelemetry } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS, TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { formatDuration } from '@/lib/formatters';
import { limitLines } from '@/lib/rules/rules';
import { latestOf, sample } from '@/lib/series/archive';
import { formatMoment, formatSpan } from '@/lib/timeAxis';
import { allStationStates, stationLabels } from '@/lib/stationState';
import Workspace from '@/workspace/Workspace';
import { COMMAND_PANELS, DEFAULT_ARRANGEMENT, DOCKED_PANELS, PANEL_WIDTHS, togglePanel, useWorkspace, type CommandPanel } from '@/workspace/workspaceStore';
import EventList from './EventList';
import NetworkHeat from './NetworkHeat';
import NetworkMatrix from './NetworkMatrix';
import StationInspector from './StationInspector';

const PANELS = (Object.keys(COMMAND_PANELS) as CommandPanel[]).map((value) => ({ value, label: COMMAND_PANELS[value] }));
/** Written out so that Tailwind finds them. */
const SPAN: Record<number, string> = { 3: 'xl:col-span-3', 4: 'xl:col-span-4', 6: 'xl:col-span-6', 8: 'xl:col-span-8', 9: 'xl:col-span-9', 12: 'xl:col-span-12' };

export default function CommandCenter() {
  const { stationId, panels, widths, update } = useWorkspace();
  const { all, confirmed, events, history, stations, allStations, mode, cursor, from, to, metric, rules, archive } = useTelemetry(stationId);
  const range = useRangeReadings();
  const incidents = useIncidents().filter((i) => i.status !== 'resolved');
  const [arranging, setArranging] = useState(false);
  const [dragged, setDragged] = useState<CommandPanel | null>(null);
  const station = stations.find((s) => s.id === stationId) ?? stations[0];
  const states = allStationStates(stations, confirmed, all, rules);
  const count = (s: string) => Object.values(states).filter((x) => x === s).length;
  const open = events.filter((e) => !e.acknowledged);
  const record = mode !== 'live';
  // Your own stations stay on the map in every view. In the simulated ones they simply have no reading.
  const onMap = [...stations, ...allStations.filter((s) => s.own && !stations.some((x) => x.id === s.id))];
  const pick = (id: string, m?: ThresholdMetric) => { update({ stationId: id }); if (m) telemetryStore.setMetric(m); };
  const seek = record ? telemetryStore.seek : undefined;
  const strips = SENSOR_METRICS.filter((m) => station.sensors.includes(m.key)).sort((a, b) => Number(b.key === metric) - Number(a.key === metric)).slice(0, 4);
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
      body: <EventList events={events.slice(0, 40)} onSelect={(e) => pick(e.stationId, e.metric)} empty={mode === 'data' ? (rules.rules.length ? 'No rule has been met up to this point. Move the clock forward.' : 'Your data is judged only by rules you write, and there are none yet. Add one in Alerts and incidents.') : record ? 'No limit has been crossed up to this point in the record. Press play, or move the clock to day 36.' : 'No limit has been crossed since you opened the app. Choose another condition in the top bar, or switch to the 90-day record.'} />,
    },
    network: { title: 'Network', note: `Latest value${mode === 'data' ? '' : ' and warning limit'}. Choose a cell to focus it everywhere.`, body: <NetworkMatrix rules={rules} stations={stations} all={all} confirmed={confirmed} stationId={stationId} metric={metric} onPick={pick} /> },
    heat: {
      title: 'Network over time', note: period, bodyClass: 'p-4',
      actions: <select aria-label="Measure" value={metric} onChange={(e) => telemetryStore.setMetric(e.target.value as ThresholdMetric)} className="type-meta h-8 rounded-control border border-line-strong/60 bg-canvas px-2 text-ink">{SENSOR_METRICS.map((m) => <option key={m.key} value={m.key}>{m.shortLabel}</option>)}</select>,
      body: <NetworkHeat rules={rules} stations={stations} data={range} metric={metric} stationId={stationId} cursor={record ? cursor : undefined} onPick={(id, t) => { pick(id); seek?.(t); }} />,
    },
    incidents: {
      title: 'Open incidents', note: String(incidents.length), actions: <Link href="/alerts" className="type-meta text-accent underline underline-offset-2">Manage</Link>, bodyClass: 'overflow-y-auto',
      body: incidents.length === 0 ? <p className="type-body p-4 text-ink-2">None. Group related events into an incident in Alerts and incidents.</p>
        : <ul className="divide-y divide-line">{incidents.slice(0, 20).map((i) => <li key={i.id}><Link href={`/alerts?incident=${i.id}`} className="block px-4 py-2.5 -outline-offset-2 hover:bg-interactive"><Status tone={i.severity === 'critical' ? 'crit' : 'warn'} className="capitalize">{i.severity}</Status><span className="type-td block font-medium text-ink">{i.title}</span><span className="type-caption text-ink-2">{INCIDENT_STATUS[i.status]}{i.owner && `, ${i.owner}`}, {i.events.length} events</span></Link></li>)}</ul>,
    },
    strips: {
      title: station.name, note: `${period}.${record ? ' Click a strip to move the clock.' : ''}`, bodyClass: 'grid grid-cols-1 gap-px bg-line xl:grid-cols-2',
      body: station.status !== 'active' ? <p className="type-body bg-surface p-4 text-ink-2 xl:col-span-2">{station.name} is not reporting. Choose another station.</p> : strips.map((m) => {
        const { rows } = sample(range, [station.id], m.key, record ? archive.step(station.id, m.key) : TELEMETRY_UPDATE_INTERVAL, 360), values = rows.flatMap((r) => (r[station.id] === null ? [] : [r[station.id] as number]));
        const last = latestOf(history, m.key);
        // A limit far from the values would flatten the curve, so only near ones are drawn.
        const lines = limitLines(rules.for(station.id, m.key)).filter((l) => l.severity === 'warning' && values.length > 0 && (l.side === 'above' ? Math.max(...values) > l.value * 0.6 : Math.min(...values) < l.value * 1.4));
        return (
          <div key={m.key} className="min-h-[186px] bg-surface px-4 py-2.5">
            <h3 className={cn('type-metric flex items-baseline justify-between', m.key === metric ? 'text-ink' : 'text-ink-2')}>{m.label}{last && <span className="type-td font-semibold text-ink">{last.value.toFixed(m.decimals)} <span className="type-unit font-normal text-ink-2">{m.unit}</span></span>}</h3>
            {rows.length === 0 ? <p className="type-caption py-6 text-ink-2">No readings in this range.</p> : <TimeSeriesChart data={rows.map((r) => ({ timestamp: r.x, value: r[station.id] }))} syncId="command" height={146} unit={m.unit} name={m.label} decimals={m.decimals} cursor={record ? cursor : undefined} onPick={seek} limits={lines.map((l) => ({ value: l.value, label: `Warning ${l.value}` }))} />}
          </div>
        );
      }),
    },
  };

  return (
    <Workspace fill title="River Intelligence Command Center"
      data={label}
      toolbar={<Button aria-pressed={arranging} onClick={() => setArranging(!arranging)}><SlidersHorizontal size={15} aria-hidden />{arranging ? 'Finish arranging' : 'Arrange panels'}</Button>}>
      {arranging && <div className="animate-reveal flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-chrome px-4 py-2.5"><ToggleGroup label="Panels to show" options={PANELS} selected={panels} onToggle={togglePanel} /><p className="type-caption text-ink-2">Drag a panel by its title, or use its arrows. Save the result from the Layouts menu.</p><Button className="h-8" onClick={() => update({ panels: DEFAULT_ARRANGEMENT.panels, widths: DEFAULT_ARRANGEMENT.widths })}>Restore original</Button></div>}
      <div className="flex-1 bg-surface lg:overflow-y-auto">
        <div className="grid grid-cols-1 gap-px bg-line xl:grid-cols-12">
          {docked.map((id, i) => {
            const c = content[id]!;
            // Scrolling lists take the height of the pane beside them instead of setting it.
            const follows = (id === 'events' || id === 'incidents') && widths[id] < 12;
            return (
              <section key={id} aria-label={COMMAND_PANELS[id]} draggable={arranging} onDragStart={(e) => { setDragged(id); e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => setDragged(null)} onDragOver={(e) => { if (dragged) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (dragged) move(dragged, id); }}
                className={cn('flex min-w-0 flex-col bg-surface', SPAN[widths[id]], follows && 'max-h-[460px] xl:max-h-none xl:min-h-[240px] xl:[contain:size]', dragged === id && 'opacity-50', dragged && dragged !== id && 'outline-1 -outline-offset-1 outline-dashed outline-line-strong')}>
                <div className={cn('flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line px-4 py-1', arranging && 'cursor-grab bg-interactive/50')}>
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">{arranging && <GripVertical size={14} aria-hidden className="self-center text-ink-2" />}<h2 className="type-panel text-ink">{c.title}</h2>{c.note && <p className="type-caption text-ink-2">{c.note}</p>}</div>
                  {arranging ? (
                    <div className="flex items-center gap-1">
                      <IconButton label={`Move ${COMMAND_PANELS[id]} earlier`} disabled={i === 0} onClick={() => nudge(id, -1)}><ChevronLeft size={16} /></IconButton>
                      <IconButton label={`Move ${COMMAND_PANELS[id]} later`} disabled={i === docked.length - 1} onClick={() => nudge(id, 1)}><ChevronRight size={16} /></IconButton>
                      <select aria-label={`Width of ${COMMAND_PANELS[id]}`} value={widths[id]} onChange={(e) => update({ widths: { ...widths, [id]: Number(e.target.value) } })} className="type-caption h-8 rounded-control border border-line-strong/60 bg-canvas px-1.5 text-ink">{PANEL_WIDTHS.map((w) => <option key={w} value={w}>{{ 3: 'Quarter', 4: 'Third', 6: 'Half', 8: 'Two thirds', 9: 'Three quarters', 12: 'Full width' }[w]}</option>)}</select>
                      <IconButton label={`Hide ${COMMAND_PANELS[id]}`} onClick={() => togglePanel(id)}><X size={16} /></IconButton>
                    </div>
                  ) : c.actions}
                </div>
                <div className={cn('min-h-0 min-w-0 flex-1', c.bodyClass)}>{c.body}</div>
              </section>
            );
          })}
          {docked.length === 0 && <p className="type-body bg-surface p-6 text-ink-2 xl:col-span-12">Every panel is hidden. Use Arrange panels to bring them back.</p>}
        </div>
      </div>
      {(panels.includes('gauge') || panels.includes('readings')) && <StationInspector station={station} gauge={panels.includes('gauge')} readings={panels.includes('readings')} />}
    </Workspace>
  );
}

const IconButton = ({ label, ...rest }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" aria-label={label} title={label} className="grid size-8 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink disabled:opacity-35" {...rest} />;
