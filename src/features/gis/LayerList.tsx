'use client';
import { ArrowDown, ArrowUp, Eye, EyeOff, Settings2 } from 'lucide-react';
import { CONTROL } from '@/components/ui/Field';
import { BASEMAPS } from '@/config/siteConfig';
import { changeLayer, layerCollection } from '@/data/layerStore';
import { LAYERS, useMapPreferences, type LayerId } from '@/features/map/mapStore';
import { cn } from '@/lib/cn';
import type { MapLayer } from '@/lib/geo/layers';

const ICON = 'grid size-7 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink disabled:opacity-30';

/** Background, built-in layers and the user's own layers. The list shows the topmost layer first, as map programs do. */
export default function LayerList({ layers: own, open, onOpen }: { layers: MapLayer[]; open: string | null; onOpen: (id: string) => void }) {
  const { basemap, basemapOpacity, layers, drawings, update, setLayer } = useMapPreferences();
  return (
    <section aria-label="Layers" className="flex-1 bg-surface lg:overflow-y-auto">
      <div className="border-b border-line p-3.5">
        <label className="type-metric block text-ink-2">Background map<select value={basemap} onChange={(e) => update({ basemap: e.target.value })} className={cn(CONTROL, 'mt-1 h-9')}>{BASEMAPS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select></label>
        <Opacity label="Background strength" value={basemapOpacity} onChange={(v) => update({ basemapOpacity: v })} />
      </div>
      <h2 className="type-metric px-3.5 pb-1 pt-3 text-ink-2">Your layers, topmost first</h2>
      {own.length === 0 ? <p className="type-caption px-3.5 pb-3 text-ink-2">None yet. Add a GeoJSON, KML, shapefile or table of points.</p> : <ul className="divide-y divide-line border-b border-line">{own.toReversed().map((l, i) => (
        <li key={l.id} className={cn('flex items-center gap-0.5 py-1 pl-3.5 pr-1.5', open === l.id && 'bg-interactive')}>
          <LayerToggle name={l.name} swatch={l.style.by ? 'depth-4' : l.style.color} visible={l.visible} onToggle={() => void changeLayer(l.id, { visible: !l.visible })} />
          <button type="button" aria-label={`Move ${l.name} up`} disabled={i === 0} onClick={() => void layerCollection.move(l.id, 1)} className={ICON}><ArrowUp size={14} /></button>
          <button type="button" aria-label={`Move ${l.name} down`} disabled={i === own.length - 1} onClick={() => void layerCollection.move(l.id, -1)} className={ICON}><ArrowDown size={14} /></button>
          <button type="button" aria-label={`Open ${l.name}`} aria-pressed={open === l.id} onClick={() => onOpen(l.id)} className={ICON}><Settings2 size={14} /></button>
        </li>))}</ul>}
      <h2 className="type-metric px-3.5 pb-1 pt-3 text-ink-2">Built-in layers</h2>
      <ul className="divide-y divide-line">{(Object.keys(LAYERS) as LayerId[]).map((id) => (
        <li key={id} className="px-3.5 py-2">
          <LayerToggle name={id === 'drawings' ? `${LAYERS[id]} (${drawings.length})` : LAYERS[id]} visible={layers[id].visible} onToggle={() => setLayer(id, { visible: !layers[id].visible })} />
          {layers[id].visible && id !== 'values' && <Opacity label={`${LAYERS[id]} strength`} value={layers[id].opacity} onChange={(opacity) => setLayer(id, { opacity })} />}
        </li>))}</ul>
    </section>
  );
}

function LayerToggle({ name, visible, onToggle, swatch }: { name: string; visible: boolean; onToggle: () => void; swatch?: string }) {
  const Icon = visible ? Eye : EyeOff;
  return <button type="button" aria-pressed={visible} onClick={onToggle} className={cn('type-td flex min-w-0 flex-1 items-center gap-2.5 text-left', visible ? 'text-ink' : 'text-ink-muted')}><Icon size={15} aria-hidden className="shrink-0" />{swatch && <span aria-hidden className="size-2.5 shrink-0" style={{ background: `var(--rs-${swatch})` }} />}<span className="min-w-0 [overflow-wrap:anywhere]">{name}</span></button>;
}
const Opacity = ({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) =>
  <input type="range" aria-label={label} title={`${label}: ${Math.round(value * 100)}%`} min={0.1} max={1} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 h-4 w-full" />;
