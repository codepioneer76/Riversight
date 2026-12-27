'use client';
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import Link from 'next/link';
import Loading from '@/components/brand/Loading';
import LinesChart from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import RangeField from '@/components/ui/RangeField';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { useReachView } from '@/data/reachStore';
import DepthKey from '@/features/reach/DepthKey';
import PlanMap from '@/features/reach/PlanMap';
import { ReachSelect, SectionSlider } from '@/features/reach/ReachControls';
import { useHydrated } from '@/hooks/useHydrated';
import { toCsv } from '@/lib/datasets/csv';
import { depthBands } from '@/lib/bathymetry';
import { downloadText, fileName } from '@/lib/download';
import { sectionChange, sectionProperties, type SectionProperties } from '@/lib/section/geometry';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import SectionChart from './SectionChart';
import SectionSelect from './SectionSelect';
import { useSectionSources } from './sectionSources';
import SurveyChange from './SurveyChange';
import { nearestStation } from '@/lib/reach/reach';

const DATA = { kind: 'simulated', text: 'Built-in sections are synthetic. Import your own survey in the data studio.' } as const;
const CURVES = { area: ['Flow area', 'm²'], topWidth: ['Water width', 'm'], hydraulicRadius: ['Hydraulic radius', 'm'], wettedPerimeter: ['Wetted perimeter', 'm'] } as const;
type Curve = keyof typeof CURVES;

export default function SectionLab() {
  return useHydrated() ? <Lab /> : <Workspace title="Bathymetric lab" data={DATA}><Loading label="Loading sections" /></Workspace>;
}

