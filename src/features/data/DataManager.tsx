'use client';
import { useRef, useState } from 'react';
import { Download, FileUp, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import LinesChart from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { ProvenanceTag } from '@/components/ui/Provenance';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { MAX_DATASETS, addDataset, removeDataset, useDatasets } from '@/data/datasetStore';
import { mockBathymetryProfiles } from '@/data/mockBathymetry';
import { mockPressureData } from '@/data/mockPressure';
import { mockStations } from '@/data/mockStations';
import { RIVER_CENTRELINE } from '@/data/riverGeoJSON';
import SectionChart from '@/features/section/SectionChart';
import { cn } from '@/lib/cn';
import { toCsv } from '@/lib/datasets/csv';
import { KINDS, importTable, type Dataset, type DatasetKind, type ImportProblem } from '@/lib/datasets/dataset';
import { downloadText, fileName } from '@/lib/download';
import { formatDayTime } from '@/lib/formatters';
import { REACH } from '@/lib/reach/syntheticReach';
import { summarise } from '@/lib/stats';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';

const USE: Record<DatasetKind, [string, string]> = { 'time-series': ['/sediment', 'Calculate sediment load'], 'cross-section': ['/bathymetry', 'Open in the section lab'], gradation: ['/sediment', 'See the grain size curve'] };
const BUILT_IN = [
  { name: 'Telemetry feed', kind: 'Simulated', size: `${mockStations.length} stations, every 2 s`, origin: 'Formula in src/data/mockTelemetry.ts', where: '/telemetry' },
  { name: 'Synthetic reach', kind: 'Simulated', size: `${REACH.stations} sections, ${REACH.across} points each`, origin: 'Drawing rule in src/lib/reach/syntheticReach.ts', where: '/reach' },
  { name: 'Sample cross-sections', kind: 'Simulated', size: `${mockBathymetryProfiles.length} sections`, origin: 'Formula in src/data/mockBathymetry.ts', where: '/bathymetry' },
  { name: 'Pipeline pressure replay', kind: 'Simulated', size: `${mockPressureData.length} values`, origin: 'Carried over from the first version, no source', where: '/pressure' },
  { name: 'Ganga centreline', kind: 'Traced', size: `${RIVER_CENTRELINE.length} points`, origin: '© OpenStreetMap contributors, ODbL', where: '/gis' },
];
const kinds = Object.keys(KINDS) as DatasetKind[];
const isKind = (x: string | null): x is DatasetKind => kinds.includes(x as DatasetKind);

export default function DataManager() {
  const datasets = useDatasets();
  const asked = useSearchParams().get('kind');
  const [kind, setKind] = useState<DatasetKind>(isKind(asked) ? asked : 'cross-section');
  const [name, setName] = useState('');
  const [source, setSource] = useState('');
  const [text, setText] = useState('');
  const [problems, setProblems] = useState<ImportProblem[]>([]);
  const [missing, setMissing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const active = datasets.find((d) => d.id === activeId) ?? datasets[datasets.length - 1] ?? null;

  const take = async (f: File | undefined) => {
    if (!f) return;
    setProblems([]); setMessage(null);
    if (f.size > 2_000_000) return setProblems([{ row: null, message: 'The file is larger than 2 MB.' }]);
    setText(await f.text());
    if (!name) setName(f.name.replace(/\.[^.]+$/, '').slice(0, 100));
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const noSource = !name.trim() || !source.trim();
    setMissing(noSource);
    const r = importTable(text, kind);
    setProblems(r.ok ? [] : r.problems);
    if (!r.ok || noSource) return;
    const d: Dataset = { id: crypto.randomUUID(), name: name.trim(), kind, source: source.trim(), columns: r.columns, rows: r.rows, importedAt: new Date().toISOString() };
    const problem = addDataset(d);
    if (problem && datasets.length >= MAX_DATASETS) return setMessage(problem);
    setActiveId(d.id); setText(''); setName(''); setSource('');
    setMessage(problem ?? `${d.name} imported: ${d.rows.length} rows, all valid.`);
  };

  return (
    <Workspace title="Data manager" data={{ kind: 'none', text: 'Your datasets stay in this browser. Nothing is uploaded.' }}>
      <PaneGrid className="-m-4 lg:-m-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Pane title="Import a CSV file" note="A file is accepted only when every row is valid">
          <form onSubmit={submit} noValidate className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <SelectField label="Kind of data" value={kind} onChange={(e) => { setKind(e.target.value as DatasetKind); setProblems([]); }}>{kinds.map((k) => <option key={k} value={k}>{KINDS[k].label}</option>)}</SelectField>
              <TextField label="Name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} error={missing && !name.trim() ? 'Enter a name.' : undefined} />
              <TextField label="Source" maxLength={300} value={source} onChange={(e) => setSource(e.target.value)} error={missing && !source.trim() ? 'Enter where the data comes from.' : undefined} />
            </div>
            <p className="type-caption text-ink-2">{KINDS[kind].needs}. <button type="button" className="text-accent underline underline-offset-2" onClick={() => { setText(KINDS[kind].example); setProblems([]); }}>Show a made-up example</button></p>
            <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }} className={cn('rounded-control', over && 'outline-2 outline-dashed outline-accent')}>
              <TextArea label="Drop a file here, or paste its contents" rows={8} spellCheck={false} value={text} onChange={(e) => { setText(e.target.value); setProblems([]); }} />
            </div>
            <div className="flex flex-wrap gap-2"><Button type="submit" variant="primary" disabled={!text.trim()}>Check and import</Button><Button onClick={() => file.current?.click()}><FileUp size={15} aria-hidden />Choose file</Button><input ref={file} type="file" accept=".csv,.tsv,.txt,text/csv" hidden aria-label="Data file" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} /></div>
          </form>
          {problems.length > 0 && <div role="alert" className="mt-4 border-l-2 border-crit pl-3"><p className="type-panel text-crit">Not imported. Fix these and try again.</p><ul className="type-meta mt-1 space-y-0.5 text-ink">{problems.map((p, i) => <li key={i}>{p.row !== null && <strong className="font-semibold">Row {p.row}: </strong>}{p.message}</li>)}</ul></div>}
          {message && <p role="status" className="type-body mt-3 text-ink">{message}</p>}
        </Pane>
        <Pane title={active ? active.name : 'Preview'} note={active ? `${KINDS[active.kind].label}, ${active.rows.length} rows` : undefined} actions={active && <Button className="h-8" onClick={() => downloadText(fileName(active.name, 'csv'), toCsv(active.columns, rowsForExport(active)), 'text/csv')}><Download size={14} aria-hidden />Export</Button>}>
          {active ? <Preview key={active.id} d={active} /> : <p className="type-body text-ink-2">An imported dataset is drawn here so you can check it before using it.</p>}
        </Pane>
        <Pane title="Your datasets" note={`${datasets.length} of ${MAX_DATASETS}`} pad={false} className="xl:col-span-2">
          {datasets.length === 0 ? <p className="type-body p-4 text-ink-2">None yet.</p> : (
            <Table inset caption="Your datasets" columns={[{ label: 'Name' }, { label: 'Kind' }, { label: 'Rows', numeric: true }, { label: 'Source' }, { label: 'Imported' }, { label: 'Use it' }, { label: 'Remove', hidden: true }]}>
              {datasets.map((d) => <tr key={d.id} className={d.id === active?.id ? 'bg-interactive/50' : undefined}><RowHead><button type="button" onClick={() => setActiveId(d.id)} className="text-left text-accent underline-offset-2 hover:underline">{d.name}</button></RowHead><Cell>{KINDS[d.kind].label}</Cell><Cell numeric>{d.rows.length}</Cell><Cell className="type-source">{d.source}</Cell><Cell className="whitespace-nowrap">{d.importedAt.slice(0, 10)}</Cell><Cell><Link href={USE[d.kind][0]} className="text-accent underline underline-offset-2">{USE[d.kind][1]}</Link></Cell><Cell className="py-0 text-right"><button type="button" aria-label={`Remove ${d.name}`} onClick={() => removeDataset(d.id)} className="grid size-9 place-items-center rounded-control text-ink-2 hover:bg-crit/10 hover:text-crit"><Trash2 size={15} /></button></Cell></tr>)}
            </Table>
          )}
        </Pane>
        <Pane title="Built-in data" pad={false} className="xl:col-span-2">
          <Table inset caption="Built-in data" columns={[{ label: 'Name' }, { label: 'Status' }, { label: 'Size' }, { label: 'Origin' }, { label: 'Open', hidden: true }]}>
            {BUILT_IN.map((b) => <tr key={b.name}><RowHead>{b.name}</RowHead><Cell>{b.kind === 'Simulated' ? <ProvenanceTag kind="simulated" /> : 'Hand-traced'}</Cell><Cell>{b.size}</Cell><Cell className="type-source">{b.origin}</Cell><Cell className="text-right"><Link href={b.where} className="text-accent underline underline-offset-2">Open<span className="sr-only"> {b.name}</span></Link></Cell></tr>)}
          </Table>
        </Pane>
      </PaneGrid>
      <Inspector title={active?.name ?? 'No dataset selected'} subtitle={active ? KINDS[active.kind].label : undefined}>
        {active ? active.columns.map((c, i) => {
          if (active.kind === 'time-series' && i === 0) return <InspectorSection key={c} title={c}><PropertyList items={[['From', formatDayTime(active.rows[0][0])], ['To', formatDayTime(active.rows[active.rows.length - 1][0])]]} /></InspectorSection>;
          const s = summarise(active.rows.map((r) => r[i]))!, f = (v: number) => String(Number(v.toPrecision(5)));
          return <InspectorSection key={c} title={c}><PropertyList items={[['Lowest', f(s.min)], ['Median', f(s.median)], ['Mean', f(s.mean)], ['Highest', f(s.max)]]} /></InspectorSection>;
        }) : <InspectorSection><p className="type-body text-ink-2">Import a survey, a time series or a sieve analysis to use your own data in the analysis workspaces.</p></InspectorSection>}
      </Inspector>
    </Workspace>
  );
}

