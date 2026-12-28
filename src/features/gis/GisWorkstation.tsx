'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChartLine, Combine, Crosshair, Download, Maximize, MousePointer2, PenLine, Pentagon, Redo2, Table2, Trash2, Undo2, Upload } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useMap } from 'react-leaflet';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import Split, { ResizeHandle, usePaneSize } from '@/components/ui/Split';
import { ThresholdStatus } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { useLayers } from '@/data/layerStore';
import { RIVER_CENTRELINE, riverRouteGeoJSON, sedimentZones } from '@/data/riverGeoJSON';
import { MapView } from '@/features/map/MapFrame';
import MapKey from '@/features/map/MapKey';
import type { MapSelection } from '@/features/map/MapView';
import { LEAST, MAX_DRAWINGS, MAX_VERTICES, useMapPreferences, type Drawing } from '@/features/map/mapStore';
import { useDataLabel, useTelemetryState } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { downloadText } from '@/lib/download';
import { distance, formatArea, formatDistance, formatLatLng, nearestOnPath, parseLatLng, polygonArea, type LngLat } from '@/lib/geo/geodesy';
import { bearing, boundsOf, crossesItself, type MapLayer } from '@/lib/geo/layers';
import { allStationStates, stationLabels } from '@/lib/stationState';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';
import AddLayer, { LAYER_FILES, openFiles, type Waiting } from './AddLayer';
import AnalysePanel from './AnalysePanel';
import LayerList from './LayerList';
import LayerPanel from './LayerPanel';
import SelectionPanel from './SelectionPanel';
import { measure, toFeature } from './shapes';
import StationChart from './StationChart';

type Tool = 'select' | 'line' | 'area';
const TOOLS: Array<{ id: Tool; label: string; icon: React.ElementType }> = [{ id: 'select', label: 'Select', icon: MousePointer2 }, { id: 'line', label: 'Measure distance', icon: PenLine }, { id: 'area', label: 'Measure area', icon: Pentagon }];
const NAMES = { point: 'Point', line: 'Distance', area: 'Area' } as const;
/** Where the map should look. `n` grows with each request, so asking for the same place twice works. */
interface Target { bounds: [number, number, number, number]; n: number }
const WHOLE_RIVER = [0, 1].flatMap((side) => [0, 1].map((axis) => Math[side ? 'max' : 'min'](...RIVER_CENTRELINE.map((p) => p[axis])))) as Target['bounds'];
interface Edit { id: string; kind: Drawing['kind']; past: LngLat[][]; at: number; active: number | null }

