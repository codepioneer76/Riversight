'use client';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCheck, Download } from 'lucide-react';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { openIncident, useIncidents } from '@/data/incidentStore';
import { findStation } from '@/data/mockStations';
import EventList, { describeEvent } from '@/features/command/EventList';
import StationInspector from '@/features/command/StationInspector';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useTelemetryState } from '@/hooks/useTelemetry';
import { SENSOR_METRICS } from '@/lib/constants';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { exportTime, formatTimestamp } from '@/lib/formatters';
import { HOLD_READINGS } from '@/lib/events/detect';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';
import AlertCenter from './AlertCenter';
import IncidentBoard from './IncidentBoard';

type Filter = 'open' | 'critical' | 'warning' | 'normal';
const FILTERS: Array<{ value: Filter; label: string }> = [{ value: 'open', label: 'Open only' }, { value: 'critical', label: 'Critical' }, { value: 'warning', label: 'Warning' }, { value: 'normal', label: 'Back to normal' }];

export default function EventCenter() {
  const { events, stations, mode } = useTelemetryState();
  const incidents = useIncidents();
  const router = useRouter();
  const asked = useSearchParams().get('incident');
  const { stationId, update } = useWorkspace();
  const [filter, setFilter] = useState<Filter[]>([]);
  const [where, setWhere] = useState('');
  const [tab, setTab] = useState<'live' | 'incidents' | 'samples'>(asked ? 'incidents' : 'live');
  const states = filter.filter((f) => f !== 'open');
  const shown = events.filter((e) => (!filter.includes('open') || !e.acknowledged) && (!states.length || states.includes(e.state)) && (!where || e.stationId === where));
  const open = shown.filter((e) => !e.acknowledged);
  const station = stations.find((s) => s.id === stationId) ?? stations[0];
  const create = () => {
    const worst = shown.some((e) => e.state === 'critical') ? 'critical' : 'warning';
    const lead = shown.find((e) => e.state === worst) ?? shown[0];
    const id = openIncident(`${findStation(lead.stationId)?.name.replace(' Station', '')}: ${describeEvent(lead).split(':')[0].toLowerCase()}`, worst, shown.map((e) => ({ id: e.id, stationId: e.stationId, text: describeEvent(e), time: formatTimestamp(e.timestamp) })));
    if (id) { router.replace(`/alerts?incident=${id}`, { scroll: false }); setTab('incidents'); }
  };
  const exportCsv = () => downloadText('RIVERSIGHT events.csv', toCsv(['time', 'station', 'measure', 'from', 'to', 'value', 'limit', 'unit', 'acknowledged', 'data'], shown.map((e) => [exportTime(e.timestamp), findStation(e.stationId)!.name, e.metric, e.previous, e.state, e.value, e.limit, SENSOR_METRICS.find((m) => m.key === e.metric)!.unit, e.acknowledged ? 'yes' : 'no', 'simulated'])), 'text/csv');

  return (
    <Workspace fill title="Alerts and incidents" data={{ kind: 'simulated', text: 'Events come from simulated readings crossing demonstration limits. They warn of nothing real.' }}
      toolbar={<ToggleGroup label="List" options={[{ value: 'live', label: `Limit events ${events.length}` }, { value: 'incidents', label: `Incidents ${incidents.length}` }, { value: 'samples', label: 'Sample alerts' }]} selected={[tab]} onToggle={setTab} />}>
      {tab === 'samples' ? <div className="flex-1 overflow-y-auto p-4"><AlertCenter /></div> : tab === 'incidents' ? <IncidentBoard selected={asked} onSelect={(id) => router.replace(id ? `/alerts?incident=${id}` : '/alerts', { scroll: false })} /> : (
        <PaneGrid className="flex-1 overflow-y-auto xl:grid-cols-[minmax(0,1fr)_380px]">
          <Pane title="Event log" note={`${shown.length} shown, ${open.length} open`} pad={false}
            actions={<><Button variant="primary" className="h-8" disabled={!shown.length} onClick={create}>Open incident from shown</Button><Button className="h-8" disabled={!open.length} onClick={() => telemetryStore.acknowledge(open.map((e) => e.id))}><CheckCheck size={14} aria-hidden />Acknowledge shown</Button><Button className="h-8" disabled={!shown.length} onClick={exportCsv}><Download size={14} aria-hidden />Export</Button></>}>
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
              <ToggleGroup label="Filter events" options={FILTERS} selected={filter} onToggle={(f) => setFilter((l) => (l.includes(f) ? l.filter((x) => x !== f) : [...l, f]))} />
              <select aria-label="Station" value={where} onChange={(e) => setWhere(e.target.value)} className="type-td h-9 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="">Every station</option>{stations.filter((s) => s.status === 'active').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            </div>
            <EventList events={shown} onSelect={(e) => update({ stationId: e.stationId })} empty={events.length ? 'No event matches these filters.' : mode === 'record' ? 'No limit has been crossed up to this point in the record. Move the clock past day 36.' : 'No limit has been crossed since you opened the app. Choose another condition in the top bar, or switch to the 90-day record.'} />
          </Pane>
          <Pane title="Rules" note="Demonstration limits, no authoritative source" pad={false}>
            <Table inset caption="Event rules" columns={[{ label: 'Measure' }, { label: 'Warning', numeric: true }, { label: 'Critical', numeric: true }]}>
              {SENSOR_METRICS.map((m) => { const t = DEMO_THRESHOLDS[m.key], side = t.direction === 'low-is-worse' ? '<' : '≥'; return <tr key={m.key}><RowHead className="py-2">{m.shortLabel}<span className="type-unit ml-1.5 font-normal text-ink-2">{m.unit}</span></RowHead><Cell numeric className="py-2">{side} {t.warning}</Cell><Cell numeric className="py-2">{side} {t.critical}</Cell></tr>; })}
            </Table>
            <p className="type-caption border-t border-line p-4 text-ink-2">A state must hold for {HOLD_READINGS} readings in a row before it is logged, so one noisy value does not raise an event. Live events are kept until you close the page. Events in the record always come back.</p>
          </Pane>
        </PaneGrid>
      )}
      <StationInspector station={station} />
    </Workspace>
  );
}
