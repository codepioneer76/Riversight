'use client';
import { useMemo } from 'react';
import { Download } from 'lucide-react';
import Loading from '@/components/brand/Loading';
import LinesChart from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import RangeField from '@/components/ui/RangeField';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { STAGE_RANGE, useReachView } from '@/data/reachStore';
import DepthKey from '@/features/reach/DepthKey';
import PlanMap from '@/features/reach/PlanMap';
import SectionChart from '@/features/section/SectionChart';
import { useHydrated } from '@/hooks/useHydrated';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { analyseNavigation } from '@/lib/reach/navigation';
import { REACH, REACH_LENGTH, syntheticReach } from '@/lib/reach/syntheticReach';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';

const DATA = { kind: 'simulated', text: 'Synthetic reach. Do not use for navigation.' } as const;
const STAGES = Array.from({ length: 15 }, (_, i) => STAGE_RANGE[0] + (i * (STAGE_RANGE[1] - STAGE_RANGE[0])) / 14);

export default function DepthWorkspace() {
  return useHydrated() ? <Depth /> : <Workspace title="Navigable depth" data={DATA}><Loading label="Loading reach" /></Workspace>;
}

function Depth() {
  const { stage, station, channelWidth, draught, clearance, setView } = useReachView();
  const required = draught + clearance;
  const nav = useMemo(() => analyseNavigation(syntheticReach, channelWidth, required, stage)!, [channelWidth, required, stage]);
  const byStage = useMemo(() => STAGES.map((x) => { const r = analyseNavigation(syntheticReach, channelWidth, required, x)!; return { x, least: r.controlling.depth, share: r.available * 100 }; }), [channelWidth, required]);
  const needed = stage + required - nav.controlling.depth;
  const here = nav.profile[station];
  const ok = nav.controlling.depth >= required;
  const pick = (chainage: number) => setView({ station: Math.round(chainage / REACH.spacing) });

  return (
    <Workspace title="Navigable depth" data={DATA}
      toolbar={<><Status tone={ok ? 'ok' : 'crit'}>{ok ? 'Requirement met along the whole reach' : `Below requirement in ${nav.shortfalls.length} place${nav.shortfalls.length === 1 ? '' : 's'}`}</Status>
        <Button onClick={() => downloadText('Navigable depth.csv', toCsv(['chainage_m', 'available_depth_m', 'channel_from_m', 'channel_to_m', 'required_depth_m'], nav.profile.map((p) => [p.chainage, p.depth, p.from, p.to, required])), 'text/csv')}><Download size={15} aria-hidden />Export</Button></>}>
      <PaneGrid className="-m-4 lg:-m-5">
        <PaneGrid className="xl:grid-cols-[300px_minmax(0,1fr)]">
          <Pane title="Vessel and channel" note="Your values">
            <div className="space-y-3.5">
              <RangeField label="Channel width needed" unit="m" min={10} max={200} step={5} value={channelWidth} onChange={(v) => setView({ channelWidth: v })} />
              <RangeField label="Vessel draught" unit="m" min={0.5} max={6} step={0.1} value={draught} onChange={(v) => setView({ draught: v })} />
              <RangeField label="Clearance under keel" unit="m" min={0} max={3} step={0.1} value={clearance} onChange={(v) => setView({ clearance: v })} />
              <RangeField label="Water level (stage)" unit="m" min={STAGE_RANGE[0]} max={STAGE_RANGE[1]} step={0.1} value={stage} onChange={(v) => setView({ stage: v })} />
            </div>
          </Pane>
          <Pane title="Channel in plan" note="Red marks where the depth is too small">
            <PlanMap stage={stage} station={station} onStation={(i) => setView({ station: i })} navigation={nav} required={required} />
            <div className="mt-2"><DepthKey /></div>
          </Pane>
        </PaneGrid>
        <Pane title="Least available depth along the reach" note="Best position for the channel at each section. Click to move the section.">
          <LinesChart rows={nav.profile.map((p) => ({ x: p.chainage, depth: p.depth }))} series={[{ key: 'depth', name: 'Available depth', color: SERIES[0] }]} unit="m" xLabel="Distance downstream, m" yLabel="Depth, m" xDomain={[0, REACH_LENGTH]} yDomain={[Math.min(0, Math.floor(nav.controlling.depth)), 'auto']} xFormat={(x) => `${x} m`}
            hLines={[{ y: required, label: `Required ${required.toFixed(1)} m` }]} vLines={[{ x: here.chainage, label: 'Section' }]} bands={nav.shortfalls.map((s) => ({ from: Math.max(0, s.from - REACH.spacing / 2), to: Math.min(REACH_LENGTH, s.to + REACH.spacing / 2) }))} onPick={pick} height={250} />
        </Pane>
        <PaneGrid className="xl:grid-cols-2">
          <Pane title={`Section at ${here.chainage} m`} note={`${here.depth.toFixed(2)} m available`} actions={<Button className="h-8" onClick={() => setView({ station: nav.controlling.index })}>Go to shallowest</Button>}>
            <SectionChart name="Channel section" points={syntheticReach[station].section} waterLevel={stage} onWaterLevel={(v) => setView({ stage: Math.min(STAGE_RANGE[1], Math.max(STAGE_RANGE[0], v)) })} channel={here} height={260} />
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
      <Inspector title="Result" subtitle={`At stage ${stage.toFixed(1)} m`}>
        <InspectorSection><PropertyList items={[['Required depth', required.toFixed(2), 'm'], ['Least available depth', nav.controlling.depth.toFixed(2), 'm'], ['Controlled at', nav.controlling.chainage, 'm'], ['Sections with enough depth', (nav.available * 100).toFixed(0), '%'], ['Stage needed everywhere', needed.toFixed(2), 'm']]} /></InspectorSection>
        <InspectorSection title="How it is found"><p className="type-caption text-ink-2">At each section, the channel is moved across to where its shallowest point is deepest. The worst section controls the reach. The water surface is taken as level. Bends, vessel squat, waves and currents are not considered, and nothing checks that the channel can turn from one section to the next.</p></InspectorSection>
      </Inspector>
    </Workspace>
  );
}
