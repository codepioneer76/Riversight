'use client';
import { useMemo } from 'react';
import L from 'leaflet';
import { Marker, Polygon, Polyline } from 'react-leaflet';
import type { LngLat } from '@/lib/geo/geodesy';
import { LEAST } from './mapStore';

export interface ShapeEdit { kind: 'point' | 'line' | 'area'; points: LngLat[]; active: number | null; onChange: (p: LngLat[], active: number | null) => void; onPick: (i: number) => void }
const ll = ([lng, lat]: LngLat): [number, number] => [lat, lng];
const dot = (size: number, look: string) => L.divIcon({ className: '', iconSize: [28, 28], iconAnchor: [14, 14], html: `<span style="display:block;width:${size}px;height:${size}px;margin:${(28 - size) / 2}px;border-radius:50%;${look}"></span>` });
const FULL = 'background:var(--rs-surface);border:2.5px solid var(--rs-accent)', ACTIVE = 'background:var(--rs-accent);border:2.5px solid var(--rs-ink)', HALF = 'background:var(--rs-surface);border:1.5px dashed var(--rs-accent);opacity:.8';

/** A shape whose points can be dragged. A dot halfway along a side becomes a new point when it is dragged or chosen. */
export default function ShapeEditor({ kind, points, active, onChange, onPick }: ShapeEdit) {
  const icons = useMemo(() => ({ full: dot(13, FULL), active: dot(15, ACTIVE), half: dot(10, HALF) }), []);
  const style = { color: 'var(--rs-accent)', weight: 3, dashArray: '6 4', fillOpacity: 0.1 };
  const at = (e: L.LeafletEvent): LngLat => { const p = (e.target as L.Marker).getLatLng().wrap(); return [p.lng, p.lat]; };
  const halves = kind === 'point' ? [] : (kind === 'area' ? [...points, points[0]] : points).slice(1).map((q, i): [number, LngLat] => [i + 1, [(points[i][0] + q[0]) / 2, (points[i][1] + q[1]) / 2]]);
  const insert = (i: number, p: LngLat) => onChange([...points.slice(0, i), p, ...points.slice(i)], i);
  return (
    <>
      {kind === 'area' ? <Polygon positions={points.map(ll)} interactive={false} pathOptions={style} /> : kind === 'line' ? <Polyline positions={points.map(ll)} interactive={false} pathOptions={{ ...style, fill: false }} /> : null}
      {points.length <= 300 && halves.map(([i, p]) => <Marker key={`h${i}:${p.join()}`} position={ll(p)} icon={icons.half} draggable keyboard={false} title="Drag to add a point" eventHandlers={{ dragend: (e) => insert(i, at(e)), click: (e) => { insert(i, p); L.DomEvent.stopPropagation(e); } }} />)}
      {points.map((p, i) => <Marker key={`v${i}:${p.join()}`} position={ll(p)} icon={active === i ? icons.active : icons.full} draggable zIndexOffset={500} title={`Point ${i + 1} of ${points.length}`} alt={`Point ${i + 1}`}
        eventHandlers={{ dragend: (e) => onChange(points.map((q, k) => (k === i ? at(e) : q)), i), click: (e) => { onPick(i); L.DomEvent.stopPropagation(e); }, contextmenu: (e) => { L.DomEvent.stop(e); if (points.length > LEAST[kind]) onChange(points.filter((_, k) => k !== i), null); } }} />)}
    </>
  );
}
