'use client';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCheck, CircleCheck, Download } from 'lucide-react';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import Status from '@/components/ui/Status';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { ruleStore, useRules } from '@/data/ruleStore';
import { addToIncident, openIncident, useIncidents } from '@/data/incidentStore';
import { findStation } from '@/data/stationStore';
import EventList from '@/features/command/EventList';
import { describeEvent, isOpen } from '@/lib/events/shelf';
import StationInspector from '@/features/command/StationInspector';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useDataLabel, useTelemetryState } from '@/hooks/useTelemetry';
import { SENSOR_METRICS } from '@/lib/constants';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { exportTime, formatTimestamp } from '@/lib/formatters';
import { describeLimit, isDemoRule } from '@/lib/rules/rules';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';
import AlertCenter from './AlertCenter';
import HandlingLog from './HandlingLog';
import IncidentBoard from './IncidentBoard';
import RuleManager from './RuleManager';
import ServerWatch from './ServerWatch';
import ShelvePanel from './ShelvePanel';

type Filter = 'open' | 'unresolved' | 'shelved' | 'critical' | 'warning' | 'normal';
const FILTERS: Array<{ value: Filter; label: string }> = [{ value: 'open', label: 'Not acknowledged' }, { value: 'unresolved', label: 'Not resolved' }, { value: 'critical', label: 'Critical' }, { value: 'warning', label: 'Warning' }, { value: 'normal', label: 'Back to normal' }, { value: 'shelved', label: 'Shelved' }];

