'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import Link from 'next/link';
import Loading from '@/components/brand/Loading';
import Button from '@/components/ui/Button';
import RangeField from '@/components/ui/RangeField';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { useReachView } from '@/data/reachStore';
import { useSpurs } from '@/data/spurStore';
import SectionChart from '@/features/section/SectionChart';
import { useHydrated } from '@/hooks/useHydrated';
import { fileName } from '@/lib/download';
import { analyseNavigation } from '@/lib/reach/navigation';
import { sectionProperties } from '@/lib/section/geometry';
import { useTheme } from '@/theme/useTheme';
import { ICON_BUTTON } from '@/workspace/LayoutMenu';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import DepthKey from './DepthKey';
import { ReachSelect, SectionSlider, WaterLevel, reachData } from './ReachControls';
import PlanMap from './PlanMap';
import { levelAt, nearestStation } from '@/lib/reach/reach';
import { spurGeometry } from '@/lib/reach/spur';
import type { CameraPreset, GroundReading, ReachScene } from './reachScene';

type Layer = 'water' | 'mesh' | 'channel' | 'spurs';
const LAYERS: Array<{ value: Layer; label: string }> = [{ value: 'water', label: 'Water' }, { value: 'channel', label: 'Navigation channel' }, { value: 'spurs', label: 'Sketched walls' }, { value: 'mesh', label: 'Survey mesh' }];
const CAMERAS: Array<[CameraPreset, string]> = [['overview', 'Overview'], ['plan', 'Plan'], ['upstream', 'From upstream'], ['section', 'At section']];

export default function ReachWorkspace() {
  return useHydrated() ? <Reach /> : <Workspace title="3D reach" data={{ kind: 'simulated', text: 'Synthetic terrain.' }}><Loading label="Loading reach" /></Workspace>;
}

