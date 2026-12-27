'use client';
import { useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CONTROL, SelectField, TextArea, TextField } from '@/components/ui/Field';
import RangeField from '@/components/ui/RangeField';
import { changeLayer, layerCollection } from '@/data/layerStore';
import type { MapSelection } from '@/features/map/MapView';
import { cn } from '@/lib/cn';
import { downloadText, fileName } from '@/lib/download';
import { formatArea, formatDistance } from '@/lib/geo/geodesy';
import { numericProperties } from '@/lib/geo/analyse';
import { CANVAS_POINTS, LAYER_COLORS, NO_QUERY, classColor, classLabel, evenClasses, featureName, findFeatures, propertyNames, sizeOf, type FeatureQuery, type LayerColor, type MapLayer } from '@/lib/geo/layers';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';

const SHOWN = 100;
/** One layer from a file: its features, its look, what is known about it. */
export default function LayerPanel({ layer: l, onFeature, onFit, onRemoved, said }: { layer: MapLayer; onFeature: (s: MapSelection) => void; onFit: (features: GeoJSON.Feature[]) => void; onRemoved: () => void; said: (m: string) => void }) {
  const [q, setQ] = useState<FeatureQuery>(NO_QUERY), [asking, setAsking] = useState(false);
  const names = useMemo(() => propertyNames(l.data), [l.data]), found = useMemo(() => findFeatures(l.data, q), [l.data, q]), numbers = useMemo(() => numericProperties(l.data.features), [l.data]);
  const change = async (c: Parameters<typeof changeLayer>[1]) => { const failed = await changeLayer(l.id, c); if (failed) said(failed); };
  const style = (c: Partial<MapLayer['style']>) => void change({ style: { ...l.style, ...c } });
  const some = found.length < l.data.features.length;
  return (
    <Inspector title={l.name} subtitle="Your layer, saved in this browser">
      <InspectorSection><PropertyList items={[['Features', l.data.features.length], ['Points', l.points.toLocaleString('en-IN')], ['Added', l.addedAt.slice(0, 10)], ['Coordinates', 'WGS 84']]} />
        {l.points > CANVAS_POINTS && <p className="type-caption mt-2 text-ink-2">A large layer. It is painted beneath the other shapes to keep the map quick.</p>}
        <div className="mt-3 flex flex-wrap gap-2"><Button className="h-8" onClick={() => onFit(l.data.features)}>Zoom to it</Button><Button className="h-8" onClick={() => downloadText(fileName(l.name, 'geojson'), JSON.stringify({ type: 'FeatureCollection', name: l.name, ...(l.source && { source: l.source }), features: found.map((i) => l.data.features[i]) }), 'application/geo+json')}><Download size={14} aria-hidden />Export{some ? ` ${found.length}` : ''}</Button></div></InspectorSection>
      <InspectorSection title="Features">
        <div className="space-y-2">
          <div className="relative"><Search size={14} aria-hidden className="absolute left-2.5 top-2.5 text-ink-muted" /><input type="search" aria-label="Search features" placeholder="Search features" value={q.text} onChange={(e) => setQ({ ...q, text: e.target.value })} className={cn(CONTROL, 'h-9 pl-8')} /></div>
          <div className="flex gap-2"><select aria-label="Property to search" value={q.property} onChange={(e) => setQ({ ...q, property: e.target.value })} className={cn(CONTROL, 'h-8 px-2')}><option value="">Every property</option>{names.slice(0, 60).map((n) => <option key={n} value={n}>{n}</option>)}</select><select aria-label="Shape" value={q.type} onChange={(e) => setQ({ ...q, type: e.target.value as FeatureQuery['type'] })} className={cn(CONTROL, 'h-8 px-2')}><option value="any">Every shape</option><option value="point">Points</option><option value="line">Lines</option><option value="area">Areas</option></select></div>
          <p role="status" className="type-caption text-ink-2">{found.length} of {l.data.features.length}{found.length > SHOWN && `, first ${SHOWN} listed`}</p>
        </div>
        <ul className="mt-1 max-h-72 divide-y divide-line overflow-y-auto border-y border-line">{found.slice(0, SHOWN).map((i) => { const f = l.data.features[i], size = sizeOf(f.geometry); return <li key={i}><button type="button" onClick={() => { onFeature({ type: 'feature', layerId: l.id, index: i }); onFit([f]); }} className="type-meta flex w-full justify-between gap-3 px-1 py-1.5 text-left text-ink hover:bg-interactive"><span className="min-w-0 truncate">{featureName(l, f, i)}</span><span className="shrink-0 text-ink-2">{size ? (size.kind === 'area' ? formatArea(size.value) : formatDistance(size.value)) : 'Point'}</span></button></li>; })}</ul>
      </InspectorSection>
      <InspectorSection title="Look"><div className="space-y-3">
        <SelectField label="Colour by" value={l.style.by?.property ?? ''} onChange={(e) => { const by = e.target.value ? evenClasses(l.data, e.target.value) : undefined; if (by === null) said('Every feature has the same value there, so there is nothing to colour by.'); else style({ by }); }}><option value="">One colour</option>{numbers.map((k) => <option key={k} value={k}>{k}</option>)}</SelectField>
        {l.style.by && <ul className="type-caption space-y-1 text-ink-2" aria-label={`Classes of ${l.style.by.property}`}>{Array.from({ length: l.style.by.limits.length + 1 }, (_, i) => <li key={i} className="flex items-center gap-2"><span aria-hidden className="h-3 w-5 border border-line-strong" style={{ background: `var(--rs-${classColor(i, l.style.by!.limits.length)})` }} />{classLabel(l.style.by!.limits, i)}</li>)}</ul>}
        <SelectField label="Colour" value={l.style.color} onChange={(e) => style({ color: e.target.value as LayerColor })}>{Object.entries(LAYER_COLORS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
        <RangeField label="Line width" unit="px" min={1} max={8} step={0.5} value={l.style.weight} onChange={(weight) => style({ weight })} />
        <RangeField label="Fill" unit="%" min={0} max={100} step={5} value={Math.round(l.style.fill * 100)} onChange={(v) => style({ fill: v / 100 })} />
        <RangeField label="Strength" unit="%" min={10} max={100} step={5} value={Math.round(l.style.opacity * 100)} onChange={(v) => style({ opacity: v / 100 })} />
        <label className="type-body flex items-center gap-2 text-ink"><input type="checkbox" checked={l.style.dashed} onChange={(e) => style({ dashed: e.target.checked })} className="size-4 accent-(--rs-accent)" />Dashed lines</label>
        <SelectField label="Name features by" value={l.label} onChange={(e) => void change({ label: e.target.value })}><option value="">Their number</option>{names.slice(0, 60).map((n) => <option key={n} value={n}>{n}</option>)}</SelectField>
      </div></InspectorSection>
      <InspectorSection title="About"><About key={l.id} layer={l} onSave={(c) => void change(c)} /></InspectorSection>
      <InspectorSection>{asking ? <div className="space-y-2"><p className="type-body text-ink">Remove this layer from the browser? Your file is not touched.</p><div className="flex gap-2"><Button variant="danger" onClick={() => { void layerCollection.remove(l.id); onRemoved(); }}>Remove layer</Button><Button onClick={() => setAsking(false)}>Keep it</Button></div></div> : <Button variant="danger" onClick={() => setAsking(true)}><Trash2 size={14} aria-hidden />Remove layer</Button>}</InspectorSection>
    </Inspector>
  );
}
function About({ layer: l, onSave }: { layer: MapLayer; onSave: (c: { name: string; source: string; notes: string }) => void }) {
  const [v, setV] = useState({ name: l.name, source: l.source, notes: l.notes });
  const changed = v.name !== l.name || v.source !== l.source || v.notes !== l.notes;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (v.name.trim()) onSave({ name: v.name.trim(), source: v.source.trim(), notes: v.notes }); }}>
      <TextField label="Name" maxLength={100} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} error={v.name.trim() ? undefined : 'Enter a name.'} />
      <TextField label="Source and licence" maxLength={300} placeholder="Not stated" value={v.source} onChange={(e) => setV({ ...v, source: e.target.value })} />
      <TextArea label="Notes" rows={3} maxLength={2000} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} />
      <Button type="submit" className="h-8" disabled={!changed || !v.name.trim()}>Save</Button>
    </form>
  );
}
