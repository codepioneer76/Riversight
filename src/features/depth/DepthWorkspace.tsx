'use client';
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import Loading from '@/components/brand/Loading';
import LinesChart, { LineKey, type Row } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import RangeField from '@/components/ui/RangeField';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { useDatasets } from '@/data/datasetStore';
import { useReachView } from '@/data/reachStore';
import DepthKey from '@/features/reach/DepthKey';
import PlanMap from '@/features/reach/PlanMap';
import { ReachSelect, WaterLevel, reachData } from '@/features/reach/ReachControls';
import SectionChart from '@/features/section/SectionChart';
import { useHydrated } from '@/hooks/useHydrated';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { analyseNavigation } from '@/lib/reach/navigation';
import { levelAt, nearestStation, surveyReach } from '@/lib/reach/reach';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';

const DATA = { kind: 'simulated', text: 'Synthetic reach. Do not use for navigation.' } as const;

export default function DepthWorkspace() {
  return useHydrated() ? <Depth /> : <Workspace title="Navigable depth" data={DATA}><Loading label="Loading reach" /></Workspace>;
}

function Depth() {
  const { reach, stage, fall, here: levelHere, setHere, station, channelWidth, draught, clearance, setView } = useReachView();
  const required = draught + clearance;
  const nav = useMemo(() => analyseNavigation(reach.stations, channelWidth, required, stage, fall), [reach, channelWidth, required, stage, fall]);
  const others = useDatasets('reach-survey').filter((d) => d.id !== reach.id && !reach.synthetic), [otherId, setOtherId] = useState('');
  const other = others.find((d) => d.id === otherId), otherNav = other ? analyseNavigation(surveyReach(other).stations, channelWidth, required, stage, fall) : null;
  const byStage = useMemo(() => Array.from({ length: 15 }, (_, i) => { const x = reach.stage[0] + (i * (reach.stage[1] - reach.stage[0])) / 14, r = analyseNavigation(reach.stations, channelWidth, required, x, fall); return { x, share: r && r.available * 100 }; }), [reach, channelWidth, required, fall]);
  const data = reachData(reach, 'Do not use for navigation.');
  if (!nav) return <Workspace title="Navigable depth" data={data} toolbar={<ReachSelect />}><p role="alert" className="type-body mb-4 text-ink">A {channelWidth} m channel is wider than at least one section of this survey.</p><RangeField className="max-w-sm" label="Channel width needed" unit="m" min={10} max={200} step={5} value={channelWidth} onChange={(v) => setView({ channelWidth: v })} /></Workspace>;
  const needed = stage + required - nav.controlling.depth;
  const here = nav.profile[station];
  const ok = nav.controlling.depth >= required;
  // Each section stands for the ground halfway to its neighbours.
  const half = ({ from, to }: { from: number; to: number }) => { const s = reach.stations, a = nearestStation(s, from), b = nearestStation(s, to); return { from: a > 0 ? (s[a - 1].chainage + from) / 2 : from, to: b < s.length - 1 ? (s[b + 1].chainage + to) / 2 : to }; };
  const depths = new Map<number, Row>(nav.profile.map((p) => [p.chainage, { x: p.chainage, depth: p.depth, other: null }]));
  for (const p of otherNav?.profile ?? []) { const r = depths.get(p.chainage); if (r) r.other = p.depth; else depths.set(p.chainage, { x: p.chainage, depth: null, other: p.depth }); }
  const lines = [{ key: 'depth', name: other ? reach.name : 'Available depth', color: SERIES[0] }, ...(otherNav ? [{ key: 'other', name: other!.name, color: SERIES[1], dashed: true }] : [])];
  const pick = (chainage: number) => setView({ station: nearestStation(reach.stations, chainage) });

  return (
    <Workspace title="Navigable depth" data={data}
      toolbar={<><ReachSelect /><Status tone={ok ? 'ok' : 'crit'}>{ok ? 'Requirement met along the whole reach' : `Below requirement in ${nav.shortfalls.length} place${nav.shortfalls.length === 1 ? '' : 's'}`}</Status>
        <Button onClick={() => downloadText('Navigable depth.csv', toCsv(['chainage_m', 'available_depth_m', 'channel_from_m', 'channel_to_m', 'required_depth_m', 'water_level_m', 'reach', 'data'], nav.profile.map((p) => [p.chainage, p.depth, p.from, p.to, required, levelAt(reach.stations, p, stage, fall), reach.name, reach.synthetic ? 'synthetic' : 'imported by the user'])), 'text/csv')}><Download size={15} aria-hidden />Export</Button></>}>
      <PaneGrid className="-m-4 lg:-m-5">
        <PaneGrid className="xl:grid-cols-[300px_minmax(0,1fr)]">
          <Pane title="Vessel and channel" note="Your values">
            <div className="space-y-3.5">
              <RangeField label="Channel width needed" unit="m" min={10} max={200} step={5} value={channelWidth} onChange={(v) => setView({ channelWidth: v })} />
              <RangeField label="Vessel draught" unit="m" min={0.5} max={6} step={0.1} value={draught} onChange={(v) => setView({ draught: v })} />
              <RangeField label="Clearance under keel" unit="m" min={0} max={3} step={0.1} value={clearance} onChange={(v) => setView({ clearance: v })} />
              <WaterLevel />
            </div>
          </Pane>
          <Pane title="Channel in plan" note="Red marks where the depth is too small">
            <PlanMap reach={reach} stage={stage} fall={fall} station={station} onStation={(i) => setView({ station: i })} navigation={nav} required={required} />
            <div className="mt-2"><DepthKey /></div>
          </Pane>
        </PaneGrid>
        <Pane title="Least available depth along the reach" note="Best position for the channel at each section. Click to move the section." actions={others.length > 0 && <select aria-label="Compare with another survey" value={otherId} onChange={(e) => setOtherId(e.target.value)} className="type-td h-8 max-w-60 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="">Compare with another survey</option>{others.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}>
          <LineKey series={lines} />
          {other && <p className="type-caption text-ink-2">{otherNav ? `Least depth ${nav.controlling.depth.toFixed(2)} m here and ${otherNav.controlling.depth.toFixed(2)} m in ${other.name}, at the same water level.` : `The channel is wider than a section of ${other.name}.`} The comparison is meaningful only when both use the same height reference.</p>}
          <LinesChart rows={[...depths.values()].sort((a, b) => a.x - b.x)} series={lines} unit="m" xLabel="Distance downstream, m" yLabel="Depth, m" xDomain={[reach.stations[0].chainage, reach.stations[reach.stations.length - 1].chainage]} yDomain={[Math.min(0, Math.floor(nav.controlling.depth)), 'auto']} xFormat={(x) => `${x} m`}
            hLines={[{ y: required, label: `Required ${required.toFixed(1)} m` }]} vLines={[{ x: here.chainage, label: 'Section' }]} bands={nav.shortfalls.map((s) => half(s))} onPick={pick} height={250} />
        </Pane>
        <PaneGrid className="xl:grid-cols-2">
          <Pane title={`Section at ${here.chainage} m`} note={`${here.depth.toFixed(2)} m available`} actions={<Button className="h-8" onClick={() => setView({ station: nav.controlling.index })}>Go to shallowest</Button>}>
            <SectionChart name="Channel section" points={reach.stations[station].section} waterLevel={levelHere} onWaterLevel={setHere} channel={here} height={260} />
          </Pane>
          <Pane title="Share of the reach with enough depth" note="At each water level">
            <LinesChart rows={byStage} series={[{ key: 'share', name: 'Sections with enough depth', color: SERIES[0] }]} unit="%" decimals={0} yDomain={[0, 100]} xLabel="Stage, m" yLabel="Sections, %" xFormat={(x) => `${x.toFixed(1)}`} vLines={[{ x: stage, label: `${stage.toFixed(1)} m` }]} onPick={(x) => setView({ stage: Math.round(x * 10) / 10 })} height={260} />
          </Pane>
        </PaneGrid>
        <Pane title="Places below the requirement" pad={false}>
          {nav.shortfalls.length === 0 ? <p className="type-body p-4 text-ink-2">None at this water level.</p> : (
            <Table inset caption="Places below the requirement" columns={[{ label: 'From (m)' }, { label: 'To (m)', numeric: true }, { label: 'Least depth (m)', numeric: true }, { label: 'Short by (m)', numeric: true }, { label: 'Show', hidden: true }]}>
              {nav.shortfalls.map((s) => <tr key={s.from}><RowHead className="py-1.5">{s.from}</RowHead><Cell numeric className="py-1.5">{s.to}</Cell><Cell numeric className="py-1.5">{s.least.toFixed(2)}</Cell><Cell numeric className="py-1.5">{(required - s.least).toFixed(2)}</Cell><Cell className="py-1 text-right"><Button className="h-8" onClick={() => pick(nav.profile.filter((p) => p.chainage >= s.from && p.chainage <= s.to).reduce((a, b) => (b.depth < a.depth ? b : a)).chainage)}>Show shallowest</Button></Cell></tr>)}
            </Table>
          )}
        </Pane>
      </PaneGrid>
      <Inspector title="Result" subtitle={`At stage ${stage.toFixed(1)} m${fall > 0 ? `, falling ${fall} m/km` : ''}`}>
        <InspectorSection><PropertyList items={[['Required depth', required.toFixed(2), 'm'], ['Least available depth', nav.controlling.depth.toFixed(2), 'm'], ['Controlled at', nav.controlling.chainage, 'm'], ['Sections with enough depth', (nav.available * 100).toFixed(0), '%'], ['Stage needed everywhere', needed.toFixed(2), 'm']]} /><p className="type-caption mt-2 text-ink-2">Stage is a height in the survey’s own reference: {reach.datum || 'not stated'}.</p></InspectorSection>
        <InspectorSection title="How it is found"><p className="type-caption text-ink-2">At each section, the channel is moved across to where its shallowest point is deepest. The worst section controls the reach. {fall > 0 ? `The water surface falls evenly by ${fall} m in each kilometre from the level at the first section.` : 'The water surface is taken as level. A real river falls downstream; set the fall if you know it.'} Bends, vessel squat, waves and currents are not considered, and nothing checks that the channel can turn from one section to the next.</p></InspectorSection>
      </Inspector>
    </Workspace>
  );
}
