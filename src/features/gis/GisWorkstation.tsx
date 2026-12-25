'use client';
import { useEffect, useRef, useState } from 'react';
import { Crosshair, Download, Eye, EyeOff, MapPin, MousePointer2, PenLine, Pentagon, Redo2, Table2, Trash2, Undo2, Upload } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useMap } from 'react-leaflet';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import Split, { ResizeHandle, usePaneSize } from '@/components/ui/Split';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { ThresholdStatus } from '@/components/ui/Status';
import { BASEMAPS } from '@/config/siteConfig';
import type { Station } from '@/types/station';
import { RIVER_CENTRELINE, riverRouteGeoJSON, sedimentZones } from '@/data/riverGeoJSON';
import StationInspector from '@/features/command/StationInspector';
import { MapView } from '@/features/map/MapFrame';
import MapKey from '@/features/map/MapKey';
import type { ImportedLayer, MapSelection } from '@/features/map/MapView';
import { LAYERS, MAX_DRAWINGS, useMapPreferences, type Drawing, type LayerId } from '@/features/map/mapStore';
import { useTelemetryState } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { downloadText } from '@/lib/download';
import { formatArea, formatDistance, formatLatLng, nearestOnPath, parseLatLng, pathLength, polygonArea, type LngLat } from '@/lib/geo/geodesy';
import { readGeoJSON } from '@/lib/geo/geojson';
import { allStationStates, stationLabels } from '@/lib/stationState';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';

type Tool = 'select' | 'line' | 'area';
const TOOLS: Array<{ id: Tool; label: string; icon: React.ElementType }> = [{ id: 'select', label: 'Select', icon: MousePointer2 }, { id: 'line', label: 'Measure distance', icon: PenLine }, { id: 'area', label: 'Measure area', icon: Pentagon }];

const toFeature = (d: Drawing): GeoJSON.Feature => ({
  type: 'Feature', properties: { name: d.name },
  geometry: d.kind === 'point' ? { type: 'Point', coordinates: d.coordinates[0] } : d.kind === 'line' ? { type: 'LineString', coordinates: d.coordinates } : { type: 'Polygon', coordinates: [[...d.coordinates, d.coordinates[0]]] },
});
const measure = (kind: Drawing['kind'], p: LngLat[]) => kind === 'area' ? `${formatArea(polygonArea(p))}, perimeter ${formatDistance(pathLength([...p, p[0]]))}` : kind === 'line' ? formatDistance(pathLength(p)) : formatLatLng(p[0]);