export default function GisWorkstation() {
  const { layers, drawings, update, setLayer } = useMapPreferences();
  const own = useLayers();
  const { history: all, confirmed, stations, allStations, metric, rules, mode } = useTelemetryState();
  const label = useDataLabel('Readings and zones are simulated. The river line is traced from OpenStreetMap.');
  const { stationId, update: updateWorkspace } = useWorkspace();
  const [tool, setTool] = useState<Tool>('select');
  const [points, setPoints] = useState<LngLat[]>([]), [undone, setUndone] = useState<LngLat[]>([]);
  const [selection, setSelection] = useState<MapSelection | null>({ type: 'station', id: stationId });
  const [layerId, setLayerId] = useState<string | null>(null);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [below, setBelow] = useState<'table' | 'chart' | null>(null);
  const [place, setPlace] = useState(''), [words, setWords] = useState('');
  const [waiting, setWaiting] = useState<(Waiting & { n: number }) | null>(null), [analysing, setAnalysing] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const reporting = useMemo(() => new Set(stations.map((s) => s.id)), [stations]);
  const states = useMemo(() => ({ ...Object.fromEntries(allStations.map((s) => [s.id, 'unknown' as const])), ...allStationStates(stations, confirmed, all, rules) }), [allStations, stations, confirmed, all, rules]);
  const least = tool === 'area' ? 3 : 2, shape = edit ? edit.past[edit.at] : null, layer = own.find((l) => l.id === layerId);

  const look = (b: Target['bounds']) => setTarget((t) => ({ bounds: b, n: (t?.n ?? 0) + 1 }));
  const go = ([x, y]: LngLat) => look([x, y, x, y]);
  // A link from search or the data studio opens one drawing, zone or layer. Drawings and layers are known only after the browser's storage is read.
  const params = useSearchParams(), asked = params.toString();
  const [opened, setOpened] = useState('');
  if (asked !== opened) {
    const zone = sedimentZones.find((z) => z.id === params.get('zone')), drawing = drawings.find((d) => d.id === params.get('drawing')), wanted = own.find((l) => l.id === params.get('layer'));
    if (zone || drawing || wanted || !asked) {
      setOpened(asked);
      const next = (b: Target['bounds']) => setTarget({ bounds: b, n: (target?.n ?? 0) + 1 });
      if (zone) { setLayerId(null); setSelection({ type: 'zone', id: zone.id }); next([...zone.ring[6], ...zone.ring[6]]); }
      if (drawing) { setLayerId(null); setSelection({ type: 'drawing', id: drawing.id }); next(boundsOf([toFeature(drawing)])); }
      if (wanted) { setSelection(null); setLayerId(wanted.id); next(boundsOf(wanted.data.features)); }
    }
  }

  const select = (s: MapSelection) => { if (edit) return; setLayerId(null); setAnalysing(false); setSelection(s); if (s.type === 'station') updateWorkspace({ stationId: s.id }); };
  const choose = (t: Tool) => { setTool(t); setPoints([]); setUndone([]); setEdit(null); };
  const addPoint = (p: LngLat) => { if (points.length >= MAX_VERTICES) return setMessage(`A drawing can have up to ${MAX_VERTICES} points.`); setPoints((list) => [...list, p]); setUndone([]); };
  const add = (d: Pick<Drawing, 'name' | 'kind' | 'coordinates'>) => {
    if (drawings.length >= MAX_DRAWINGS) return setMessage(`You can keep up to ${MAX_DRAWINGS} drawings. Remove one first.`);
    if (d.coordinates.length > MAX_VERTICES) return setMessage(`This shape has ${d.coordinates.length} points. A drawing can have up to ${MAX_VERTICES}.`);
    const id = crypto.randomUUID();
    update({ drawings: [...drawings, { ...d, id, notes: '', color: 'series-2' }] });
    setLayer('drawings', { visible: true });
    choose('select'); setLayerId(null); setSelection({ type: 'drawing', id }); setMessage(null);
  };
  const save = (kind: Drawing['kind'], coordinates: LngLat[]) => add({ kind, coordinates, name: `${NAMES[kind]} ${drawings.filter((x) => x.kind === kind).length + 1}` });
  const reshape = (p: LngLat[], active: number | null) => setEdit((e) => e && { ...e, past: [...e.past.slice(0, e.at + 1), p].slice(-200), at: Math.min(e.at + 1, 199), active });
  const keepShape = () => { if (!edit || !shape) return; update({ drawings: drawings.map((d) => (d.id === edit.id ? { ...d, coordinates: shape } : d)) }); setEdit(null); };
  const submitPlace = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseLatLng(place);
    if (!p) return setMessage('Type latitude then longitude, for example 25.3065, 83.0125.');
    setMessage(null); setPlace(''); go(p);
    if (edit && shape && edit.active !== null) reshape(shape.map((q, i) => (i === edit.active ? p : q)), edit.active);
    else if (tool === 'select') select({ type: 'place', at: p }); else addPoint(p);
  };
  const show = (l: MapLayer, said: string) => { setMessage(said); setWaiting(null); setAnalysing(false); setSelection(null); setLayerId(l.id); look(boundsOf(l.data.features)); };
  const added = (l: MapLayer, warning: string | null) => show(l, warning ?? `${l.name}: ${l.data.features.length} feature${l.data.features.length === 1 ? '' : 's'} added and saved in this browser.`);
  const onFiles = async (files: File[]) => {
    if (files.length === 0) return;
    const r = await openFiles(files);
    if ('error' in r) return setMessage(r.error);
    if ('waiting' in r) { setMessage(null); setWaiting({ ...r.waiting, n: Date.now() }); setAnalysing(false); return; }
    added(r.layer, r.warning);
  };
  const exportAll = () => downloadText('RIVERSIGHT map.geojson', JSON.stringify({
    type: 'FeatureCollection',
    features: [...riverRouteGeoJSON.features, ...allStations.map((s) => ({ type: 'Feature', properties: { name: s.name, code: s.code, status: s.status, demonstration: !s.own }, geometry: { type: 'Point', coordinates: [s.longitude, s.latitude] } })), ...drawings.map(toFeature), ...own.filter((l) => l.visible).flatMap((l) => l.data.features.map((f) => ({ ...f, properties: { ...f.properties, layer: l.name } })))],
  }, null, 2), 'application/geo+json');
  useEffect(() => {
    if (!edit) return;
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); setEdit((x) => x && { ...x, at: Math.min(x.past.length - 1, Math.max(0, x.at + (e.shiftKey ? 1 : -1))), active: null }); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [edit]);

  const match = (...t: string[]) => t.join(' ').toLowerCase().includes(words.trim().toLowerCase());
  const last = points[points.length - 1], lastSide = points.length > 1 ? `, last side ${formatDistance(distance(points[points.length - 2], last))} at ${bearing(points[points.length - 2], last).toFixed(0)}°` : '';
  return (
    <Workspace
      fill title="GIS studio" data={label}
      toolbar={
        <>
          <div role="group" aria-label="Map tool" className="flex rounded-control border border-line-strong/60">
            {TOOLS.map(({ id, label: name, icon: Icon }) => <button key={id} type="button" aria-pressed={tool === id} title={name} onClick={() => choose(id)} className={cn('type-meta flex h-9 items-center gap-2 px-3 first:rounded-l-control last:rounded-r-control', tool === id ? 'bg-accent font-medium text-on-accent' : 'text-ink-2 hover:bg-interactive hover:text-ink')}><Icon size={15} aria-hidden /><span className="max-2xl:sr-only">{name}</span></button>)}
          </div>
          <form onSubmit={submitPlace} className="flex"><input aria-label="Latitude, longitude" placeholder={edit && edit.active !== null ? `Point ${edit.active + 1}: lat, long` : 'Go to 25.31, 83.01'} value={place} onChange={(e) => setPlace(e.target.value)} className={cn(CONTROL, 'h-9 w-44 rounded-r-none')} /><button type="submit" aria-label={edit && edit.active !== null ? 'Move the chosen point here' : tool === 'select' ? 'Go to this place' : 'Add this point'} className="grid h-9 w-9 place-items-center rounded-r-control border border-l-0 border-line-strong text-ink-2 hover:bg-interactive hover:text-ink"><Crosshair size={16} /></button></form>
          <Button onClick={() => look(WHOLE_RIVER)} title="Show the whole river" aria-label="Show the whole river"><Maximize size={15} aria-hidden /></Button>
          <Button onClick={() => file.current?.click()}><Upload size={15} aria-hidden />Add layer</Button>
          <Button aria-pressed={analysing} onClick={() => { setAnalysing(!analysing); setWaiting(null); }}><Combine size={15} aria-hidden />Work out</Button>
          <Button onClick={exportAll}><Download size={15} aria-hidden />Export</Button>
          <Button aria-pressed={below === 'table'} title="Table" onClick={() => setBelow(below === 'table' ? null : 'table')}><Table2 size={15} aria-hidden /><span className="max-2xl:sr-only">Table</span></Button>
          <Button aria-pressed={below === 'chart'} title="Chart" onClick={() => setBelow(below === 'chart' ? null : 'chart')}><ChartLine size={15} aria-hidden /><span className="max-2xl:sr-only">Chart</span></Button>
          <input ref={file} type="file" accept={LAYER_FILES} multiple hidden aria-label="Map file" onChange={(e) => { void onFiles([...(e.target.files ?? [])]); e.target.value = ''; }} />
        </>
      }
    >
      {message && <div role="status" className="type-meta flex items-center justify-between gap-4 border-b border-line bg-raised px-4 py-2 text-ink">{message}<button type="button" className="text-accent underline underline-offset-2" onClick={() => setMessage(null)}>Dismiss</button></div>}
      <Split id="gis-layers" label="Width of the layer list" axis="x" sized="before" initial={250} min={200} max={420} className="[&>div:first-child]:max-lg:order-last"
        before={<LayerList layers={own} open={layerId} onOpen={(id) => { setLayerId(layerId === id ? null : id); setSelection(null); setAnalysing(false); setWaiting(null); }} />}
        after={<Stack panel={below === 'chart' ? <StationChart station={allStations.find((s) => s.id === stationId)} /> : below === 'table' && (
            <div className="min-h-0 flex-1 overflow-y-auto bg-surface max-lg:max-h-72">
              <div className="flex items-center gap-3 border-b border-line px-4 py-1.5"><input type="search" aria-label="Filter the table" placeholder="Filter by name or kind" value={words} onChange={(e) => setWords(e.target.value)} className={cn(CONTROL, 'h-8 max-w-64')} /><span className="type-caption text-ink-2">Features of your own layers are listed in each layer’s panel.</span></div>
              <Table inset caption="Map features" columns={[{ label: 'Feature' }, { label: 'Kind' }, { label: 'Size or position' }, { label: 'River km', numeric: true }, { label: 'State' }]}>
                {allStations.filter((s) => match(s.name, s.code, 'station')).map((s) => {
                  const at: LngLat = [s.longitude, s.latitude], near = nearestOnPath(RIVER_CENTRELINE, at);
                  return <tr key={s.id}><RowHead className="py-1.5"><PickButton onClick={() => { select({ type: 'station', id: s.id }); go(at); }}>{s.name}</PickButton></RowHead><Cell className="py-1.5">{s.own ? 'Your station' : 'Station'}</Cell><Cell className="whitespace-nowrap py-1.5">{formatLatLng(at)}</Cell><Cell numeric className="py-1.5">{near.away < 1000 ? (near.along / 1000).toFixed(1) : 'Outside'}</Cell><Cell className="py-1.5">{reporting.has(s.id) ? <ThresholdStatus state={states[s.id]} /> : mode === 'data' ? 'No data linked' : 'Not simulated'}</Cell></tr>;
                })}
                {sedimentZones.filter((z) => match(z.name, 'sample zone')).map((z) => <tr key={z.id}><RowHead className="py-1.5"><PickButton onClick={() => { select({ type: 'zone', id: z.id }); go(z.ring[6]); }}>{z.name}</PickButton></RowHead><Cell className="py-1.5">Sample zone</Cell><Cell className="py-1.5">{formatArea(polygonArea(z.ring))}</Cell><Cell numeric className="py-1.5">{z.fromKm} to {z.toKm}</Cell><Cell className="py-1.5">Sample</Cell></tr>)}
                {drawings.filter((d) => match(d.name, d.notes, 'drawing')).map((d) => <tr key={d.id}><RowHead className="py-1.5"><PickButton onClick={() => { select({ type: 'drawing', id: d.id }); look(boundsOf([toFeature(d)])); }}>{d.name}</PickButton></RowHead><Cell className="py-1.5">Drawing</Cell><Cell className="py-1.5">{measure(d.kind, d.coordinates)}</Cell><Cell numeric className="py-1.5">{(nearestOnPath(RIVER_CENTRELINE, d.coordinates[0]).along / 1000).toFixed(1)}</Cell><Cell className="py-1.5">Saved</Cell></tr>)}
              </Table>
            </div>)}>
          <div className="relative isolate min-h-[420px] flex-1 lg:min-h-0">
            <MapView keepPlace stations={allStations} states={states} labels={layers.values.visible ? stationLabels(stations, all, metric) : undefined} selection={selection} onSelect={select} imported={own} draft={tool === 'select' ? null : { kind: tool, points, onPoint: addPoint }}
              editing={edit && shape && { id: edit.id, kind: edit.kind, points: shape, active: edit.active, onChange: reshape, onPick: (active) => setEdit({ ...edit, active }) }}><LookAt target={target} /></MapView>
            {tool !== 'select' && (
              <Bar>
                <p className="type-td font-medium text-ink" aria-live="polite">{points.length >= least ? `${measure(tool, points)}${tool === 'line' ? lastSide : ''}` : `Click the map to add ${points.length === 0 ? 'the first point' : 'more points'}`}{tool === 'area' && points.length > 3 && points.length < 400 && crossesItself(points) && <span className="text-warn">. Sides cross</span>}</p>
                <Step label="Remove last point" icon={Undo2} disabled={!points.length} onClick={() => { setUndone([last, ...undone]); setPoints(points.slice(0, -1)); }} />
                <Step label="Restore point" icon={Redo2} disabled={!undone.length} onClick={() => { setPoints([...points, undone[0]]); setUndone(undone.slice(1)); }} />
                <Button variant="primary" className="h-8" disabled={points.length < least} onClick={() => save(tool, points)}>Save</Button>
                <Button className="h-8" onClick={() => choose('select')}>Cancel</Button>
              </Bar>
            )}
            {edit && shape && (
              <Bar>
                <p className="type-td font-medium text-ink" aria-live="polite">{measure(edit.kind, shape)}<span className="type-caption block font-normal text-ink-2">{edit.active === null ? 'Drag a point, or a small dot to add one' : `Point ${edit.active + 1} at ${formatLatLng(shape[edit.active])}. Type a position above to move it`}</span></p>
                <Step label="Undo" icon={Undo2} disabled={edit.at === 0} onClick={() => setEdit({ ...edit, at: edit.at - 1, active: null })} />
                <Step label="Redo" icon={Redo2} disabled={edit.at >= edit.past.length - 1} onClick={() => setEdit({ ...edit, at: edit.at + 1, active: null })} />
                {edit.kind !== 'point' && <Step label="Delete the chosen point" icon={Trash2} disabled={edit.active === null || shape.length <= LEAST[edit.kind]} onClick={() => reshape(shape.filter((_, i) => i !== edit.active), null)} />}
                <Button variant="primary" className="h-8" disabled={edit.at === 0} onClick={keepShape}>Save shape</Button>
                <Button className="h-8" onClick={() => setEdit(null)}>Cancel</Button>
              </Bar>
            )}
          </div>
          <MapKey layers={own} />
        </Stack>} />
      {waiting ? <AddLayer key={waiting.n} waiting={waiting} onDone={added} onCancel={() => setWaiting(null)} />
        : analysing ? <AnalysePanel layers={own} drawings={drawings} onMade={show} onClose={() => setAnalysing(false)} />
        : layer ? <LayerPanel key={layer.id} layer={layer} onFit={(f) => look(boundsOf(f))} onFeature={(s) => setSelection(s)} onRemoved={() => { setLayerId(null); setSelection(null); }} said={setMessage} />
        : <SelectionPanel stations={allStations} selection={selection} drawings={drawings} layers={own} onChange={(next) => update({ drawings: next })} onSavePoint={(p) => save('point', [p])} onClear={() => setSelection(null)} onLayer={(id) => { setSelection(null); setLayerId(id); }} onCopy={add}
          onEdit={(d) => { choose('select'); setEdit({ id: d.id, kind: d.kind, past: [d.coordinates], at: 0, active: null }); look(boundsOf([toFeature(d)])); }} />}
    </Workspace>
  );
}

