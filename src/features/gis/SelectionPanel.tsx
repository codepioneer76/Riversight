'use client';
import { useState } from 'react';
import { Copy, Download, MapPin, PencilRuler, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import { CONTROL, SelectField, TextArea } from '@/components/ui/Field';
import { RIVER_CENTRELINE, sedimentZones } from '@/data/riverGeoJSON';
import StationInspector from '@/features/command/StationInspector';
import type { MapSelection } from '@/features/map/MapView';
import type { Drawing } from '@/features/map/mapStore';
import { cn } from '@/lib/cn';
import { downloadText, fileName } from '@/lib/download';
import { formatArea, formatDistance, formatDms, formatLatLng, nearestOnPath, polygonArea, type LngLat } from '@/lib/geo/geodesy';
import { LAYER_COLORS, bearing, crossesItself, featureName, sides, sizeOf, type LayerColor, type MapLayer } from '@/lib/geo/layers';
import type { Station } from '@/types/station';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import { measure, toDrawing, toFeature } from './shapes';

interface Props {
  stations: Station[]; selection: MapSelection | null; drawings: Drawing[]; layers: MapLayer[];
  onChange: (d: Drawing[]) => void; onSavePoint: (p: LngLat) => void; onEdit: (d: Drawing) => void; onCopy: (d: Pick<Drawing, 'name' | 'kind' | 'coordinates'>) => void; onClear: () => void; onLayer: (id: string) => void;
}

/** Details of whatever is chosen on the map. */
export default function SelectionPanel({ stations, selection: s, drawings, layers, onChange, onSavePoint, onEdit, onCopy, onClear, onLayer }: Props) {
  if (s?.type === 'station') { const st = stations.find((x) => x.id === s.id); return st ? <StationInspector station={st} gauge={false} /> : null; }
  if (s?.type === 'zone') {
    const z = sedimentZones.find((x) => x.id === s.id)!;
    return (
      <Inspector title={z.name} subtitle="Sample sediment zone"><InspectorSection>
        <PropertyList items={[['Sample level', <span key="l" className="capitalize">{z.severity}</span>], ['Sample score', z.riskScore, 'of 100'], ['Sample rate', z.accumulationRate, 'mm/yr'], ['River distance', `${z.fromKm} to ${z.toKm}`, 'km'], ['Area drawn', formatArea(polygonArea(z.ring))]]} />
        <p className="type-caption mt-3 text-ink-2">Scores and rates are invented. No survey is behind this zone.</p>
      </InspectorSection></Inspector>
    );
  }
  if (s?.type === 'drawing') { const d = drawings.find((x) => x.id === s.id); return d ? <DrawingPanel key={d.id} d={d} onChange={(c) => onChange(drawings.map((x) => (x.id === d.id ? { ...x, ...c } : x)))} onEdit={() => onEdit(d)} onCopy={() => onCopy({ name: `${d.name} copy`.slice(0, 100), kind: d.kind, coordinates: d.coordinates })} onRemove={() => { onChange(drawings.filter((x) => x.id !== d.id)); onClear(); }} /> : null; }
  if (s?.type === 'place') {
    const near = nearestOnPath(RIVER_CENTRELINE, s.at);
    return (
      <Inspector title="Map position" subtitle={formatLatLng(s.at)}>
        <InspectorSection><PropertyList items={[['Degrees, minutes, seconds', formatDms(s.at)], ['Datum', 'WGS 84'], ['Nearest river distance', (near.along / 1000).toFixed(2), 'km'], ['From centreline', formatDistance(near.away)]]} /><p className="type-caption mt-2 text-ink-2">River distance is measured along the traced centreline from its upstream end. The tracing is good to 50 to 100 m.</p></InspectorSection>
        <InspectorSection><div className="flex flex-wrap gap-2"><Button onClick={() => onSavePoint(s.at)}><MapPin size={15} aria-hidden />Save this point</Button><Button onClick={() => void navigator.clipboard?.writeText(formatLatLng(s.at))}><Copy size={15} aria-hidden />Copy</Button></div>
          <Link href={`/stations?at=${s.at[1].toFixed(6)},${s.at[0].toFixed(6)}`} className="type-meta mt-3 inline-flex items-center gap-1.5 text-accent underline underline-offset-2"><Plus size={14} aria-hidden />Add a station here</Link></InspectorSection>
      </Inspector>
    );
  }
  if (s?.type === 'feature') {
    const l = layers.find((x) => x.id === s.layerId), f = l?.data.features[s.index];
    if (!l || !f) return null;
    const items = Object.entries(f.properties ?? {}), size = sizeOf(f.geometry), copy = toDrawing(f, featureName(l, f, s.index));
    return (
      <Inspector title={featureName(l, f, s.index)} subtitle={<button type="button" onClick={() => onLayer(l.id)} className="text-accent underline underline-offset-2">In layer {l.name}</button>}>
        <InspectorSection><PropertyList items={[['Shape', f.geometry.type], ...(size ? [[size.kind === 'area' ? 'Area' : 'Length', size.kind === 'area' ? formatArea(size.value) : formatDistance(size.value)] as [string, string]] : f.geometry.type === 'Point' ? [['Position', formatLatLng(f.geometry.coordinates as LngLat)] as [string, string]] : [])]} />{copy && <Button className="mt-3" onClick={() => onCopy(copy)}><PencilRuler size={15} aria-hidden />Copy to my drawings to edit it</Button>}</InspectorSection>
        <InspectorSection title="Properties">{items.length ? <PropertyList items={items.slice(0, 80).map(([k, v]) => [k.slice(0, 60), String(typeof v === 'object' ? JSON.stringify(v) : v).slice(0, 300)])} /> : <p className="type-body text-ink-2">This feature has none.</p>}</InspectorSection>
      </Inspector>
    );
  }
  return <Inspector title="Nothing selected"><InspectorSection><p className="type-body text-ink-2">Choose a station, zone, drawing or feature, or click anywhere on the map to read its position.</p></InspectorSection></Inspector>;
}

function DrawingPanel({ d, onChange, onEdit, onCopy, onRemove }: { d: Drawing; onChange: (c: Partial<Drawing>) => void; onEdit: () => void; onCopy: () => void; onRemove: () => void }) {
  const [asking, setAsking] = useState(false);
  const closed = d.kind === 'area', each = d.kind === 'point' ? [] : sides(d.coordinates, closed), ring = closed ? [...d.coordinates, d.coordinates[0]] : d.coordinates;
  return (
    <Inspector title={d.name || 'Unnamed'} subtitle="Your drawing, saved in this browser">
      <InspectorSection><div className="space-y-3"><label className="type-metric block text-ink-2">Name<input value={d.name} maxLength={100} onChange={(e) => onChange({ name: e.target.value })} className={cn(CONTROL, 'mt-1 h-9')} /></label><SelectField label="Colour" value={d.color} onChange={(e) => onChange({ color: e.target.value as LayerColor })}>{Object.entries(LAYER_COLORS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField><TextArea label="Notes" rows={2} maxLength={2000} value={d.notes} onChange={(e) => onChange({ notes: e.target.value })} className="[&_textarea]:min-h-16" /></div></InspectorSection>
      <InspectorSection><PropertyList items={[[d.kind === 'area' ? 'Size' : d.kind === 'line' ? 'Length' : 'Position', measure(d.kind, d.coordinates)], ...(d.kind === 'point' ? [['Degrees', formatDms(d.coordinates[0])] as [string, string]] : [['Points', d.coordinates.length] as [string, number]])]} />
        {closed && d.coordinates.length <= 500 && crossesItself(d.coordinates) && <p className="type-meta mt-2 text-warn">Its sides cross, so the size has no meaning. Edit the shape.</p>}
        <div className="mt-3 flex flex-wrap gap-2"><Button onClick={onEdit}><PencilRuler size={15} aria-hidden />Edit shape</Button><Button onClick={onCopy}><Copy size={15} aria-hidden />Duplicate</Button><Button onClick={() => downloadText(fileName(d.name || 'Drawing', 'geojson'), JSON.stringify(toFeature(d), null, 2), 'application/geo+json')}><Download size={15} aria-hidden />Export</Button></div></InspectorSection>
      {each.length > 0 && <InspectorSection title="Sides"><ol className="max-h-56 divide-y divide-line overflow-y-auto">{each.slice(0, 200).map((m, i) => <li key={i} className="type-meta flex justify-between py-1 text-ink"><span className="text-ink-2">{i + 1} to {closed && i === each.length - 1 ? 1 : i + 2}</span><span>{formatDistance(m)}</span><span className="w-14 text-right text-ink-2">{bearing(ring[i], ring[i + 1]).toFixed(1)}°</span></li>)}</ol><p className="type-caption mt-2 text-ink-2">Length, and direction clockwise from true north. Distances follow the WGS 84 ellipsoid (Vincenty, 1975).</p></InspectorSection>}
      <InspectorSection>{asking ? <div className="space-y-2"><p className="type-body text-ink">Remove this drawing? This cannot be undone.</p><div className="flex gap-2"><Button variant="danger" onClick={onRemove}>Remove drawing</Button><Button onClick={() => setAsking(false)}>Keep it</Button></div></div> : <Button variant="danger" onClick={() => setAsking(true)}><Trash2 size={15} aria-hidden />Remove</Button>}</InspectorSection>
    </Inspector>
  );
}
