'use client';
import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import TimeSeriesChart from '@/components/charts/TimeSeriesChart';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { DEMO_THRESHOLDS, type ThresholdMetric } from '@/config/demoThresholds';
import { findStation, mockStations } from '@/data/mockStations';
import MapKey from '@/features/map/MapKey';
import { MapView } from '@/features/map/MapFrame';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useTelemetry } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS } from '@/lib/constants';
import { allStationStates } from '@/lib/stationState';
import Workspace from '@/workspace/Workspace';
import { COMMAND_PANELS, useWorkspace, type CommandPanel } from '@/workspace/workspaceStore';
import EventList from './EventList';
import NetworkMatrix from './NetworkMatrix';
import StationInspector from './StationInspector';

const PANELS = (Object.keys(COMMAND_PANELS) as CommandPanel[]).map((value) => ({ value, label: COMMAND_PANELS[value] }));

export default function CommandCenter() {
  const { stationId, panels, update } = useWorkspace();
  const { all, confirmed, events, history } = useTelemetry(stationId);
  const [metric, setMetric] = useState<ThresholdMetric>('waterLevel');
  const [arranging, setArranging] = useState(false);
  const station = findStation(stationId) ?? mockStations[0];
  const states = allStationStates(confirmed, all);
  const count = (s: string) => Object.values(states).filter((x) => x === s).length;
  const shows = (p: CommandPanel) => panels.includes(p);
  const open = events.filter((e) => !e.acknowledged);
  const pick = (id: string, m?: ThresholdMetric) => { update({ stationId: id }); if (m) setMetric(m); };
  const strips = SENSOR_METRICS.filter((m) => station.sensors.includes(m.key)).sort((a, b) => Number(b.key === metric) - Number(a.key === metric)).slice(0, 4);
  const top = Number(shows('map')) + Number(shows('events'));

  return (
    <Workspace
      title="River Intelligence Command Center"
      data={{ kind: 'simulated', text: `Ganga at Varanasi, demonstration network. ${count('normal')} stations normal, ${count('warning')} warning, ${count('critical')} critical, ${count('unknown')} not reporting.` }}
      toolbar={<Button aria-expanded={arranging} onClick={() => setArranging(!arranging)}><SlidersHorizontal size={15} aria-hidden />Arrange panels</Button>}
      fill
    >
      {arranging && <div className="border-b border-line bg-chrome px-4 py-2.5"><ToggleGroup label="Panels to show" options={PANELS} selected={panels} onToggle={(p) => update({ panels: shows(p) ? panels.filter((x) => x !== p) : PANELS.map((x) => x.value).filter((x) => x === p || shows(x)) })} /></div>}
      <div className="flex-1 lg:overflow-y-auto">
        <PaneGrid>
          {top > 0 && (
            <PaneGrid className={cn(top === 2 && 'xl:grid-cols-[minmax(0,1fr)_292px]')}>
              {shows('map') && (
                <section aria-label="River map" className="flex min-w-0 flex-col bg-surface">
                  <div className="relative isolate h-[380px] xl:h-[max(400px,calc(100dvh-480px))]"><MapView states={states} selection={{ type: 'station', id: stationId }} onSelect={(s) => { if (s.type === 'station') pick(s.id); }} /></div>
                  <MapKey />
                </section>
              )}
              {shows('events') && (
                <Pane title="Limit events" note={open.length > 0 ? `${open.length} open` : undefined} pad={false} className={cn('max-h-[560px]', top === 2 && 'xl:max-h-none xl:[contain:size]')} bodyClassName="overflow-y-auto"
                  actions={open.length > 1 && <Button className="h-8" onClick={() => telemetryStore.acknowledge(open.map((e) => e.id))}>Acknowledge all</Button>}>
                  <EventList events={events.slice(0, 40)} onSelect={(e) => pick(e.stationId, e.metric)} empty="No limit has been crossed since you opened the app. Choose High flow, Low water or Sediment pulse in the top bar to see how the network responds." />
                </Pane>
              )}
            </PaneGrid>
          )}
          {shows('network') && <Pane title="Network" note="Latest reading and demonstration warning limit. Choose a cell to focus it." pad={false}><NetworkMatrix all={all} confirmed={confirmed} stationId={stationId} metric={metric} onPick={pick} /></Pane>}
          {shows('strips') && (
            <Pane title={`${station.name}, last 3 minutes`} note="Strips share one time cursor" pad={false} bodyClassName="grid grid-cols-1 gap-px bg-line xl:grid-cols-2">
              {station.status !== 'active' ? <p className="type-body bg-surface p-4 text-ink-2 xl:col-span-2">{station.name} is not reporting. Choose another station.</p> : strips.map((m) => {
                const t = DEMO_THRESHOLDS[m.key];
                const last = history[history.length - 1];
                return (
                  <div key={m.key} className="min-h-[186px] bg-surface px-4 py-2.5">
                    <h3 className={cn('type-metric flex items-baseline justify-between', m.key === metric ? 'text-ink' : 'text-ink-2')}>{m.label}{last && <span className="type-td font-semibold text-ink">{last[m.key].toFixed(m.decimals)} <span className="type-unit font-normal text-ink-2">{m.unit}</span></span>}</h3>
                    <TimeSeriesChart data={history.map((r) => ({ timestamp: r.timestamp, value: r[m.key] }))} syncId="command" height={146} unit={m.unit} name={m.label} decimals={m.decimals}
                      limits={last && Math.abs(last[m.key] - t.warning) < t.warning * 0.5 ? [{ value: t.warning, label: `Warning ${t.warning}` }] : []} />
                  </div>
                );
              })}
            </Pane>
          )}
          {panels.length === 0 && <p className="type-body bg-surface p-6 text-ink-2">Every panel is hidden. Use Arrange panels to bring them back.</p>}
        </PaneGrid>
      </div>
      {(shows('gauge') || shows('readings')) && <StationInspector station={station} gauge={shows('gauge')} readings={shows('readings')} />}
    </Workspace>
  );
}