const Bar = ({ children }: { children: React.ReactNode }) => <div className="absolute inset-x-3 top-3 z-[1100] mx-auto flex w-fit max-w-[calc(100%-6rem)] flex-wrap items-center gap-3 rounded-panel border border-line-strong bg-raised px-4 py-2 shadow-pop">{children}</div>;
const Step = ({ label, icon: Icon, disabled, onClick }: { label: string; icon: React.ElementType; disabled: boolean; onClick: () => void }) => <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid size-8 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink disabled:opacity-40"><Icon size={16} /></button>;

/** The map, with a panel below it when one is open. The map keeps its place in the tree, so opening the panel does not reload it. */
function Stack({ panel, children }: { panel: React.ReactNode; children: React.ReactNode }) {
  const [size, onSize] = usePaneSize('gis-table', 250);
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface">
      {children}
      {panel && <><ResizeHandle label="Height of the lower panel" axis="y" sized="after" size={size} min={120} max={560} initial={250} onSize={onSize} /><div className="flex min-h-0 flex-col border-line max-lg:border-t lg:h-(--pane) lg:max-h-[70%] lg:shrink-0" style={{ '--pane': `${size}px` } as React.CSSProperties}>{panel}</div></>}
    </div>
  );
}

const PickButton = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => <button type="button" onClick={onClick} className="text-left text-accent underline-offset-2 hover:underline">{children}</button>;

function LookAt({ target }: { target: Target | null }) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    const [w, s, e, n] = target.bounds;
    if (w === e && s === n) map.setView([s, w], Math.max(map.getZoom(), 13), { animate: false });
    else map.fitBounds([[s, w], [n, e]], { paddingTopLeft: [50, 90], paddingBottomRight: [50, 50], maxZoom: 17, animate: false });
  }, [map, target]);
  return null;
}
