'use client';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { useDatasets } from '@/data/datasetStore';
import { addFeatures } from '@/data/layerStore';
import { MOST_FALL, useReachView } from '@/data/reachStore';
import type { Drawing } from '@/features/map/mapStore';
import { OVERLAYS, buffer, numericProperties, overlay, samplesOf, surface, type Overlay } from '@/lib/geo/analyse';
import { formatArea, formatDistance } from '@/lib/geo/geodesy';
import { PLAIN_STYLE, evenClasses, featureName, type MapLayer } from '@/lib/geo/layers';
import { DEPTH_LIMITS } from '@/lib/reach/depthScale';
import { depthShapes, positionError } from '@/lib/reach/onMap';
import { surveyReach } from '@/lib/reach/reach';
import { Inspector, InspectorSection } from '@/workspace/Inspector';
import { toFeature } from './shapes';

const TOOLS = { buffer: 'Buffer: everything within a distance', overlay: 'Overlay: compare two areas', surface: 'Surface: values between points', depth: 'Water depth of a survey' } as const;
export type AnalyseTool = keyof typeof TOOLS;
type Made = Awaited<ReturnType<typeof addFeatures>>;
const number = (s: string) => (s.trim() === '' ? NaN : Number(s));

/** Works out new layers from what is on the map. Each result is a layer of its own that says how it was made. */
export default function AnalysePanel({ layers, drawings, onMade, onClose }: { layers: MapLayer[]; drawings: Drawing[]; onMade: (l: MapLayer, said: string) => void; onClose: () => void }) {
  const [tool, setTool] = useState<AnalyseTool>('buffer'), [problem, setProblem] = useState(''), [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<{ made: Made; said: string } | { error: string }>) => {
    setProblem(''); setBusy(true);
    // Lets the button show that it is busy before a long calculation begins.
    await new Promise((r) => setTimeout(r, 20));
    const r = await work(); setBusy(false);
    if ('error' in r) setProblem(r.error); else if (!r.made.ok) setProblem(r.made.error); else onMade(r.made.layer, r.made.warning ?? r.said);
  };
  const shared = { layers, drawings, run, busy };
  return (
    <Inspector title="Work out a new layer" subtitle="Your data stays as it is">
      <InspectorSection><SelectField label="Tool" value={tool} onChange={(e) => { setTool(e.target.value as AnalyseTool); setProblem(''); }}>{Object.entries(TOOLS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField></InspectorSection>
      <InspectorSection>{tool === 'buffer' ? <BufferForm {...shared} /> : tool === 'overlay' ? <OverlayForm {...shared} /> : tool === 'surface' ? <SurfaceForm {...shared} /> : <DepthForm {...shared} />}{problem && <p role="alert" className="type-body mt-3 text-crit">{problem}</p>}</InspectorSection>
      <InspectorSection><Button onClick={onClose}>Close</Button></InspectorSection>
    </Inspector>
  );
}
interface Shared { layers: MapLayer[]; drawings: Drawing[]; run: (work: () => Promise<{ made: Made; said: string } | { error: string }>) => Promise<void>; busy: boolean }

/** What a tool works on: a whole layer, one feature of it, or one drawing. */
function useSource(layers: MapLayer[], drawings: Drawing[]) {
  const [id, setId] = useState(''), [one, setOne] = useState('');
  const layer = layers.find((l) => l.id === id), drawing = drawings.find((d) => d.id === id), index = one === '' ? null : Number(one);
  const features = drawing ? [toFeature(drawing)] : layer ? (index === null ? layer.data.features : layer.data.features.slice(index, index + 1)) : [];
  const name = drawing?.name ?? (layer ? (index === null ? layer.name : `${featureName(layer, layer.data.features[index], index)} of ${layer.name}`) : '');
  return { id, setId: (v: string) => { setId(v); setOne(''); }, one, setOne, layer, features, name };
}
function Source({ label, s, layers, drawings }: { label: string; s: ReturnType<typeof useSource>; layers: MapLayer[]; drawings: Drawing[] }) {
  return (
    <>
      <SelectField label={label} value={s.id} onChange={(e) => s.setId(e.target.value)}><option value="">{layers.length + drawings.length ? 'Choose' : 'Add a layer or a drawing first'}</option>
        {layers.length > 0 && <optgroup label="Your layers">{layers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</optgroup>}{drawings.length > 0 && <optgroup label="Your drawings">{drawings.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup>}</SelectField>
      {s.layer && s.layer.data.features.length > 1 && <SelectField label="Which of its features" value={s.one} onChange={(e) => s.setOne(e.target.value)}><option value="">All {s.layer.data.features.length}</option>{s.layer.data.features.slice(0, 500).map((f, i) => <option key={i} value={i}>{featureName(s.layer!, f, i)}</option>)}</SelectField>}
    </>
  );
}

function BufferForm({ layers, drawings, run, busy }: Shared) {
  const s = useSource(layers, drawings), [metres, setMetres] = useState('');
  return (
    <form className="space-y-3" noValidate onSubmit={(e) => { e.preventDefault(); void run(async () => { const r = buffer(s.features, number(metres)); if (!r.ok) return { error: r.error }; const d = formatDistance(number(metres)); return { made: await addFeatures([r.feature], `Within ${d} of ${s.name}`, undefined, { source: `Worked out from ${s.name}`, notes: `Buffer of ${metres} m. Circles are drawn with 64 corners.` }), said: `Everything within ${d} of ${s.name}: ${formatArea(r.area)}.` }; }); }}>
      <Source label="Around" s={s} layers={layers} drawings={drawings} /><TextField label="Distance, m" inputMode="decimal" value={metres} onChange={(e) => setMetres(e.target.value)} />
      <Button type="submit" variant="primary" disabled={busy || !s.features.length}>{busy ? 'Working' : 'Make the buffer'}</Button>
    </form>
  );
}
function OverlayForm({ layers, drawings, run, busy }: Shared) {
  const a = useSource(layers, drawings), b = useSource(layers, drawings), [how, setHow] = useState<Overlay>('both');
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { const r = overlay(a.features, b.features, how); if (!r.ok) return { error: r.error }; return { made: await addFeatures([r.feature], `${a.name} and ${b.name}: ${OVERLAYS[how].toLowerCase()}`, undefined, { source: `Worked out from ${a.name} and ${b.name}`, notes: OVERLAYS[how] }), said: `${OVERLAYS[how]}: ${formatArea(r.area)}.` }; }); }}>
      <Source label="First" s={a} layers={layers} drawings={drawings} /><Source label="Second" s={b} layers={layers} drawings={drawings} />
      <SelectField label="Keep" value={how} onChange={(e) => setHow(e.target.value as Overlay)}>{Object.entries(OVERLAYS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
      <Button type="submit" variant="primary" disabled={busy || !a.features.length || !b.features.length}>{busy ? 'Working' : 'Overlay them'}</Button>
    </form>
  );
}
function SurfaceForm({ layers, run, busy }: Shared) {
  const usable = layers.filter((l) => l.data.features.some((f) => f.geometry.type === 'Point')), [id, setId] = useState(''), [property, setProperty] = useState(''), [power, setPower] = useState('2'), [level, setLevel] = useState('');
  const l = usable.find((x) => x.id === id), names = l ? numericProperties(l.data.features) : [], samples = l && property ? samplesOf(l.data.features, property) : [];
  const errors = samples.length >= 3 && samples.length <= 1500 ? [1, 2, 3, 4].flatMap((p) => { const r = surface(samples, p, 1); return r.ok ? [{ p, mean: r.surface.mean }] : []; }) : [];
  return (
    <form className="space-y-3" noValidate onSubmit={(e) => { e.preventDefault(); void run(async () => {
      const r = surface(samples, number(power)), below = level.trim() === '' ? null : number(level);
      if (!r.ok) return { error: r.error };
      if (below !== null && !Number.isFinite(below)) return { error: 'Enter the water level as a number, or leave it empty.' };
      const name = below === null ? property : 'depth', { surface: s } = r, features = s.cells.flatMap((c): GeoJSON.Feature[] => { const v = Number((below === null ? c.value : below - c.value).toPrecision(5)); return below !== null && v <= 0 ? [] : [{ type: 'Feature', properties: { [name]: v }, geometry: { type: 'Polygon', coordinates: [c.ring] } }]; });
      if (!features.length) return { error: 'Every cell lies above that water level.' };
      const by = below === null ? evenClasses({ type: 'FeatureCollection', features }, name) : { property: name, limits: [...DEPTH_LIMITS] };
      return { made: await addFeatures(features, below === null ? `${property} between the points of ${l!.name}` : `Depth of ${l!.name} at water level ${level}`, undefined, { source: `Worked out from ${l!.name}`, notes: `Inverse distance weighting, power ${power}, ${s.used} points, cells of ${s.side.toPrecision(3)} m. Leaving out one point at a time, the estimate is wrong by ${s.mean.toPrecision(3)} on average and ${s.worst.toPrecision(3)} at worst.${below === null ? '' : ` Depth is ${level} less the value.`}`, style: { ...PLAIN_STYLE, ...(by && { by }) } }), said: `${features.length} cells of ${formatDistance(s.side)}. Leaving out one point at a time, the estimate is wrong by ${s.mean.toPrecision(3)} on average.` };
    }); }}>
      <SelectField label="Points of" value={id} onChange={(e) => { setId(e.target.value); setProperty(''); }}><option value="">{usable.length ? 'Choose a layer' : 'Add a layer of points first'}</option>{usable.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</SelectField>
      {l && <SelectField label="Value" value={property} onChange={(e) => setProperty(e.target.value)}><option value="">{names.length ? 'Choose' : 'No property holds numbers'}</option>{names.map((k) => <option key={k} value={k}>{k}</option>)}</SelectField>}
      <TextField label="Power: how quickly a point loses its say" inputMode="decimal" value={power} onChange={(e) => setPower(e.target.value)} />
      {errors.length > 0 && <p className="type-caption text-ink-2">Average error when each point is estimated from the others: {errors.map((x) => `${x.mean.toPrecision(3)} with power ${x.p}`).join(', ')}.</p>}
      <TextField label="Water level, to show depth instead (optional)" inputMode="decimal" value={level} onChange={(e) => setLevel(e.target.value)} />
      <Button type="submit" variant="primary" disabled={busy || samples.length === 0}>{busy ? 'Working' : 'Make the surface'}</Button>
      <p className="type-caption text-ink-2">Inverse distance weighting. It knows nothing of the river’s direction, so between widely spaced cross-sections it draws humps that are not there. For a survey in sections, use “Water depth of a survey”.</p>
    </form>
  );
}
function DepthForm({ run, busy }: Shared) {
  const surveys = useDatasets('reach-survey').filter((d) => d.columns.length === 5), view = useReachView(), [id, setId] = useState(''), [typed, setTyped] = useState<string | null>(null), [slope, setSlope] = useState<string | null>(null);
  const d = surveys.find((x) => x.id === id), reach = d ? surveyReach(d) : null, level = typed ?? (reach ? String(reach.id === view.reach.id ? view.stage : reach.start) : ''), fall = slope ?? (reach?.id === view.reach.id ? String(view.fall) : '0'), off = reach ? positionError(reach) : 0;
  return (
    <form className="space-y-3" noValidate onSubmit={(e) => { e.preventDefault(); void run(async () => {
      const stage = number(level), drop = number(fall);
      if (!Number.isFinite(stage)) return { error: 'Enter the water level.' };
      if (!(drop >= 0 && drop <= MOST_FALL)) return { error: `Enter a fall from 0 to ${MOST_FALL} m in each km.` };
      const f = depthShapes(reach!, stage, drop);
      return f.length === 0 ? { error: 'At that level the whole survey is dry.' } : { made: await addFeatures(f, `Depth of ${d!.name} at ${level} m`, undefined, { source: d!.source, notes: `Water level ${level} m at the first section, ${drop > 0 ? `falling ${drop} m in each km` : 'taken as level along the reach'}. Height reference: ${d!.datum || 'not stated'}. Between surveyed sections the bed is joined by straight lines.`, style: { ...PLAIN_STYLE, by: { property: 'depth_m', limits: [...DEPTH_LIMITS] } } }), said: `Depth of ${d!.name} drawn at ${level} m.` };
    }); }}>
      <SelectField label="Survey with positions" value={id} onChange={(e) => { setId(e.target.value); setTyped(null); setSlope(null); }}><option value="">{surveys.length ? 'Choose' : 'None yet'}</option>{surveys.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</SelectField>
      {surveys.length === 0 && <p className="type-caption text-ink-2">Import a reach survey with two more columns, such as easting and northing, in the Data studio.</p>}
      <div className="grid grid-cols-2 gap-2"><TextField label="Water level, m" inputMode="decimal" value={level} onChange={(e) => setTyped(e.target.value)} /><TextField label="Fall, m per km" inputMode="decimal" value={fall} onChange={(e) => setSlope(e.target.value)} /></div>
      {reach && <p className={`type-caption ${off > 1 ? 'text-warn' : 'text-ink-2'}`}>Distances between the points as written and as measured on the map differ by {off < 0.1 ? 'less than 0.1' : `up to ${off.toFixed(1)}`} m.{off > 1 && ' Check the columns and the zone.'}</p>}
      <Button type="submit" variant="primary" disabled={busy || !reach}>{busy ? 'Working' : 'Draw the depth'}</Button>
    </form>
  );
}