export default function GisWorkstation() {
  const prefs = useMapPreferences();
  const { layers, drawings, update, setLayer } = prefs;
  const { history: all, confirmed, stations, metric } = useTelemetryState();
  const { stationId, update: updateWorkspace } = useWorkspace();
  const [tool, setTool] = useState<Tool>('select');
  const [points, setPoints] = useState<LngLat[]>([]);
  const [undone, setUndone] = useState<LngLat[]>([]);
  const [selection, setSelection] = useState<MapSelection | null>({ type: 'station', id: stationId });
  const [imported, setImported] = useState<ImportedLayer[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [target, setTarget] = useState<{ at: LngLat; n: number } | null>(null);
  const [table, setTable] = useState(false);
  const [place, setPlace] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const states = allStationStates(stations, confirmed, all);
  const least = tool === 'area' ? 3 : 2;

  // A link from search opens one drawing or zone. Drawings are known only after the browser's storage is read.
  const params = useSearchParams(), asked = params.toString();
  const [opened, setOpened] = useState('');
  if (asked !== opened) {
    const zone = sedimentZones.find((z) => z.id === params.get('zone')), drawing = drawings.find((d) => d.id === params.get('drawing'));
    if (zone || drawing || !asked) {
      setOpened(asked);
      if (zone) { setSelection({ type: 'zone', id: zone.id }); setTarget({ at: zone.ring[6], n: (target?.n ?? 0) + 1 }); }
      if (drawing) { setSelection({ type: 'drawing', id: drawing.id }); setTarget({ at: drawing.coordinates[0], n: (target?.n ?? 0) + 1 }); }
    }
  }

  const select = (s: MapSelection) => { setSelection(s); if (s.type === 'station') updateWorkspace({ stationId: s.id }); };
  const choose = (t: Tool) => { setTool(t); setPoints([]); setUndone([]); };
  const addPoint = (p: LngLat) => { setPoints((list) => [...list, p]); setUndone([]); };
  const save = (kind: Drawing['kind'], coordinates: LngLat[]) => {
    if (drawings.length >= MAX_DRAWINGS) return setMessage(`You can keep up to ${MAX_DRAWINGS} drawings. Remove one first.`);
    const d: Drawing = { id: crypto.randomUUID(), kind, coordinates, name: `${{ point: 'Point', line: 'Distance', area: 'Area' }[kind]} ${drawings.filter((x) => x.kind === kind).length + 1}` };
    update({ drawings: [...drawings, d] });
    setLayer('drawings', { visible: true });
    choose('select');
    setSelection({ type: 'drawing', id: d.id });
  };
  const go = (at: LngLat) => setTarget((t) => ({ at, n: (t?.n ?? 0) + 1 }));
  const submitPlace = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseLatLng(place);
    if (!p) return setMessage('Type latitude then longitude, for example 25.3065, 83.0125.');
    setMessage(null); setPlace(''); go(p);
    if (tool === 'select') setSelection({ type: 'place', at: p }); else addPoint(p);
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 2_000_000) return setMessage('The file is larger than 2 MB.');
    const r = readGeoJSON(await f.text());
    if (!r.ok) return setMessage(`${f.name} was not added. ${r.error}`);
    setImported((l) => [...l, { id: crypto.randomUUID(), name: f.name.slice(0, 80), visible: true, data: r.data }]);
    setMessage(`${f.name}: ${r.data.features.length} feature${r.data.features.length === 1 ? '' : 's'} added. Imported layers stay until you reload the page.`);
    const first = JSON.stringify(r.data.features[0].geometry).match(/-?\d+(\.\d+)?(e-?\d+)?/gi)!;
    go([Number(first[0]), Number(first[1])]);
  };
  const exportAll = () => downloadText('RIVERSIGHT map.geojson', JSON.stringify({
    type: 'FeatureCollection',
    features: [...riverRouteGeoJSON.features, ...stations.map((s) => ({ type: 'Feature', properties: { name: s.name, code: s.code, status: s.status, demonstration: true }, geometry: { type: 'Point', coordinates: [s.longitude, s.latitude] } })), ...drawings.map(toFeature)],
  }, null, 2), 'application/geo+json');

  return (
    <Workspace
      fill title="GIS studio"
      data={{ kind: 'simulated', text: 'Stations and zones are demonstrations. The river line is traced from OpenStreetMap.' }}
      toolbar={
        <>
          <div role="group" aria-label="Map tool" className="flex rounded-control border border-line-strong/60">
            {TOOLS.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={tool === id} title={label} onClick={() => choose(id)} className={cn('type-meta flex h-9 items-center gap-2 px-3 first:rounded-l-control last:rounded-r-control', tool === id ? 'bg-accent font-medium text-on-accent' : 'text-ink-2 hover:bg-interactive hover:text-ink')}><Icon size={15} aria-hidden /><span className="max-2xl:sr-only">{label}</span></button>)}
          </div>
          <form onSubmit={submitPlace} className="flex"><input aria-label="Latitude, longitude" placeholder="Go to 25.31, 83.01" value={place} onChange={(e) => setPlace(e.target.value)} className={cn(CONTROL, 'h-9 w-44 rounded-r-none')} /><button type="submit" aria-label={tool === 'select' ? 'Go to this place' : 'Add this point'} className="grid h-9 w-9 place-items-center rounded-r-control border border-l-0 border-line-strong text-ink-2 hover:bg-interactive hover:text-ink"><Crosshair size={16} /></button></form>
          <Button onClick={() => file.current?.click()}><Upload size={15} aria-hidden />Add GeoJSON</Button>
          <Button onClick={exportAll}><Download size={15} aria-hidden />Export</Button>
          <Button aria-pressed={table} onClick={() => setTable(!table)}><Table2 size={15} aria-hidden />Table</Button>
          <input ref={file} type="file" accept=".geojson,.json,application/geo+json,application/json" hidden aria-label="GeoJSON file" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </>
      }
    >
      {message && <div role="status" className="type-meta flex items-center justify-between gap-4 border-b border-line bg-raised px-4 py-2 text-ink">{message}<button type="button" className="text-accent underline underline-offset-2" onClick={() => setMessage(null)}>Dismiss</button></div>}
      <Split id="gis-layers" label="Width of the layer list" axis="x" sized="before" initial={236} min={190} max={420} className="[&>div:first-child]:max-lg:order-last" before={
        <section aria-label="Layers" className="flex-1 bg-surface lg:overflow-y-auto">
          <div className="border-b border-line p-3.5">
            <label className="type-metric block text-ink-2">Background map
              <select value={prefs.basemap} onChange={(e) => update({ basemap: e.target.value })} className={cn(CONTROL, 'mt-1 h-9')}>{BASEMAPS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select>
            </label>
            <Opacity label="Background strength" value={prefs.basemapOpacity} onChange={(basemapOpacity) => update({ basemapOpacity })} />
          </div>
          <ul className="divide-y divide-line">
            {(Object.keys(LAYERS) as LayerId[]).map((id) => (
              <li key={id} className="px-3.5 py-2">
                <LayerToggle name={id === 'drawings' ? `${LAYERS[id]} (${drawings.length})` : LAYERS[id]} visible={layers[id].visible} onToggle={() => setLayer(id, { visible: !layers[id].visible })} />
                {layers[id].visible && <Opacity label={`${LAYERS[id]} strength`} value={layers[id].opacity} onChange={(opacity) => setLayer(id, { opacity })} />}
              </li>
            ))}
            {imported.map((i) => (
              <li key={i.id} className="flex items-center gap-1 px-3.5 py-2">
                <LayerToggle name={i.name} visible={i.visible} onToggle={() => setImported((l) => l.map((x) => (x.id === i.id ? { ...x, visible: !x.visible } : x)))} />
                <button type="button" aria-label={`Remove ${i.name}`} onClick={() => setImported((l) => l.filter((x) => x.id !== i.id))} className="grid size-8 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-crit/10 hover:text-crit"><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        </section>
      } after={<Stack table={table && (
            <div className="min-h-0 flex-1 overflow-y-auto bg-surface max-lg:max-h-72">
              <Table inset caption="Map features" columns={[{ label: 'Feature' }, { label: 'Kind' }, { label: 'Size or position' }, { label: 'River km', numeric: true }, { label: 'State' }]}>
                {stations.map((s) => {
                  const at: LngLat = [s.longitude, s.latitude], near = nearestOnPath(RIVER_CENTRELINE, at);
                  return <tr key={s.id}><RowHead className="py-1.5"><PickButton onClick={() => { select({ type: 'station', id: s.id }); go(at); }}>{s.name}</PickButton></RowHead><Cell className="py-1.5">Station</Cell><Cell className="whitespace-nowrap py-1.5">{formatLatLng(at)}</Cell><Cell numeric className="py-1.5">{near.away < 1000 ? (near.along / 1000).toFixed(1) : 'Outside'}</Cell><Cell className="py-1.5"><ThresholdStatus state={states[s.id]} /></Cell></tr>;
                })}
                {sedimentZones.map((z) => <tr key={z.id}><RowHead className="py-1.5"><PickButton onClick={() => { select({ type: 'zone', id: z.id }); go(z.ring[6]); }}>{z.name}</PickButton></RowHead><Cell className="py-1.5">Sample zone</Cell><Cell className="py-1.5">{formatArea(polygonArea(z.ring))}</Cell><Cell numeric className="py-1.5">{z.fromKm} to {z.toKm}</Cell><Cell className="py-1.5">Sample</Cell></tr>)}
                {drawings.map((d) => <tr key={d.id}><RowHead className="py-1.5"><PickButton onClick={() => { select({ type: 'drawing', id: d.id }); go(d.coordinates[0]); }}>{d.name}</PickButton></RowHead><Cell className="py-1.5">Drawing</Cell><Cell className="py-1.5">{measure(d.kind, d.coordinates)}</Cell><Cell numeric className="py-1.5">{(nearestOnPath(RIVER_CENTRELINE, d.coordinates[0]).along / 1000).toFixed(1)}</Cell><Cell className="py-1.5">Saved</Cell></tr>)}
              </Table>
            </div>)}>
          <div className="relative isolate min-h-[420px] flex-1 lg:min-h-0">
            <MapView stations={stations} states={states} labels={layers.values.visible ? stationLabels(stations, all, metric) : undefined} selection={selection} onSelect={select} imported={imported} draft={tool === 'select' ? null : { kind: tool, points, onPoint: addPoint }}><FlyTo target={target} /></MapView>
            {tool !== 'select' && (
              <div className="absolute inset-x-3 top-3 z-[1100] mx-auto flex w-fit max-w-[calc(100%-6rem)] flex-wrap items-center gap-3 rounded-panel border border-line-strong bg-raised px-4 py-2 shadow-pop">
                <p className="type-td font-medium text-ink" aria-live="polite">{points.length >= least ? measure(tool, points) : `Click the map to add ${points.length === 0 ? 'the first point' : 'more points'}`}</p>
                <button type="button" aria-label="Remove last point" disabled={!points.length} onClick={() => { setUndone([points[points.length - 1], ...undone]); setPoints(points.slice(0, -1)); }} className="text-ink-2 disabled:opacity-40"><Undo2 size={16} /></button>
                <button type="button" aria-label="Restore point" disabled={!undone.length} onClick={() => { setPoints([...points, undone[0]]); setUndone(undone.slice(1)); }} className="text-ink-2 disabled:opacity-40"><Redo2 size={16} /></button>
                <Button variant="primary" className="h-8" disabled={points.length < least} onClick={() => save(tool, points)}>Save</Button>
                <Button className="h-8" onClick={() => choose('select')}>Cancel</Button>
              </div>
            )}
          </div>
          <MapKey />
        </Stack>} />
      <SelectionInspector stations={stations} selection={selection} drawings={drawings} onChange={(next) => update({ drawings: next })} onSavePoint={(p) => save('point', [p])} onClear={() => setSelection(null)} />
    </Workspace>
  );
}

/** The map, with the feature table below it when that is open. The map keeps its place in the tree, so opening the table does not reload it. */
function Stack({ table, children }: { table: React.ReactNode; children: React.ReactNode }) {
  const [size, onSize] = usePaneSize('gis-table', 240);
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface">
      {children}
      {table && <><ResizeHandle label="Height of the feature table" axis="y" sized="after" size={size} min={120} max={560} initial={240} onSize={onSize} /><div className="flex min-h-0 flex-col border-line max-lg:border-t lg:h-(--pane) lg:max-h-[70%] lg:shrink-0" style={{ '--pane': `${size}px` } as React.CSSProperties}>{table}</div></>}
    </div>
  );
}

const PickButton = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => <button type="button" onClick={onClick} className="text-left text-accent underline-offset-2 hover:underline">{children}</button>;

function LayerToggle({ name, visible, onToggle }: { name: string; visible: boolean; onToggle: () => void }) {
  const Icon = visible ? Eye : EyeOff;
  return <button type="button" aria-pressed={visible} onClick={onToggle} className={cn('type-td flex min-w-0 flex-1 items-center gap-2.5 text-left', visible ? 'text-ink' : 'text-ink-muted')}><Icon size={15} aria-hidden className="shrink-0" /><span className="min-w-0 [overflow-wrap:anywhere]">{name}</span></button>;
}
const Opacity = ({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) =>
  <input type="range" aria-label={label} title={`${label}: ${Math.round(value * 100)}%`} min={0.1} max={1} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 h-4 w-full" />;

function FlyTo({ target }: { target: { at: LngLat; n: number } | null }) {
  const map = useMap();
  useEffect(() => { if (target) map.setView([target.at[1], target.at[0]], Math.max(map.getZoom(), 13), { animate: false }); }, [map, target]);
  return null;
}

function SelectionInspector({ stations, selection: s, drawings, onChange, onSavePoint, onClear }: { stations: Station[]; selection: MapSelection | null; drawings: Drawing[]; onChange: (d: Drawing[]) => void; onSavePoint: (p: LngLat) => void; onClear: () => void }) {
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
  if (s?.type === 'drawing') {
    const d = drawings.find((x) => x.id === s.id);
    if (!d) return null;
    return (
      <Inspector title={d.name} subtitle="Your drawing, saved in this browser">
        <InspectorSection><label className="type-metric block text-ink-2">Name<input value={d.name} maxLength={100} onChange={(e) => onChange(drawings.map((x) => (x.id === d.id ? { ...x, name: e.target.value } : x)))} className={cn(CONTROL, 'mt-1 h-9')} /></label></InspectorSection>
        <InspectorSection><PropertyList items={[[d.kind === 'area' ? 'Size' : d.kind === 'line' ? 'Length' : 'Position', measure(d.kind, d.coordinates)], ['Points', d.coordinates.length]]} /><p className="type-caption mt-3 text-ink-2">Measured on a sphere, within about 0.5% of the true distance.</p></InspectorSection>
        <InspectorSection><div className="flex gap-2"><Button onClick={() => downloadText(`${d.name}.geojson`, JSON.stringify(toFeature(d), null, 2), 'application/geo+json')}><Download size={15} aria-hidden />Export</Button><Button variant="danger" onClick={() => { onChange(drawings.filter((x) => x.id !== d.id)); onClear(); }}><Trash2 size={15} aria-hidden />Remove</Button></div></InspectorSection>
      </Inspector>
    );
  }
  if (s?.type === 'place') {
    const near = nearestOnPath(RIVER_CENTRELINE, s.at);
    return (
      <Inspector title="Map position" subtitle={formatLatLng(s.at)}><InspectorSection>
        <PropertyList items={[['Nearest river distance', (near.along / 1000).toFixed(2), 'km'], ['From centreline', formatDistance(near.away)]]} />
        <Button className="mt-3" onClick={() => onSavePoint(s.at)}><MapPin size={15} aria-hidden />Save this point</Button>
      </InspectorSection></Inspector>
    );
  }
  if (s?.type === 'feature') {
    const items = Object.entries(s.properties).slice(0, 40);
    return <Inspector title="Imported feature" subtitle={s.layer}><InspectorSection>{items.length ? <PropertyList items={items.map(([k, v]) => [k.slice(0, 60), String(typeof v === 'object' ? JSON.stringify(v) : v).slice(0, 200)])} /> : <p className="type-body text-ink-2">This feature has no attributes.</p>}</InspectorSection></Inspector>;
  }
  return <Inspector title="Nothing selected"><InspectorSection><p className="type-body text-ink-2">Choose a station, zone or drawing, or click anywhere on the map to read its position.</p></InspectorSection></Inspector>;
}
