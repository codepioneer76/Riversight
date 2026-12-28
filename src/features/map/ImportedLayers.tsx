'use client';
import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { GeoJSON, Pane } from 'react-leaflet';
import { CANVAS_POINTS, classColor, classOf, featureName, type MapLayer } from '@/lib/geo/layers';
import { useTheme } from '@/theme/useTheme';
import type { MapSelection } from './MapView';

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

interface Props { layers: MapLayer[]; selection: MapSelection | null; onSelect: (s: MapSelection) => void }

/** Layers from files, in the order of the list. Very large ones are painted beneath the other shapes, so those can still be clicked. */
export default function ImportedLayers({ layers, selection, onSelect }: Props) {
  const shown = layers.filter((l) => l.visible), small = shown.filter((l) => l.points <= CANVAS_POINTS), large = shown.filter((l) => l.points > CANVAS_POINTS);
  const refs = useRef(new Map<string, L.GeoJSON>());
  const order = shown.map((l) => l.id).join();
  // Leaflet draws in the order of adding, so after a change the layers are lifted one by one.
  useEffect(() => { for (const id of order.split(',')) refs.current.get(id)?.bringToFront(); }, [order]);
  const keep = (id: string) => (l: L.GeoJSON | null) => { if (l) refs.current.set(id, l); else refs.current.delete(id); };
  const picked = selection?.type === 'feature' ? shown.find((l) => l.id === selection.layerId)?.data.features[selection.index] : undefined;
  return (
    <>
      <Pane name="large-layers" style={{ zIndex: 390 }}>{large.map((l) => <One key={l.id} layer={l} pane="large-layers" onSelect={onSelect} keep={keep(l.id)} />)}</Pane>
      <Pane name="small-layers" style={{ zIndex: 410 }}>{small.map((l) => <One key={l.id} layer={l} pane="small-layers" onSelect={onSelect} keep={keep(l.id)} />)}</Pane>
      {picked && selection?.type === 'feature' && <Pane name="picked-feature" style={{ zIndex: 460 }}><GeoJSON key={`${selection.layerId}:${selection.index}`} data={picked} interactive={false} style={{ color: 'var(--rs-accent)', weight: 5, fillOpacity: 0.2 }} pointToLayer={(_, at) => L.circleMarker(at, { radius: 10 })} /></Pane>}
    </>
  );
}

function One({ layer, pane, onSelect, keep }: { layer: MapLayer; pane: string; onSelect: Props['onSelect']; keep: (l: L.GeoJSON | null) => void }) {
  const { resolved: theme } = useTheme(), { style: s, label, points } = layer, canvas = points > CANVAS_POINTS;
  // A canvas cannot read the theme's variables, so it gets the colour they stand for now.
  const paint = useMemo(() => { const css = canvas && theme ? getComputedStyle(document.documentElement) : null; return (token: string) => css?.getPropertyValue(`--rs-${token}`).trim() || `var(--rs-${token})`; }, [canvas, theme]);
  const renderer = useMemo(() => (canvas ? L.canvas({ pane, padding: 0.3, tolerance: 4 }) : undefined), [canvas, pane]);
  const plain = { color: paint(s.color), weight: s.weight, opacity: s.opacity, fillOpacity: s.fill * s.opacity, dashArray: s.dashed ? '7 5' : undefined };
  // Areas coloured by value need a strong fill and only a hairline, or their borders would hide the colour.
  const style = (f?: GeoJSON.Feature) => { const k = s.by && f ? classOf(s.by, f) : null; if (!s.by) return plain; if (k === null) return { ...plain, color: paint('unavailable') }; const c = paint(classColor(k, s.by.limits.length)); return f!.geometry.type.endsWith('Polygon') ? { ...plain, color: c, weight: 0.5, fillOpacity: Math.max(s.fill, 0.75) * s.opacity } : { ...plain, color: c, fillOpacity: 0.9 * s.opacity }; };
  const options = { renderer } as unknown as object;
  return (
    <GeoJSON ref={keep} key={`${label}:${canvas}`} data={layer.data} style={style} {...options}
      pointToLayer={(f, at) => L.circleMarker(at, { ...style(f), radius: 6, renderer })}
      onEachFeature={(f, shape) => {
        const index = layer.data.features.indexOf(f);
        shape.on('click', (e: L.LeafletMouseEvent) => { onSelect({ type: 'feature', layerId: layer.id, index }); L.DomEvent.stopPropagation(e); });
        if (label && !canvas) shape.bindTooltip(escape(featureName(layer, f, index)), { sticky: true });
      }} />
  );
}
