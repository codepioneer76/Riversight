'use client';
import { useState } from 'react';
import { FileUp, GitCompareArrows, History, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import { ProvenanceTag } from '@/components/ui/Provenance';
import Split from '@/components/ui/Split';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { MAX_DATASETS, removeDataset, useDatasets, useDatasetsReady } from '@/data/datasetStore';
import { importLayer } from '@/data/layerStore';
import { mockBathymetryProfiles } from '@/data/mockBathymetry';
import { mockPressureData } from '@/data/mockPressure';
import { mockStations } from '@/data/mockStations';
import { selectReach } from '@/data/reachStore';
import { findStation } from '@/data/stationStore';
import { RIVER_CENTRELINE } from '@/data/riverGeoJSON';
import { cn } from '@/lib/cn';
import { KINDS, NATURES, type Dataset, type DatasetKind } from '@/lib/datasets/dataset';
import { REACH } from '@/lib/reach/syntheticReach';
import { RECORD_DAYS } from '@/lib/simulation/record';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import CompareDatasets from './CompareDatasets';
import Explorer from './Explorer';
import ImportForm, { isKind } from './ImportForm';
import RecordExtract from './RecordExtract';
import ServerReadings from './ServerReadings';
import { showMode } from '@/workspace/showMode';

const USE: Record<DatasetKind, Array<[string, string]>> = {
  'time-series': [['/sediment', 'Calculate sediment load']], 'cross-section': [['/bathymetry', 'Open in the bathymetric lab'], ['/hydraulics', 'Use in the hydraulic lab']], gradation: [['/sediment', 'See the grain size curve']],
  'reach-survey': [['/reach', 'See it in 3D'], ['/depth', 'Study navigable depth'], ['/bathymetry', 'Analyse its sections'], ['/river-training', 'Sketch walls on it']],
};
const ORDER = { added: 'Order added', newest: 'Newest first', name: 'Name', rows: 'Most rows' } as const;
const SORT: Record<keyof typeof ORDER, (a: Dataset, b: Dataset) => number> = { added: () => 0, newest: (a, b) => b.importedAt.localeCompare(a.importedAt), name: (a, b) => a.name.localeCompare(b.name), rows: (a, b) => b.rows.length - a.rows.length };
const BUILT_IN = [
  { name: '90-day record', kind: 'Simulated', size: `${mockStations.length} stations, hourly, ${RECORD_DAYS} days`, origin: 'Formula in src/lib/simulation/record.ts', where: '/analytics' },
  { name: 'Live feed', kind: 'Simulated', size: `${mockStations.length} stations, every 2 s`, origin: 'Formula in src/data/mockTelemetry.ts', where: '/telemetry' },
  { name: 'Synthetic reach', kind: 'Simulated', size: `${REACH.stations} sections, ${REACH.across} points each`, origin: 'Drawing rule in src/lib/reach/syntheticReach.ts', where: '/reach' },
  { name: 'Sample cross-sections', kind: 'Simulated', size: `${mockBathymetryProfiles.length} sections`, origin: 'Formula in src/data/mockBathymetry.ts', where: '/bathymetry' },
  { name: 'Pipeline pressure replay', kind: 'Simulated', size: `${mockPressureData.length} values`, origin: 'Carried over from the first version, no source', where: '/pressure' },
  { name: 'Ganga centreline', kind: 'Traced', size: `${RIVER_CENTRELINE.length} points`, origin: '© OpenStreetMap contributors, ODbL', where: '/gis' },
];

export default function DataManager() {
  const datasets = useDatasets(), ready = useDatasetsReady();
  const router = useRouter();
  const params = useSearchParams();
  const askedKind = params.get('kind'), asked = params.get('dataset');
  const [panel, setPanel] = useState<'import' | 'extract' | 'built-in' | 'compare' | 'server' | null>(isKind(askedKind) ? 'import' : params.get('view') === 'server' ? 'server' : null);
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState<DatasetKind | 'all'>('all');
  const [order, setOrder] = useState<keyof typeof ORDER>('added');
  const [message, setMessage] = useState('');
  const active = datasets.find((d) => d.id === asked) ?? datasets[datasets.length - 1] ?? null;
  const showing = panel ?? (active || !ready ? 'dataset' : 'import');
  const station = (d: Dataset) => (d.stationId ? (findStation(d.stationId)?.name ?? 'a deleted station') : null);
  const found = datasets.filter((d) => (only === 'all' || d.kind === only) && `${d.name} ${d.source} ${KINDS[d.kind].label} ${station(d) ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())).toSorted(SORT[order]);
  const addGeo = async (text: string, name: string) => { const r = await importLayer(text, name); if (!r.ok) return r.error; router.push(`/gis?layer=${r.layer.id}`); return r.warning; };
  const open = (id: string, said = '') => { setPanel(null); setMessage(said); router.replace(`/data?dataset=${id}`, { scroll: false }); };
  const item = (on: boolean) => cn('w-full border-l-2 px-4 py-2.5 text-left -outline-offset-2', on ? 'border-accent bg-interactive' : 'border-transparent hover:bg-interactive/60');

  return (
    <Workspace fill title="Data studio" data={{ kind: 'none', text: 'Imported files stay in this browser. Nothing is uploaded.' }}
      toolbar={<><Button variant={showing === 'import' ? 'primary' : 'secondary'} onClick={() => { setPanel('import'); setMessage(''); }}><FileUp size={15} aria-hidden />Import a file</Button><Button variant={showing === 'extract' ? 'primary' : 'secondary'} onClick={() => { setPanel('extract'); setMessage(''); }}><History size={15} aria-hidden />Extract from the record</Button><Button variant={showing === 'compare' ? 'primary' : 'secondary'} disabled={datasets.every((d) => d.kind !== 'time-series')} onClick={() => { setPanel('compare'); setMessage(''); }}><GitCompareArrows size={15} aria-hidden />Compare</Button></>}>
      <Split id="dataset-list" label="Width of the dataset list" axis="x" sized="before" initial={280} min={200} max={460}
        before={
          <div className="flex min-h-0 flex-1 flex-col bg-chrome">
            {datasets.length > 1 && <div className="space-y-2 border-b border-line p-3"><input type="search" aria-label="Search datasets" placeholder="Search datasets" value={query} onChange={(e) => setQuery(e.target.value)} className={cn(CONTROL, 'h-9')} /><div className="flex gap-2"><select aria-label="Kind of dataset" value={only} onChange={(e) => setOnly(e.target.value as DatasetKind | 'all')} className={cn(CONTROL, 'h-8 px-2')}><option value="all">All kinds</option>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select><select aria-label="Order" value={order} onChange={(e) => setOrder(e.target.value as keyof typeof ORDER)} className={cn(CONTROL, 'h-8 px-2')}>{Object.entries(ORDER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div></div>}
            <div className="flex-1 overflow-y-auto">
              <p className="type-caption px-4 pb-1 pt-3 text-ink-2">Your datasets, {datasets.length} of {MAX_DATASETS}</p>
              {datasets.length === 0 ? <p className="type-meta px-4 py-2 text-ink-2">{ready ? 'None yet. Import a file, or extract part of the synthetic record to try the tools.' : 'Reading your datasets.'}</p> : found.length === 0 && <p className="type-meta px-4 py-2 text-ink-2">No dataset matches.</p>}
              <ul className="divide-y divide-line border-y border-line empty:hidden">{found.map((d) => <li key={d.id}><button type="button" aria-pressed={showing === 'dataset' && d.id === active?.id} onClick={() => open(d.id)} className={item(showing === 'dataset' && d.id === active?.id)}><span className="type-td block truncate font-medium text-ink">{d.name}</span><span className="type-caption block text-ink-2">{KINDS[d.kind].label}, {d.rows.length} rows{d.kind === 'time-series' && `, ${NATURES[d.nature].toLowerCase()}`}</span>{d.stationId && <span className="type-caption block truncate text-accent">Supplies {station(d)}</span>}</button></li>)}</ul>
              <button type="button" aria-pressed={showing === 'server'} onClick={() => { setPanel('server'); setMessage(''); }} className={cn(item(showing === 'server'), 'mt-2')}><span className="type-td block font-medium text-ink">On this server</span><span className="type-caption block text-ink-2">Readings sent by loggers or scripts</span></button>
              <button type="button" aria-pressed={showing === 'built-in'} onClick={() => setPanel('built-in')} className={item(showing === 'built-in')}><span className="type-td block font-medium text-ink">Built-in data</span><span className="type-caption block text-ink-2">{BUILT_IN.length} sources and where each comes from</span></button>
            </div>
          </div>
        }
        after={
          <div className="flex-1 overflow-y-auto">
            {message && <p role="status" className="type-meta border-b border-line bg-interactive px-4 py-2 text-ink">{message}</p>}
            {showing === 'import' ? <Pane title="Import a file"><ImportForm initialKind={isKind(askedKind) ? askedKind : 'time-series'} onDone={open} onGeo={addGeo} /></Pane>
              : showing === 'server' ? <ServerReadings onCopied={open} />
              : showing === 'compare' ? <CompareDatasets />
              : showing === 'extract' ? <Pane title="Extract from the 90-day record" note="Simulated values, and labelled so in the dataset’s source"><RecordExtract onDone={open} /></Pane>
              : !active && !ready ? <p className="type-body p-5 text-ink-2">Reading your datasets.</p>
              : showing === 'built-in' || !active ? (
                <Pane title="Built-in data" pad={false}><Table inset caption="Built-in data" columns={[{ label: 'Name' }, { label: 'Status' }, { label: 'Size' }, { label: 'Origin' }, { label: 'Open', hidden: true }]}>
                  {BUILT_IN.map((b) => <tr key={b.name}><RowHead>{b.name}</RowHead><Cell>{b.kind === 'Simulated' ? <ProvenanceTag kind="simulated" /> : 'Hand-traced'}</Cell><Cell>{b.size}</Cell><Cell className="type-source">{b.origin}</Cell><Cell className="text-right"><Link href={b.where} className="text-accent underline underline-offset-2">Open<span className="sr-only"> {b.name}</span></Link></Cell></tr>)}
                </Table></Pane>
              ) : <div data-source={`${active.name}. ${active.source}${active.kind === 'time-series' ? `. ${NATURES[active.nature]}` : ''}`} data-nature={active.nature}><Explorer key={active.id} d={active} onSaved={open} /></div>}
          </div>
        } />
      <Inspector title={showing === 'dataset' && active ? active.name : 'No dataset open'} subtitle={showing === 'dataset' && active ? KINDS[active.kind].label : undefined}>
        {showing === 'dataset' && active ? <>
          <InspectorSection><PropertyList items={[['Rows', active.rows.length], ['Columns', active.columns.length], ['Added', active.importedAt.slice(0, 10)], ['Version', active.revision], ...(active.kind === 'time-series' ? [['Values are', NATURES[active.nature]] as [string, string], ['Station', station(active) ?? 'Not linked'] as [string, string]] : []), ...(active.kind !== 'gradation' ? [['Height reference', active.datum || 'Not stated'] as [string, string]] : [])]} /><p className="type-metric mt-3 text-ink-2">Source</p><p className="type-body break-words text-ink">{active.source}</p></InspectorSection>
          <InspectorSection title="Use it"><ul className="type-meta space-y-1.5">{active.stationId && ([['/telemetry', 'See it in Telemetry'], ['/analytics', 'Analyse its history'], ['/predictions', 'Forecast it']] as const).map(([path, label]) => <li key={path}><Link href={path} onClick={() => showMode('data')} className="text-accent underline underline-offset-2">{label}</Link></li>)}{USE[active.kind].map(([path, label]) => <li key={path}><Link href={path} onClick={() => { if (active.kind === 'reach-survey') selectReach(active.id); }} className="text-accent underline underline-offset-2">{label}</Link></li>)}</ul></InspectorSection>
          <InspectorSection title="Remove"><RemoveButton key={active.id} linked={station(active)} onRemove={() => { void removeDataset(active.id); setMessage(`${active.name} removed.`); router.replace('/data', { scroll: false }); }} /></InspectorSection>
        </> : <InspectorSection><p className="type-body text-ink-2">A cross-section, reach survey, time series or sieve analysis can be used in the analysis workspaces as soon as it is imported.</p></InspectorSection>}
      </Inspector>
    </Workspace>
  );
}

function RemoveButton({ onRemove, linked }: { onRemove: () => void; linked: string | null }) {
  const [asking, setAsking] = useState(false);
  return asking ? <div className="space-y-2"><p className="type-body text-ink">This cannot be undone.{linked && ` ${linked} will lose these readings.`} To keep a copy, export it first.</p><div className="flex gap-2"><Button variant="danger" onClick={onRemove}>Remove dataset</Button><Button onClick={() => setAsking(false)}>Keep it</Button></div></div>
    : <Button variant="danger" onClick={() => setAsking(true)}><Trash2 size={14} aria-hidden />Remove dataset</Button>;
}