function Lab() {
  const sources = useSectionSources();
  const { reach, stage, fall, here, setHere, station, setView } = useReachView();
  const [id, setId] = useState('reach');
  const [otherId, setOtherId] = useState('');
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [curve, setCurve] = useState<Curve>('area');
  const source = sources.find((s) => s.id === id) ?? sources[0];
  // Built-in sets use different height references, so only sections from the same set can be compared.
  const comparable = sources.filter((s) => s.id !== source.id && s.group === source.group);
  const other = comparable.find((s) => s.id === otherId) ?? null;
  const isReach = source.id === 'reach';
  const elevations = source.points.map((p) => p.elevation);
  const [low, high] = isReach ? [reach.stage[0] + here - stage, reach.stage[1] + here - stage] : [Math.floor(Math.min(...elevations) * 10) / 10, Math.ceil(Math.max(...elevations) * 10) / 10];
  const level = isReach ? here : (levels[source.id] ?? source.waterLevel);
  const setLevel = (v: number) => { const x = Math.min(high, Math.max(low, v)); if (isReach) setHere(x); else setLevels({ ...levels, [source.id]: x }); };
  const label = source.imported ? { kind: 'imported' as const, text: `${source.name}. Source: ${source.origin}. Not checked by RIVERSIGHT.` } : DATA;
  const agree = other && source.datum.trim() !== '' && source.datum.trim().toLowerCase() === other.datum.trim().toLowerCase();
  const p = sectionProperties(source.points, level);
  const change = other && sectionChange(other.points, source.points);
  const bands = depthBands(source.points.map((q) => ({ ...q, depth: Math.max(0, level - q.elevation) })));
  const rows = useMemo(() => {
    const [lo, hi] = [Math.min(...source.points.map((q) => q.elevation)), Math.min(source.points[0].elevation, source.points[source.points.length - 1].elevation)];
    return Array.from({ length: 41 }, (_, i) => { const x = lo + ((hi - lo) * i) / 40; const q = sectionProperties(source.points, x); return { x, area: q.area, topWidth: q.topWidth, hydraulicRadius: q.hydraulicRadius, wettedPerimeter: q.wettedPerimeter }; });
  }, [source.points]);

  return (
    <Workspace title="Bathymetric lab" data={label}
      toolbar={<><ReachSelect /><Button onClick={() => downloadText(fileName(`${source.name} geometry`, 'csv'), toCsv(['stage_m', 'area_m2', 'top_width_m', 'hydraulic_radius_m', 'wetted_perimeter_m'], rows.map((r) => [r.x, r.area, r.topWidth, r.hydraulicRadius, r.wettedPerimeter])), 'text/csv')}><Download size={15} aria-hidden />Export geometry</Button></>}>
      <PaneGrid className="-m-4 lg:-m-5 xl:grid-cols-2">
        <Pane title="Cross-section" note={source.origin} className="xl:col-span-2">
          <div className="mb-3 grid grid-cols-1 items-end gap-x-6 gap-y-3 md:grid-cols-3">
            <SectionSelect label="Section" sources={sources} value={source.id} onChange={setId} />
            <SectionSelect label="Compare with an earlier section" none={comparable.length ? 'No comparison' : 'Nothing comparable'} sources={comparable} value={other?.id ?? ''} onChange={setOtherId} />
            <RangeField label="Water level" unit="m" min={low} max={high} step={0.1} value={level} onChange={setLevel} />
          </div>
          <SectionChart name={source.name} points={source.points} waterLevel={level} onWaterLevel={setLevel} compare={other} height={340} />
          {p.overflowsSurvey && <Status tone="warn" className="mt-2 whitespace-normal">The water is above the end of the survey, so area and width are too small.</Status>}
          {other && <p className="type-caption mt-1 text-ink-2">Dashed line: {other.name}.{change ? ` Compared from ${change.from.toFixed(0)} to ${change.to.toFixed(0)} m across.` : ' The two sections do not overlap.'}{agree ? ` Both state the height reference “${source.datum}”.` : ' Check that both use the same height reference: they do not both state the same one.'}</p>}
        </Pane>
        <Pane title="How geometry changes with water level" note="Exact for straight lines between points">
          <ToggleGroup label="Quantity" selected={[curve]} onToggle={setCurve} options={(Object.keys(CURVES) as Curve[]).map((value) => ({ value, label: CURVES[value][0] }))} />
          <div className="mt-3"><LinesChart rows={rows} series={[{ key: curve, name: CURVES[curve][0], color: SERIES[0] }]} unit={CURVES[curve][1]} xLabel="Water level, m" yLabel={`${CURVES[curve][0]}, ${CURVES[curve][1]}`} xFormat={(x) => `${x.toFixed(1)}`} vLines={[{ x: level, label: `${level.toFixed(1)} m` }]} onPick={(x) => setLevel(Math.round(x * 10) / 10)} height={270} /></div>
        </Pane>
        {isReach ? (
          <Pane title="Where this section is" note="Drag along the reach to move it">
            <PlanMap reach={reach} stage={stage} fall={fall} station={station} onStation={(i) => setView({ station: i })} />
            <SectionSlider className="mb-3 mt-3" />
            <DepthKey />
          </Pane>
        ) : (
          <Pane title="Survey points" note={`${source.points.length} points`} pad={false} bodyClassName="max-h-[340px] overflow-y-auto">
            <Table inset caption="Survey points" columns={[{ label: 'Distance (m)', numeric: true }, { label: 'Elevation (m)', numeric: true }, { label: 'Depth (m)', numeric: true }]}>
              {source.points.map((q) => <tr key={q.distance}><Cell numeric className="py-1.5">{q.distance}</Cell><Cell numeric className="py-1.5">{q.elevation}</Cell><Cell numeric className="py-1.5">{level > q.elevation ? (level - q.elevation).toFixed(2) : 'Dry'}</Cell></tr>)}
            </Table>
          </Pane>
        )}
        <SurveyChange onSection={(c) => { setId('reach'); setView({ station: nearestStation(reach.stations, c) }); }} />
        <Pane title="Side by side" note={`At ${level.toFixed(1)} m`} pad={false} className="xl:col-span-2">
          <Table inset caption="Section geometry" columns={[{ label: 'Section' }, { label: 'Flow area (m²)', numeric: true }, { label: 'Width (m)', numeric: true }, { label: 'Wetted perimeter (m)', numeric: true }, { label: 'Hydraulic radius (m)', numeric: true }, { label: 'Mean depth (m)', numeric: true }, { label: 'Greatest depth (m)', numeric: true }]}>
            <GeometryRow name={source.name} p={p} />{other && <GeometryRow name={other.name} p={sectionProperties(other.points, level)} />}
          </Table>
        </Pane>
      </PaneGrid>
      <Inspector title={source.name} subtitle={source.origin}>
        <InspectorSection title={`At ${level.toFixed(2)} m`}><PropertyList items={[['Flow area', p.area.toFixed(1), 'm²'], ['Water width', p.topWidth.toFixed(1), 'm'], ['Hydraulic radius', p.hydraulicRadius.toFixed(3), 'm'], ['Mean depth', p.hydraulicDepth.toFixed(2), 'm'], ['Greatest depth', p.maxDepth.toFixed(2), 'm'], ['Points', source.points.length]]} /><p className="type-caption mt-2 text-ink-2">Height reference: {source.datum || 'not stated'}.</p></InspectorSection>
        <InspectorSection title="Share of the surveyed width at each depth">
          <ul className="space-y-1.5">{bands.map((b) => <li key={b.from} className="type-meta grid grid-cols-[4.25rem_1fr_3rem] items-center gap-2 text-ink-2"><span>{b.from} to {b.to} m</span><span aria-hidden className="h-2.5 border-l border-line-strong"><span className="block h-full bg-series-1" style={{ width: `${b.percentage}%` }} /></span><span className="text-right text-ink">{b.percentage.toFixed(0)}%</span></li>)}</ul>
          <p className="type-caption mt-1.5 text-ink-2">Dry ground counts as 0 m.</p>
        </InspectorSection>
        {other && change && <InspectorSection title={`Change since ${other.name}`}><PropertyList items={[['Ground risen', change.deposition.toFixed(1), 'm²'], ['Ground lowered', change.erosion.toFixed(1), 'm²'], ['Net', (change.deposition - change.erosion).toFixed(1), 'm²']]} /></InspectorSection>}
        <InspectorSection><ul className="type-meta space-y-1 text-accent [&_a]:underline [&_a]:underline-offset-2"><li><Link href="/hydraulics">Calculate discharge for a section</Link></li><li><Link href="/data">Import a survey</Link></li></ul></InspectorSection>
      </Inspector>
    </Workspace>
  );
}

function GeometryRow({ name, p }: { name: string; p: SectionProperties }) {
  return <tr><RowHead>{name}</RowHead><Cell numeric>{p.area.toFixed(1)}</Cell><Cell numeric>{p.topWidth.toFixed(1)}</Cell><Cell numeric>{p.wettedPerimeter.toFixed(1)}</Cell><Cell numeric>{p.hydraulicRadius.toFixed(3)}</Cell><Cell numeric>{p.hydraulicDepth.toFixed(2)}</Cell><Cell numeric>{p.maxDepth.toFixed(2)}</Cell></tr>;
}