export default function EventCenter() {
  const { events, stations, mode, rules, metric } = useTelemetryState();
  const { quietHours } = useRules();
  const label = useDataLabel('Events come from simulated readings meeting alert rules. They warn of nothing real.');
  const incidents = useIncidents();
  const router = useRouter();
  const asked = useSearchParams().get('incident');
  const { stationId, update } = useWorkspace();
  const [filter, setFilter] = useState<Filter[]>([]);
  const [where, setWhere] = useState('');
  const [tab, setTab] = useState<'live' | 'incidents' | 'rules' | 'log' | 'server' | 'samples'>(asked ? 'incidents' : 'live');
  const [message, setMessage] = useState('');
  const states = filter.filter((f) => f !== 'open' && f !== 'unresolved' && f !== 'shelved');
  const shelved = events.filter((e) => e.shelved).length;
  // Shelved events are out of the way until they are asked for.
  const shown = events.filter((e) => (e.shelved === true) === filter.includes('shelved') && (!filter.includes('open') || !e.acknowledged) && (!filter.includes('unresolved') || (!e.resolved && e.state !== 'normal')) && (!states.length || states.includes(e.state)) && (!where || e.stationId === where));
  const open = shown.filter(isOpen), unresolved = shown.filter((e) => !e.resolved && e.state !== 'normal');
  const entries = () => shown.map((e) => ({ id: e.id, stationId: e.stationId, text: describeEvent(e), time: formatTimestamp(e.timestamp) }));
  const holds = new Set(incidents.filter((i) => i.status !== 'resolved').flatMap((i) => i.events.map((e) => e.id))), already = shown.filter((e) => holds.has(e.id)).length;
  const station = stations.find((s) => s.id === stationId) ?? stations[0];
  const create = () => {
    const worst = shown.some((e) => e.state === 'critical') ? 'critical' : 'warning';
    const lead = shown.find((e) => e.state === worst) ?? shown[0];
    const id = openIncident(`${findStation(lead.stationId)?.name.replace(' Station', '')}: ${describeEvent(lead).split(':')[0].toLowerCase()}`, worst, entries());
    if (id) { router.replace(`/alerts?incident=${id}`, { scroll: false }); setTab('incidents'); } else setMessage('There is no room for another incident. Delete one first.');
  };
  const addTo = (id: string) => { const n = addToIncident(id, entries()); setMessage(n === 0 ? 'Every event shown was already in that incident.' : `${n} event${n === 1 ? '' : 's'} added. ${shown.length - n ? `${shown.length - n} already there or over the limit.` : ''}`); };
  const exportCsv = () => downloadText('RIVERSIGHT events.csv', toCsv(['time', 'station', 'measure', 'from', 'to', 'value', 'limit', 'unit', 'rule', 'repeats', 'acknowledged', 'resolved', 'shelved', 'data'], shown.map((e) => [exportTime(e.timestamp), findStation(e.stationId)!.name, e.metric, e.previous, e.state, e.value, e.limit, SENSOR_METRICS.find((m) => m.key === e.metric)!.unit, rules.rules.find((r) => r.id === e.ruleId)?.name ?? '', e.repeats ?? 0, e.acknowledged ? 'yes' : 'no', e.resolved ? 'yes' : 'no', e.shelved ? 'yes' : 'no', mode === 'data' ? 'imported by the user' : 'simulated'])), 'text/csv');

  return (
    <Workspace fill title="Alerts and incidents" data={label}
      toolbar={<ToggleGroup label="List" options={[{ value: 'live', label: `Limit events ${events.length}` }, { value: 'incidents', label: `Incidents ${incidents.length}` }, { value: 'rules', label: `Rules ${rules.rules.length}` }, { value: 'log', label: 'Handling log' }, { value: 'server', label: 'On the server' }, { value: 'samples', label: 'Sample alerts' }]} selected={[tab]} onToggle={setTab} />}>
      {tab === 'samples' ? <AlertCenter /> : tab === 'log' ? <HandlingLog /> : tab === 'server' ? <ServerWatch /> : tab === 'rules' ? <RuleManager /> : tab === 'incidents' ? <IncidentBoard selected={asked} onSelect={(id) => router.replace(id ? `/alerts?incident=${id}` : '/alerts', { scroll: false })} /> : (
        <PaneGrid className="flex-1 overflow-y-auto xl:grid-cols-[minmax(0,1fr)_380px]">
          <Pane title="Event log" note={`${shown.length} shown, ${open.length} open`} pad={false}
            actions={<><Button variant="primary" className="h-8" disabled={!shown.length} onClick={create}>Open incident from shown</Button>{incidents.some((i) => i.status !== 'resolved') && <select aria-label="Add shown to an incident" value="" disabled={!shown.length} onChange={(e) => addTo(e.target.value)} className="type-td h-8 w-40 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="" disabled>Add to incident</option>{incidents.filter((i) => i.status !== 'resolved').map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}</select>}<Button className="h-8" disabled={!open.length} onClick={() => telemetryStore.acknowledge(open.map((e) => e.id))}><CheckCheck size={14} aria-hidden />Acknowledge shown</Button><Button className="h-8" disabled={!unresolved.length} onClick={() => telemetryStore.resolve(unresolved.map((e) => e.id))}><CircleCheck size={14} aria-hidden />Resolve shown</Button><Button className="h-8" disabled={!shown.length} onClick={exportCsv}><Download size={14} aria-hidden />Export</Button></>}>
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
              <ToggleGroup label="Filter events" options={FILTERS} selected={filter} onToggle={(f) => setFilter((l) => (l.includes(f) ? l.filter((x) => x !== f) : [...l, f]))} />
              <select aria-label="Station" value={where} onChange={(e) => setWhere(e.target.value)} className="type-td h-9 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="">Every station</option>{stations.filter((s) => s.status === 'active').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
              {shelved > 0 && !filter.includes('shelved') && <span className="type-caption text-ink-2">{shelved} shelved and not shown</span>}
              {already > 0 && <span className="type-caption text-ink-2">{already} already in an open incident</span>}
              {message && <span role="status" className="type-caption text-ink">{message}</span>}
            </div>
            <EventList events={shown} onSelect={(e) => { update({ stationId: e.stationId }); telemetryStore.setMetric(e.metric); }} empty={events.length ? 'No event matches these filters.' : rules.rules.length === 0 ? <>No rule is in force for {mode === 'data' ? 'your data' : 'this data'}, so nothing can be flagged. <button type="button" className="text-accent underline underline-offset-2" onClick={() => setTab('rules')}>Write a rule</button></> : mode === 'data' ? 'No rule has been met up to this point in your data.' : mode === 'record' ? 'No limit has been crossed up to this point in the record. Move the clock past day 36.' : 'No limit has been crossed since you opened the app. Choose another condition in the top bar, or switch to the 90-day record.'} />
          </Pane>
          <div className="min-w-0 divide-y divide-line bg-surface">
          <ShelvePanel key={`${station.id}:${metric}`} stationId={station.id} metric={metric} />
          <Pane title="Rules in force" note={mode === 'data' ? 'For your data: only your own rules' : 'Demonstration rules have no authoritative source'} pad={false} actions={<Button className="h-8" onClick={() => setTab('rules')}>Manage</Button>}>
            {rules.rules.length === 0 ? <p className="type-body p-4 text-ink-2">None.</p> : <Table inset caption="Rules in force" columns={[{ label: 'Rule' }, { label: 'Met when' }]}>
              {rules.rules.map((r) => { const m = SENSOR_METRICS.find((x) => x.key === r.metric)!; return <tr key={r.id}><RowHead className="py-2"><Status tone={r.severity === 'critical' ? 'crit' : 'warn'}>{r.name}</Status>{!isDemoRule(r) && <span className="type-caption block font-normal text-ink-2">Yours. {r.basis}</span>}</RowHead><Cell className="py-2">{describeLimit(r)} {m.unit}</Cell></tr>; })}
            </Table>}
            <p className="type-caption border-t border-line p-4 text-ink-2">A state must hold for the number of readings that its rule asks for before it is logged. {quietHours > 0 ? <>Repeats within {quietHours} hours are folded into the first. <button type="button" className="text-accent underline underline-offset-2" onClick={() => ruleStore.set((s) => ({ ...s, quietHours: 0 }))}>Show all</button></> : 'Repeats can be folded in Rules.'} Live events last until you close the page. Those of the record and of your data come back, with what you acknowledged and resolved.</p>
          </Pane>
          </div>
        </PaneGrid>
      )}
      <StationInspector station={station} />
    </Workspace>
  );
}
