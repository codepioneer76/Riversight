'use client';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import CrsField from '@/components/map/CrsField';
import { addFeatures, importLayer } from '@/data/layerStore';
import { parseCsv, type CsvTable } from '@/lib/datasets/csv';
import { BadFile, readKml, readShapefile } from '@/lib/geo/files';
import { GEOJSON_LIMITS } from '@/lib/geo/geojson';
import type { MapLayer } from '@/lib/geo/layers';
import { guessPosition, pointsFrom } from '@/lib/geo/points';
import { crsId, crsOf, type Crs } from '@/lib/geo/project';
import { Inspector, InspectorSection } from '@/workspace/Inspector';

/** A file that cannot be added before the user has said something about it. */
export type Waiting = { name: string; note: string } & ({ kind: 'geojson'; text: string } | { kind: 'shapes'; features: GeoJSON.Feature[]; named?: Crs } | { kind: 'table'; table: CsvTable });
export const LAYER_FILES = '.geojson,.json,.kml,.shp,.dbf,.prj,.cpg,.csv,.tsv,.txt';
type Opened = { layer: MapLayer; warning: string | null } | { waiting: Waiting } | { error: string };

const geographic = (features: GeoJSON.Feature[]) => { const p = JSON.stringify(features[0]?.geometry).match(/-?\d+\.?\d*(e[+-]?\d+)?/gi)?.slice(0, 2).map(Number) ?? []; return Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90; };

/** Reads the chosen files. A shapefile is several files with one name, chosen together. */
export async function openFiles(files: File[]): Promise<Opened> {
  const main = files.find((f) => /\.shp$/i.test(f.name)) ?? files[0], name = main.name.replace(/\.[^.]+$/, ''), ext = /\.([^.]+)$/.exec(main.name)?.[1].toLowerCase() ?? '';
  if (files.reduce((n, f) => n + f.size, 0) > GEOJSON_LIMITS.bytes) return { error: 'The file is larger than 8 MB.' };
  const done = (r: Awaited<ReturnType<typeof addFeatures>>) => (r.ok ? r : { error: `${main.name} was not added. ${r.error}` });
  try {
    if (ext === 'kml') { const k = readKml(await main.text()); return done(await addFeatures(k.features, name, k.crs)); }
    if (ext === 'shp') {
      const beside = (e: string) => files.find((f) => f.name.toLowerCase() === `${name}.${e}`.toLowerCase()), prj = await beside('prj')?.text(), page = (await beside('cpg')?.text())?.trim();
      const encoding = (() => { try { return page ? new TextDecoder(page).encoding : 'utf-8'; } catch { return 'utf-8'; } })();
      const s = readShapefile(await main.arrayBuffer(), await beside('dbf')?.arrayBuffer(), prj, encoding);
      if (s.crs) return done(await addFeatures(s.features, name, s.crs));
      return { waiting: { kind: 'shapes', name, features: s.features, note: prj ? 'Its .prj file names a coordinate system that is not supported here.' : `It says nothing about its coordinates. ${geographic(s.features) ? 'They look like longitude and latitude, but the datum is not known.' : 'They look projected.'} Choosing the .prj file together with it would settle this.` } };
    }
    if (ext === 'dbf' || ext === 'prj' || ext === 'cpg') return { error: 'Choose the .shp file too, together with this one.' };
    const text = await main.text();
    if (ext === 'csv' || ext === 'tsv' || ext === 'txt') { const t = parseCsv(text); return t.ok ? { waiting: { kind: 'table', name, table: t.table, note: 'Say where the position of each point is, and in which system.' } } : { error: `${main.name} was not added. ${t.error}` }; }
    const r = await importLayer(text, name);
    return !r.ok && r.needsCrs ? { waiting: { kind: 'geojson', name, text, note: r.error } } : done(r);
  } catch (e) {
    if (e instanceof BadFile || e instanceof RangeError) return { error: `${main.name} was not added. ${e instanceof BadFile ? e.message : 'The file is damaged.'}` };
    throw e;
  }
}

/** Asks for what a file does not say about itself. */
export default function AddLayer({ waiting: w, onDone, onCancel }: { waiting: Waiting; onDone: (l: MapLayer, warning: string | null) => void; onCancel: () => void }) {
  const table = w.kind === 'table' ? w.table : null, [pick, setPick] = useState(() => (table ? guessPosition(table.header) : { x: -1, y: -1 }));
  const [name, setName] = useState(w.name), [source, setSource] = useState(''), [crs, setCrs] = useState(w.kind === 'shapes' && w.named ? crsId(w.named) : ''), [error, setError] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const system = crsOf(crs), about = { source: source.trim() };
    if (!system) return setError('Choose the coordinate system.');
    let r: Awaited<ReturnType<typeof addFeatures>>;
    if (w.kind === 'geojson') r = await importLayer(w.text, name.trim() || w.name, system, about);
    else if (w.kind === 'shapes') r = await addFeatures(w.features, name.trim() || w.name, system, about);
    else { const p = pointsFrom(w.table, pick.x, pick.y, system); r = p.ok ? await addFeatures(p.features, name.trim() || w.name, undefined, about) : p; }
    if (r.ok) onDone(r.layer, r.warning); else setError(r.error);
  };
  const column = (k: 'x' | 'y', label: string) => <SelectField label={label} value={pick[k]} onChange={(e) => setPick({ ...pick, [k]: Number(e.target.value) })}><option value={-1}>Choose</option>{table!.header.map((h, i) => <option key={i} value={i}>{h}</option>)}</SelectField>;
  return (
    <Inspector title={`Add ${w.name}`} subtitle="Not added yet">
      <InspectorSection><p className="type-body text-ink">{w.note}</p>{table && <p className="type-caption mt-1 text-ink-2">{table.rows.length.toLocaleString('en-IN')} rows. First: {table.rows[0]?.slice(0, 6).join(', ')}</p>}</InspectorSection>
      <InspectorSection><form noValidate onSubmit={submit} className="space-y-3">
        {table && <div className="grid grid-cols-2 gap-2">{column('x', 'Easting or longitude')}{column('y', 'Northing or latitude')}</div>}
        <CrsField label="Its coordinates are" value={crs} onChange={(v) => { setCrs(v); setError(''); }} />
        <TextField label="Name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /><TextField label="Source and licence" maxLength={300} value={source} onChange={(e) => setSource(e.target.value)} />
        {error && <p role="alert" className="type-body text-crit">{error}</p>}
        <div className="flex gap-2"><Button type="submit" variant="primary">Add layer</Button><Button onClick={onCancel}>Cancel</Button></div>
        <p className="type-caption text-ink-2">Look at the map afterwards. A wrong zone moves everything by hundreds of kilometres. A system on another datum, such as Everest 1830, moves it by up to a few hundred metres and must be converted by a surveyor first.</p>
      </form></InspectorSection>
    </Inspector>
  );
}