const rowsForExport = (d: Dataset): Array<Array<string | number>> => (d.kind === 'time-series' ? d.rows.map(([t, ...rest]) => [new Date(t).toISOString(), ...rest]) : d.rows);

function Preview({ d }: { d: Dataset }) {
  const [column, setColumn] = useState(1);
  if (d.kind === 'cross-section') { const points = d.rows.map(([distance, elevation]) => ({ distance, elevation })); return <SectionChart name={d.name} points={points} waterLevel={Math.min(points[0].elevation, points[points.length - 1].elevation)} height={330} />; }
  const log = d.kind === 'gradation';
  return (
    <>
      {d.columns.length > 2 && <SelectField label="Column" className="mb-2 max-w-60" value={column} onChange={(e) => setColumn(Number(e.target.value))}>{d.columns.slice(1).map((c, i) => <option key={c} value={i + 1}>{c}</option>)}</SelectField>}
      <LinesChart rows={d.rows.map((r) => ({ x: r[0], v: r[column] }))} series={[{ key: 'v', name: d.columns[column], color: SERIES[0] }]} unit={log ? '%' : ''} dots={d.rows.length <= 60} xScale={log ? 'log' : 'linear'} xDomain={log ? [0.01, 100] : undefined} xTicks={log ? [0.01, 0.1, 1, 10, 100] : undefined} xFormat={log ? (x) => `${x} mm` : formatDayTime} height={300} />
    </>
  );
}
