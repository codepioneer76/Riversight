'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import Link from 'next/link';
import Loading from '@/components/brand/Loading';
import Button from '@/components/ui/Button';
import RangeField from '@/components/ui/RangeField';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { useReachView } from '@/data/reachStore';
import { useSpurs } from '@/data/spurStore';
import SectionChart from '@/features/section/SectionChart';
import { useHydrated } from '@/hooks/useHydrated';
import { analyseNavigation } from '@/lib/reach/navigation';
import { sectionProperties } from '@/lib/section/geometry';
import { useTheme } from '@/theme/useTheme';
import { ICON_BUTTON } from '@/workspace/LayoutMenu';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import DepthKey from './DepthKey';
import { ReachSelect, SectionSlider, reachData } from './ReachControls';
import PlanMap from './PlanMap';
import type { CameraPreset, ReachScene } from './reachScene';

type Layer = 'water' | 'mesh' | 'channel' | 'spurs';
const LAYERS: Array<{ value: Layer; label: string }> = [{ value: 'water', label: 'Water' }, { value: 'channel', label: 'Navigation channel' }, { value: 'spurs', label: 'Sketched walls' }, { value: 'mesh', label: 'Survey mesh' }];
const CAMERAS: Array<[CameraPreset, string]> = [['overview', 'Overview'], ['plan', 'Plan'], ['upstream', 'From upstream'], ['section', 'At section']];

export default function ReachWorkspace() {
  return useHydrated() ? <Reach /> : <Workspace title="3D reach" data={{ kind: 'simulated', text: 'Synthetic terrain.' }}><Loading label="Loading reach" /></Workspace>;
}

