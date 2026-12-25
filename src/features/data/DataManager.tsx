'use client';
import { useState } from 'react';
import { FileUp, History, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import { ProvenanceTag } from '@/components/ui/Provenance';
import Split from '@/components/ui/Split';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { MAX_DATASETS, removeDataset, useDatasets } from '@/data/datasetStore';
import { mockBathymetryProfiles } from '@/data/mockBathymetry';
import { mockPressureData } from '@/data/mockPressure';
import { mockStations } from '@/data/mockStations';
import { selectReach } from '@/data/reachStore';
import { RIVER_CENTRELINE } from '@/data/riverGeoJSON';
import { cn } from '@/lib/cn';
import { KINDS, type DatasetKind } from '@/lib/datasets/dataset';
import { REACH } from '@/lib/reach/syntheticReach';
import { RECORD_DAYS } from '@/lib/simulation/record';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import Explorer from './Explorer';
import ImportForm, { isKind } from './ImportForm';
import RecordExtract from './RecordExtract';

const USE: Record<DatasetKind, Array<[string, string]>> = {
  'time-series': [['/sediment', 'Calculate sediment load']], 'cross-section': [['/bathymetry', 'Open in the bathymetric lab'], ['/hydraulics', 'Use in the hydraulic lab']], gradation: [['/sediment', 'See the grain size curve']],
  'reach-survey': [['/reach', 'See it in 3D'], ['/depth', 'Study navigable depth'], ['/bathymetry', 'Analyse its sections'], ['/river-training', 'Sketch walls on it']],
};
const BUILT_IN = [
  { name: '90-day record', kind: 'Simulated', size: `${mockStations.length} stations, hourly, ${RECORD_DAYS} days`, origin: 'Formula in src/lib/simulation/record.ts', where: '/analytics' },
  { name: 'Live feed', kind: 'Simulated', size: `${mockStations.length} stations, every 2 s`, origin: 'Formula in src/data/mockTelemetry.ts', where: '/telemetry' },
  { name: 'Synthetic reach', kind: 'Simulated', size: `${REACH.stations} sections, ${REACH.across} points each`, origin: 'Drawing rule in src/lib/reach/syntheticReach.ts', where: '/reach' },
  { name: 'Sample cross-sections', kind: 'Simulated', size: `${mockBathymetryProfiles.length} sections`, origin: 'Formula in src/data/mockBathymetry.ts', where: '/bathymetry' },
  { name: 'Pipeline pressure replay', kind: 'Simulated', size: `${mockPressureData.length} values`, origin: 'Carried over from the first version, no source', where: '/pressure' },
  { name: 'Ganga centreline', kind: 'Traced', size: `${RIVER_CENTRELINE.length} points`, origin: '© OpenStreetMap contributors, ODbL', where: '/gis' },
];

export default function DataManager() {
  const datasets = useDatasets();
  const router = useRouter();
  const params = useSearchParams();
  const askedKind = params.get('kind'), asked = params.get('dataset');
  const [panel, setPanel] = useState<'import' | 'extract' | 'built-in' | null>(isKind(askedKind) ? 'import' : null);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const active = datasets.find((d) => d.id === asked) ?? datasets[datasets.length - 1] ?? null;
  const showing = panel ?? (active ? 'dataset' : 'import');
  const found = datasets.filter((d) => `${d.name} ${d.source} ${KINDS[d.kind].label}`.toLowerCase().includes(query.trim().toLowerCase()));
  const open = (id: string, said = '') => { setPanel(null); setMessage(said); router.replace(`/data?dataset=${id}`, { scroll: false }); };
  const item = (on: boolean) => cn('w-full border-l-2 px-4 py-2.5 text-left -outline-offset-2', on ? 'border-accent bg-interactive' : 'border-transparent hover:bg-interactive/60');

  return (
    <Workspace fill title="Data studio" data={{ kind: 'none', text: 'Your datasets stay in this browser. Nothing is uploaded.' }}
      toolbar={<><Button variant={showing === 'import' ? 'primary' : 'secondary'} onClick={() => { setPanel('import'); setMessage(''); }}><FileUp size={15} aria-hidden />Import a file</Button><Button variant={showing === 'extract' ? 'primary' : 'secondary'} onClick={() => { setPanel('extract'); setMessage(''); }}><History size={15} aria-hidden />Extract from the record</Button></>}>
      <Split id="dataset-list" label="Width of the dataset list" axis="x" sized="before" initial={280} min={200} max={460}
        before={
          <div className="flex min-h-0 flex-1 flex-col bg-chrome">
            {datasets.length > 3 && <div className="border-b border-line p-3"><input type="search" aria-label="Search datasets" placeholder="Search datasets" value={query} onChange={(e) => setQuery(e.target.value)} className={cn(CONTROL, 'h-9')} /></div>}
            <div className="flex-1 overflow-y-auto">
              <p className="type-caption px-4 pb-1 pt-3 text-ink-2">Your datasets, {datasets.length} of {MAX_DATASETS}</p>
              {datasets.length === 0 && <p className="type-meta px-4 py-2 text-ink-2">None yet. Import a file, or extract part of the synthetic record to try the tools.</p>}
              <ul className="divide-y divide-line border-y border-line empty:hidden">{found.map((d) => <li key={d.id}><button type="button" aria-pressed={showing === 'dataset' && d.id === active?.id} onClick={() => open(d.id)} className={item(showing === 'dataset' && d.id === active?.id)}><span className="type-td block truncate font-medium text-ink">{d.name}</span><span className="type-caption block text-ink-2">{KINDS[d.kind].label}, {d.rows.length} rows</span></button></li>)}</ul>
              <button type="button" aria-pressed={showing === 'built-in'} onClick={() => setPanel('built-in')} className={cn(item(showing === 'built-in'), 'mt-2')}><span className="type-td block font-medium text-ink">Built-in data</span><span className="type-caption block text-ink-2">{BUILT_IN.length} sources and where each comes from</span></button>
            </div>
          </div>
        }
        after={
          <div className="flex-1 overflow-y-auto">
            {message && <p role="status" className="type-meta border-b border-line bg-interactive px-4 py-2 text-ink">{message}</p>}
            {showing === 'import' ? <Pane title="Import a CSV file"><ImportForm initialKind={isKind(askedKind) ? askedKind : 'time-series'} onDone={open} /></Pane>
              : showing === 'extract' ? <Pane title="Extract from the 90-day record" note="Simulated values, and labelled so in the dataset’s source"><RecordExtract onDone={open} /></Pane>
              : showing === 'built-in' || !active ? (
                <Pane title="Built-in data" pad={false}><Table inset caption="Built-in data" columns={[{ label: 'Name' }, { label: 'Status' }, { label: 'Size' }, { label: 'Origin' }, { label: 'Open', hidden: true }]}>
                  {BUILT_IN.map((b) => <tr key={b.name}><RowHead>{b.name}</RowHead><Cell>{b.kind === 'Simulated' ? <ProvenanceTag kind="simulated" /> : 'Hand-traced'}</Cell><Cell>{b.size}</Cell><Cell className="type-source">{b.origin}</Cell><Cell className="text-right"><Link href={b.where} className="text-accent underline underline-offset-2">Open<span className="sr-only"> {b.name}</span></Link></Cell></tr>)}
                </Table></Pane>
              ) : <Explorer key={active.id} d={active} onSaved={open} />}
          </div>
        } />
      <Inspector title={showing === 'dataset' && active ? active.name : 'No dataset open'} subtitle={showing === 'dataset' && active ? KINDS[active.kind].label : undefined}>
        {showing === 'dataset' && active ? <>
          <InspectorSection><PropertyList items={[['Rows', active.rows.length], ['Columns', active.columns.length], ['Added', active.importedAt.slice(0, 10)]]} /><p className="type-metric mt-3 text-ink-2">Source</p><p className="type-body break-words text-ink">{active.source}</p></InspectorSection>
          <InspectorSection title="Use it"><ul className="type-meta space-y-1.5">{USE[active.kind].map(([path, label]) => <li key={path}><Link href={path} onClick={() => { if (active.kind === 'reach-survey') selectReach(active.id); }} className="text-accent underline underline-offset-2">{label}</Link></li>)}</ul></InspectorSection>
          <InspectorSection title="Remove"><RemoveButton key={active.id} onRemove={() => { removeDataset(active.id); setMessage(`${active.name} removed.`); router.replace('/data', { scroll: false }); }} /></InspectorSection>
        </> : <InspectorSection><p className="type-body text-ink-2">A cross-section, reach survey, time series or sieve analysis can be used in the analysis workspaces as soon as it is imported.</p></InspectorSection>}
      </Inspector>
    </Workspace>
  );
}

function RemoveButton({ onRemove }: { onRemove: () => void }) {
  const [asking, setAsking] = useState(false);
  return asking ? <div className="space-y-2"><p className="type-body text-ink">This cannot be undone.</p><div className="flex gap-2"><Button variant="danger" onClick={onRemove}>Remove dataset</Button><Button onClick={() => setAsking(false)}>Keep it</Button></div></div>
    : <Button variant="danger" onClick={() => setAsking(true)}><Trash2 size={14} aria-hidden />Remove dataset</Button>;
}