function Reach() {
  const { reach, stage, fall, here, setHere, station, channelWidth, draught, clearance, setView } = useReachView();
  const spurs = useSpurs(reach.id);
  const { resolved } = useTheme();
  const [layers, setLayers] = useState<Layer[]>(['water', 'channel', 'spurs']);
  const [chosen, setChosen] = useState<{ id: string; value: number } | null>(null);
  // Relief of a quarter of the width is easy to read. The synthetic reach is long and keeps its own value.
  const natural = reach.synthetic ? 25 : Math.round(Math.min(40, Math.max(1, (0.25 * reach.width) / Math.max(0.1, reach.bed[1] - reach.bed[0]))));
  const exaggeration = chosen?.id === reach.id ? chosen.value : natural;
  const [phase, setPhase] = useState<'loading' | 'ready' | 'unavailable' | 'lost'>('loading');
  // Raising the number builds the scene again, after the browser has taken the graphics memory away.
  const [attempt, setAttempt] = useState(0), [plan, setPlan] = useState(false);
  const [under, setUnder] = useState<GroundReading | null>(null), [wallId, setWallId] = useState<string | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ReachScene | null>(null);
  const required = draught + clearance;
  const navigation = useMemo(() => analyseNavigation(reach.stations, channelWidth, required, stage, fall), [reach, channelWidth, required, stage, fall]);
  const s = reach.stations[station];
  const p = sectionProperties(s.section, here);
  const wall = layers.includes('spurs') ? spurs.find((x) => x.id === wallId) : undefined, shape = wall && spurGeometry(wall, levelAt(reach.stations, reach.stations[nearestStation(reach.stations, wall.chainage)], stage, fall), reach.stations);
  const flat = plan || phase === 'unavailable' || phase === 'lost';

  useEffect(() => {
    let gone = false;
    // three.js is large, so it loads only when this workspace is opened.
    void import('./reachScene').then(({ createReachScene }) => {
      if (gone || !host.current) return;
      try { scene.current = createReachScene(host.current, reach, { onStation: (i) => { setView({ station: i }); setWallId(null); }, onSpur: setWallId, onHover: setUnder, onLost: () => { setPhase('lost'); scene.current?.dispose(); scene.current = null; } }); setPhase('ready'); }
      catch { setPhase('unavailable'); }
    }, () => { if (!gone) setPhase('unavailable'); });
    return () => { gone = true; scene.current?.dispose(); scene.current = null; };
  }, [reach, setView, attempt]);

  useEffect(() => {
    if (phase !== 'ready') return;
    scene.current?.update({ stage, fall, station, exaggeration, water: layers.includes('water'), mesh: layers.includes('mesh'), navigation: layers.includes('channel') ? navigation : null, required, spurs: layers.includes('spurs') ? spurs : [] });
  }, [phase, stage, fall, station, exaggeration, layers, navigation, required, spurs, resolved]);

  return (
    <Workspace
      fill title="3D reach"
      data={reachData(reach, 'It represents no real place and no survey.')}
      toolbar={<><ReachSelect /><ToggleGroup label="View" options={[{ value: '3d', label: '3D' }, { value: 'plan', label: 'Plan' }]} selected={[flat ? 'plan' : '3d']} onToggle={(v) => { setPlan(v === 'plan'); if (v === '3d' && phase !== 'ready' && phase !== 'loading') { setPhase('loading'); setAttempt((n) => n + 1); } }} /><ToggleGroup label="Show" options={LAYERS} selected={layers} onToggle={(l) => setLayers((x) => (x.includes(l) ? x.filter((y) => y !== l) : [...x, l]))} /></>}
    >
      {flat && (
        <div className="flex-1 overflow-y-auto p-5">
          {phase === 'unavailable' && <p role="alert" className="type-body mb-3 text-ink">This browser cannot draw 3D graphics. The plan shows the same depths.</p>}
          {phase === 'lost' && <p role="alert" className="type-body mb-3 flex flex-wrap items-center gap-3 text-ink">The browser stopped the 3D graphics, as it can after sleep or when memory runs short. Nothing was lost. The plan shows the same depths.<Button className="h-8" onClick={() => { setPhase('loading'); setPlan(false); setAttempt((n) => n + 1); }}>Start 3D again</Button></p>}
          <PlanMap reach={reach} stage={stage} fall={fall} station={station} onStation={(i) => setView({ station: i })} navigation={layers.includes('channel') ? navigation : null} required={required} spurs={layers.includes('spurs') ? spurs : []} />
          <p className="type-caption mt-2 text-ink-2">Seen from above, to scale. Click, drag or use the arrow keys to move the section.</p>
        </div>
      )}
      {phase !== 'unavailable' && phase !== 'lost' && (
        // The scene stays in the page while the plan is shown, so that switching back is immediate.
        <div hidden={flat} className="relative min-h-[420px] flex-1 lg:min-h-0" role="region" aria-label="3D view of the reach">
          <div ref={host} className="absolute inset-0 overflow-hidden" />
          {phase === 'loading' && <Loading label="Building terrain" className="absolute inset-0" />}
          <div className="absolute left-3 right-16 top-3 flex flex-wrap gap-1.5">{CAMERAS.map(([id, label]) => <Button key={id} className="h-8 bg-raised" onClick={() => scene.current?.camera(id)}>{label}</Button>)}</div>
          <div className="absolute right-3 top-3 flex flex-col rounded-control border border-line-strong/60 bg-raised">
            {([['Zoom in', ZoomIn, 0, 0.8], ['Zoom out', ZoomOut, 0, 1.25], ['Turn left', RotateCcw, -20, 1], ['Turn right', RotateCw, 20, 1]] as const).map(([label, Icon, turn, zoom]) => <button key={label} type="button" aria-label={label} title={label} className={ICON_BUTTON} onClick={() => scene.current?.orbit(turn, zoom)}><Icon size={16} /></button>)}
            <button type="button" aria-label="Save a picture" title="Save a picture" className={ICON_BUTTON} onClick={() => { const url = scene.current?.picture(); if (!url) return; const a = document.createElement('a'); a.href = url; a.download = fileName(`${reach.name}${reach.synthetic ? ', synthetic' : ''}`, 'png'); a.click(); }}><Camera size={16} /></button>
          </div>
          {under && <p aria-hidden className="type-caption pointer-events-none absolute right-3 bottom-3 rounded-control border border-line-strong bg-raised px-2.5 py-1.5 text-ink shadow-pop max-md:hidden">{under.chainage.toFixed(0)} m downstream, {under.across.toFixed(0)} m across<br />Bed {under.elevation.toFixed(2)} m, {under.depth > 0 ? `${under.depth.toFixed(2)} m of water` : 'dry'}</p>}
          <p className="type-caption absolute bottom-3 left-3 max-w-[min(34rem,calc(100%-1.5rem))] rounded-control border border-line bg-chrome px-2.5 py-1 text-ink-2">Drag to turn, scroll to zoom, right-drag to move. Click the bed to choose a section, or a wall to see its details. Arrows point downstream. {reach.synthetic ? 'Ground beyond the banks is drawn, not surveyed.' : 'The centreline is drawn straight, whatever the survey says about positions; the GIS studio draws them. Ground between sections and beyond the banks is interpolated.'}</p>
        </div>
      )}
      <div className="@container border-t border-line bg-surface px-4 py-3">
        <div className="mb-2.5 grid grid-cols-1 gap-x-8 gap-y-2 @lg:grid-cols-2 @4xl:grid-cols-4">
          <WaterLevel />
          <SectionSlider />
          <RangeField label="Heights enlarged" unit="×" min={1} max={40} step={1} value={exaggeration} onChange={(value) => setChosen({ id: reach.id, value })} />
        </div>
        <DepthKey />
      </div>
      {wall ? <Inspector title={wall.name} subtitle="Sketched wall. Shape only, not a design">
        <InspectorSection><PropertyList items={[['Bank', wall.bank === 'left' ? 'Left' : 'Right'], ['Chainage', wall.chainage, 'm'], ['Length', wall.length, 'm'], ['Angle to the bank', wall.angle, '°'], ['Crest elevation', wall.crest.toFixed(2), 'm'], ['Crest width', wall.crestWidth, 'm'], ...(shape ? [['Reaches into the river', shape.projection.toFixed(1), 'm'] as [string, string, string], ['Flow area covered', shape.areaCovered.toFixed(0), 'm²'] as [string, string, string], [shape.overCrest > 0 ? 'Water over the crest' : 'Crest above water', Math.abs(shape.overCrest).toFixed(2), 'm'] as [string, string, string]] : [])]} />{!shape && <p className="type-meta mt-2 text-warn">It does not fit this section at its crest height.</p>}<p className="type-caption mt-3 text-ink-2">Nothing here predicts flow, scour or stability.</p></InspectorSection>
        <InspectorSection><div className="flex flex-wrap gap-2"><Button onClick={() => setWallId(null)}>Back to the section</Button><Link href="/river-training" className="type-meta self-center text-accent underline underline-offset-2">Change it in the design studio</Link></div></InspectorSection>
      </Inspector>
      : <Inspector title={`Section at ${s.chainage} m`} subtitle={`${reach.name}, looking downstream`}>
        <InspectorSection><SectionChart name="Selected section" height={210} points={s.section} waterLevel={here} onWaterLevel={setHere} channel={navigation?.profile[station]} /></InspectorSection>
        <InspectorSection title="Geometry at this stage"><PropertyList items={[['Flow area', p.area.toFixed(0), 'm²'], ['Water width', p.topWidth.toFixed(0), 'm'], ['Greatest depth', p.maxDepth.toFixed(2), 'm'], ['Hydraulic radius', p.hydraulicRadius.toFixed(2), 'm']]} /><p className="type-caption mt-2 text-ink-2">Heights in metres. Reference: {reach.datum || 'not stated in the dataset'}.</p></InspectorSection>
        {navigation && <InspectorSection title={`Channel ${channelWidth} m wide`}><PropertyList items={[['Depth here', navigation.profile[station].depth.toFixed(2), 'm'], ['Least depth on reach', navigation.controlling.depth.toFixed(2), 'm'], ['Found at', navigation.controlling.chainage, 'm']]} /><Button className="mt-3" onClick={() => setView({ station: navigation.controlling.index })}>Go to the shallowest section</Button></InspectorSection>}
        <InspectorSection><ul className="type-meta space-y-1 text-accent [&_a]:underline [&_a]:underline-offset-2"><li><Link href="/bathymetry">Analyse this section</Link></li><li><Link href="/depth">Study navigable depth</Link></li><li><Link href="/river-training">Sketch a wall on this reach</Link></li></ul></InspectorSection>
      </Inspector>}
    </Workspace>
  );
}
