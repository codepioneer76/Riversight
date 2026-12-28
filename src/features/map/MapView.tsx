'use client';
import { useState, type ReactNode } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CircleMarker, MapContainer, Marker, Pane, Polygon, Polyline, ScaleControl, Tooltip, useMapEvents } from 'react-leaflet';
import { OSM_CREDIT, mapConfig } from '@/config/siteConfig';
import { RIVER_CENTRELINE, sedimentZones } from '@/data/riverGeoJSON';
import { formatLatLng, nearestOnPath, type LngLat } from '@/lib/geo/geodesy';
import type { MapLayer } from '@/lib/geo/layers';
import type { ThresholdState } from '@/lib/thresholds/evaluate';
import type { Station } from '@/types/station';
import { BaseLayer, FitToPane } from './BaseLayer';
import ImportedLayers from './ImportedLayers';
import { savedView, saveView, useMapPreferences } from './mapStore';
import ShapeEditor, { type ShapeEdit } from './ShapeEditor';

export type MapSelection = { type: 'station' | 'zone' | 'drawing'; id: string } | { type: 'place'; at: LngLat } | { type: 'feature'; layerId: string; index: number };

interface MapViewProps {
  stations: Station[];
  states: Record<string, ThresholdState>;
  /** Short text beside each station, such as its latest value. */
  labels?: Record<string, string>;
  selection: MapSelection | null;
  onSelect: (s: MapSelection) => void;
  imported?: MapLayer[];
  /** While drawing, clicks add points instead of selecting. */
  draft?: { kind: 'line' | 'area'; points: LngLat[]; onPoint: (p: LngLat) => void } | null;
  /** A drawing whose points are being moved. It replaces the saved one on the map. */
  editing?: (ShapeEdit & { id: string }) | null;
  /** Opens where the map was left, and remembers where it is moved to. */
  keepPlace?: boolean;
  children?: ReactNode;
}

const NONE: MapLayer[] = [];
const ll = ([lng, lat]: LngLat): [number, number] => [lat, lng];
export const ZONE_COLOR = { critical: 'var(--rs-crit)', high: 'var(--rs-warn)', moderate: 'var(--rs-info)', low: 'var(--rs-ok)' };

/** Each state has its own shape, so it reads without colour. */
const MARK: Record<ThresholdState, [color: string, shape: string]> = {
  normal: ['ok', '<circle cx="14" cy="14" r="4.5"/>'],
  warning: ['warn', '<path d="M14 8.2 19.6 18H8.4Z"/>'],
  critical: ['crit', '<rect x="9.4" y="9.4" width="9.2" height="9.2"/>'],
  unknown: ['unavailable', '<rect x="8.5" y="12.7" width="11" height="2.6"/>'],
  unset: ['info', '<path d="M14 8.5 19.5 14 14 19.5 8.5 14Z"/>'],
};
const stationIcon = (state: ThresholdState, selected: boolean) => {
  const [color, shape] = MARK[state];
  return L.divIcon({
    className: '', iconSize: [28, 28], iconAnchor: [14, 14],
    html: `<svg width="28" height="28" viewBox="0 0 28 28" fill="var(--rs-${color})">${selected ? '<circle cx="14" cy="14" r="13" fill="none" stroke="var(--rs-ink)" stroke-width="2"/>' : ''}<circle cx="14" cy="14" r="10" fill="var(--rs-surface)" stroke="var(--rs-${color})" stroke-width="2"/>${shape}</svg>`,
  });
};

const WHOLE: L.FitBoundsOptions = { paddingTopLeft: [12, 52], paddingBottomRight: [12, 30] };