function Reach() {
  const { reach, stage, station, channelWidth, draught, clearance, setView } = useReachView();
  const spurs = useSpurs(reach.id);
  const { resolved } = useTheme();
  const [layers, setLayers] = useState<Layer[]>(['water', 'channel', 'spurs']);
  const [chosen, setChosen] = useState<{ id: string; value: number } | null>(null);
  // Relief of a quarter of the width is easy to read. The synthetic reach is long and keeps its own value.
  const natural = reach.synthetic ? 25 : Math.round(Math.min(40, Math.max(1, (0.25 * reach.width) / Math.max(0.1, reach.bed[1] - reach.bed[0]))));
  const exaggeration = chosen?.id === reach.id ? chosen.value : natural;
  const [phase, setPhase] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ReachScene | null>(null);
  const required = draught + clearance;
  const navigation = useMemo(() => analyseNavigation(reach.stations, channelWidth, required, stage), [reach, channelWidth, required, stage]);
  const s = reach.stations[station];
  const p = sectionProperties(s.section, stage);

  useEffect(() => {
    let gone = false;
    // three.js is large, so it loads only when this workspace is opened.
    void import('./reachScene').then(({ createReachScene }) => {
      if (gone || !host.current) return;
      try { scene.current = createReachScene(host.current, reach, (i) => setView({ station: i })); setPhase('ready'); }
      catch { setPhase('unavailable'); }
    }, () => { if (!gone) setPhase('unavailable'); });
    return () => { gone = true; scene.current?.dispose(); scene.current = null; };
  }, [reach, setView]);

  useEffect(() => {
    if (phase !== 'ready') return;
    scene.current?.update({ stage, station, exaggeration, water: layers.includes('water'), mesh: layers.includes('mesh'), navigation: layers.includes('channel') ? navigation : null, required, spurs: layers.includes('spurs') ? spurs : [] });
  }, [phase, stage, station, exaggeration, layers, navigation, required, spurs, resolved]);

  return (
    <Workspace
      fill title="3D reach"
      data={reachData(reach, 'It represents no real place and no survey.')}
      toolbar={<><ReachSelect /><ToggleGroup label="Show" options={LAYERS} selected={layers} onToggle={(l) => setLayers((x) => (x.includes(l) ? x.filter((y) => y !== l) : [...x, l]))} /></>}
    >
      {phase === 'unavailable' ? (
        <div className="p-5"><p role="alert" className="type-body mb-3 text-ink">This browser cannot draw 3D graphics. The plan below shows the same depths.</p><PlanMap reach={reach} stage={stage} station={station} onStation={(i) => setView({ station: i })} /></div>
      ) : (
        <div className="relative min-h-[420px] flex-1 lg:min-h-0" role="region" aria-label="3D view of the reach">
          <div ref={host} className="absolute inset-0 overflow-hidden" />
          {phase === 'loading' && <Loading label="Building terrain" className="absolute inset-0" />}
          <div className="absolute left-3 right-16 top-3 flex flex-wrap gap-1.5">{CAMERAS.map(([id, label]) => <Button key={id} className="h-8 bg-raised" onClick={() => scene.current?.camera(id)}>{label}</Button>)}</div>
          <div className="absolute right-3 top-3 flex flex-col rounded-control border border-line-strong/60 bg-raised">
            {([['Zoom in', ZoomIn, 0, 0.8], ['Zoom out', ZoomOut, 0, 1.25], ['Turn left', RotateCcw, -20, 1], ['Turn right', RotateCw, 20, 1]] as const).map(([label, Icon, turn, zoom]) => <button key={label} type="button" aria-label={label} title={label} className={ICON_BUTTON} onClick={() => scene.current?.orbit(turn, zoom)}><Icon size={16} /></button>)}
          </div>
          <p className="type-caption absolute bottom-3 left-3 max-w-[min(34rem,calc(100%-1.5rem))] rounded-control border border-line bg-chrome px-2.5 py-1 text-ink-2">Drag to turn, scroll to zoom, right-drag to move. Click the bed to choose a section. Arrows point downstream. {reach.synthetic ? 'Ground beyond the banks is drawn, not surveyed.' : 'The centreline is drawn straight, because the survey gives no plan position. Ground between sections and beyond the banks is interpolated.'}</p>
        </div>
      )}
      <div className="border-t border-line bg-surface px-4 py-3">
        <div className="mb-2.5 grid grid-cols-1 gap-x-8 gap-y-2 md:grid-cols-3">
          <RangeField label="Water level (stage)" unit="m" min={reach.stage[0]} max={reach.stage[1]} step={0.1} value={stage} onChange={(v) => setView({ stage: v })} />
          <SectionSlider />
          <RangeField label="Heights enlarged" unit="×" min={1} max={40} step={1} value={exaggeration} onChange={(value) => setChosen({ id: reach.id, value })} />
        </div>
        <DepthKey />
      </div>
      <Inspector title={`Section at ${s.chainage} m`} subtitle={`${reach.name}, looking downstream`}>
        <InspectorSection><SectionChart name="Selected section" height={210} points={s.section} waterLevel={stage} onWaterLevel={(v) => setView({ stage: Math.min(reach.stage[1], Math.max(reach.stage[0], v)) })} channel={navigation?.profile[station]} /></InspectorSection>
        <InspectorSection title="Geometry at this stage"><PropertyList items={[['Flow area', p.area.toFixed(0), 'm²'], ['Water width', p.topWidth.toFixed(0), 'm'], ['Greatest depth', p.maxDepth.toFixed(2), 'm'], ['Hydraulic radius', p.hydraulicRadius.toFixed(2), 'm']]} /></InspectorSection>
        {navigation && <InspectorSection title={`Channel ${channelWidth} m wide`}><PropertyList items={[['Depth here', navigation.profile[station].depth.toFixed(2), 'm'], ['Least depth on reach', navigation.controlling.depth.toFixed(2), 'm'], ['Found at', navigation.controlling.chainage, 'm']]} /><Button className="mt-3" onClick={() => setView({ station: navigation.controlling.index })}>Go to the shallowest section</Button></InspectorSection>}
        <InspectorSection><ul className="type-meta space-y-1 text-accent [&_a]:underline [&_a]:underline-offset-2"><li><Link href="/bathymetry">Analyse this section</Link></li><li><Link href="/depth">Study navigable depth</Link></li><li><Link href="/river-training">Sketch a wall on this reach</Link></li></ul></InspectorSection>
      </Inspector>
    </Workspace>
  );
}