export default function MapView({ stations, states, labels, selection, onSelect, imported = NONE, draft, editing, keepPlace = false, children }: MapViewProps) {
  const { basemap, basemapOpacity, layers, drawings } = useMapPreferences();
  const drawing = Boolean(draft);
  const selected = (type: string, id: string) => selection?.type === type && 'id' in selection && selection.id === id;
  const click = (s: MapSelection) => ({ click: (e: L.LeafletMouseEvent) => { if (draft) draft.onPoint([e.latlng.lng, e.latlng.lat]); else onSelect(s); L.DomEvent.stopPropagation(e); } });
  // Read once: the map keeps its own place from then on.
  const [start] = useState(() => { const v = keepPlace ? savedView() : null; return v ? { center: ll(v.at), zoom: v.zoom } : { bounds: L.latLngBounds(RIVER_CENTRELINE.map(ll)), boundsOptions: WHOLE }; });

  return (
    <MapContainer {...start} minZoom={mapConfig.minZoom} maxZoom={mapConfig.maxZoom} zoomSnap={0.5} doubleClickZoom={false} style={{ height: '100%', width: '100%' }}>
      <BaseLayer id={basemap} opacity={basemapOpacity} grid={layers.grid} />
      <FitToPane />
      {keepPlace && <KeepPlace />}
      <Clicks onClick={(p) => (draft ? draft.onPoint(p) : onSelect({ type: 'place', at: p }))} drawing={drawing} />
      <ScaleControl position="bottomright" imperial={false} />
      {layers.river.visible && (
        <>
          <Polyline positions={RIVER_CENTRELINE.map(ll)} interactive={false} pathOptions={{ color: 'var(--rs-surface)', weight: 6, opacity: 0.75 * layers.river.opacity }} attribution={OSM_CREDIT} />
          <Polyline positions={RIVER_CENTRELINE.map(ll)} interactive={false} pathOptions={{ color: 'var(--rs-series-1)', weight: 3, opacity: layers.river.opacity }} />
        </>
      )}
      {layers.zones.visible && sedimentZones.map((z) => (
        <Polygon key={z.id} positions={z.ring.map(ll)} eventHandlers={click({ type: 'zone', id: z.id })} pathOptions={{ color: ZONE_COLOR[z.severity], fillColor: ZONE_COLOR[z.severity], weight: selected('zone', z.id) ? 3.5 : 1.75, dashArray: '5 4', fillOpacity: 0.16 * layers.zones.opacity, opacity: layers.zones.opacity }}><Tooltip sticky>{z.name} (sample)</Tooltip></Polygon>
      ))}
      {imported.length > 0 && <ImportedLayers layers={imported} selection={selection} onSelect={onSelect} />}
      <Pane name="drawings" style={{ zIndex: 450 }}>{layers.drawings.visible && drawings.filter((d) => d.id !== editing?.id).map((d) => {
        const style = { color: `var(--rs-${d.color})`, weight: selected('drawing', d.id) ? 4 : 2.5, opacity: layers.drawings.opacity, fillOpacity: 0.14 * layers.drawings.opacity };
        const events = click({ type: 'drawing', id: d.id });
        const name = <Tooltip sticky>{d.name}</Tooltip>;
        if (d.kind === 'area') return <Polygon key={d.id} positions={d.coordinates.map(ll)} pathOptions={style} eventHandlers={events}>{name}</Polygon>;
        if (d.kind === 'line') return <Polyline key={d.id} positions={d.coordinates.map(ll)} pathOptions={style} eventHandlers={events}>{name}</Polyline>;
        return <CircleMarker key={d.id} center={ll(d.coordinates[0])} radius={7} pathOptions={style} eventHandlers={events}>{name}</CircleMarker>;
      })}</Pane>
      {editing && <ShapeEditor {...editing} />}
      {layers.stations.visible && stations.map((s) => (
        <Marker key={s.id} position={[s.latitude, s.longitude]} icon={stationIcon(states[s.id] ?? 'unknown', selected('station', s.id))} opacity={layers.stations.opacity} alt={s.name} title={s.name} eventHandlers={click({ type: 'station', id: s.id })}>
          {labels?.[s.id] && <Tooltip key={states[s.id]} permanent direction="right" offset={[13, 0]} className="station-value">{labels[s.id]}</Tooltip>}
        </Marker>
      ))}
      {selection?.type === 'place' && <CircleMarker center={ll(selection.at)} radius={6} interactive={false} pathOptions={{ color: 'var(--rs-ink)', weight: 2, fillOpacity: 0 }} />}
      {draft && draft.points.length > 0 && (
        <>
          {draft.kind === 'area' && draft.points.length > 2 ? <Polygon positions={draft.points.map(ll)} interactive={false} pathOptions={{ color: 'var(--rs-series-2)', weight: 2.5, dashArray: '6 4' }} /> : <Polyline positions={draft.points.map(ll)} interactive={false} pathOptions={{ color: 'var(--rs-series-2)', weight: 2.5, dashArray: '6 4' }} />}
          {draft.points.map((p, i) => <CircleMarker key={i} center={ll(p)} radius={4} interactive={false} pathOptions={{ color: 'var(--rs-series-2)', fillColor: 'var(--rs-surface)', fillOpacity: 1, weight: 2 }} />)}
        </>
      )}
      <CursorReadout />
      {children}
    </MapContainer>
  );
}

function Clicks({ onClick, drawing }: { onClick: (p: LngLat) => void; drawing: boolean }) {
  const map = useMapEvents({ click: (e) => { const at = e.latlng.wrap(); onClick([at.lng, at.lat]); }, dblclick: (e) => { if (!drawing) map.setZoomAround(e.latlng, map.getZoom() + 1); } });
  map.getContainer().classList.toggle('leaflet-crosshair', drawing);
  return null;
}

function CursorReadout() {
  const [at, setAt] = useState<LngLat | null>(null);
  useMapEvents({ mousemove: (e) => { const p = e.latlng.wrap(); setAt([p.lng, p.lat]); }, mouseout: () => setAt(null) });
  if (!at) return null;
  const near = nearestOnPath(RIVER_CENTRELINE, at);
  return (
    <p className="type-caption pointer-events-none absolute bottom-0 left-0 z-[1000] bg-chrome/95 px-2.5 py-1 text-ink-2 max-md:hidden">
      {formatLatLng(at)}{near.away < 3000 && `, river km ${(near.along / 1000).toFixed(1)}`}
    </p>
  );
}

function KeepPlace() {
  const map = useMapEvents({ moveend: () => { const c = map.getCenter().wrap(); saveView({ at: [c.lng, c.lat], zoom: map.getZoom() }); } });
  return null;
}
