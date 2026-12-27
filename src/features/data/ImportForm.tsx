'use client';
import { useMemo, useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import Button from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import { addDataset } from '@/data/datasetStore';
import { REAL_EXAMPLES, type About } from '@/data/examples';
import { cn } from '@/lib/cn';
import { CSV_LIMITS, parseCsv, toCsv, type CsvTable } from '@/lib/datasets/csv';
import { IN_METRES, KINDS, SURVEY_UNITS, describeUnits, importTable, newDataset, type Dataset, type DatasetKind, type ImportProblem, type SurveyUnit } from '@/lib/datasets/dataset';
import { parseJson } from '@/lib/datasets/json';
import CrsField from '@/components/map/CrsField';
import { guessPosition } from '@/lib/geo/points';
import { crsName, crsOf } from '@/lib/geo/project';
import SeriesImport from './SeriesImport';

const kinds = Object.keys(KINDS) as DatasetKind[];
export const isKind = (x: string | null): x is DatasetKind => kinds.includes(x as DatasetKind);
const UNIT_NAMES: Record<SurveyUnit, string> = { m: 'Metres', cm: 'Centimetres', mm: 'Millimetres', km: 'Kilometres', ft: 'Feet (0.3048 m)' };
type Read = { table: CsvTable } | { dataset: Dataset } | { geo: true } | { error: string } | null;

function read(text: string): Read {
  const t = text.trim();
  if (!t) return null;
  if (t[0] === '{' || t[0] === '[') {
    if (/"type"\s*:\s*"(FeatureCollection|Feature|Point|LineString|Polygon|Multi\w+|GeometryCollection)"/.test(t.slice(0, 2000))) return { geo: true };
    const r = parseJson(t);
    return !r.ok ? { error: r.error } : 'dataset' in r ? { dataset: r.dataset } : { table: r.table };
  }
  const r = parseCsv(text);
  return r.ok ? { table: r.table } : { error: r.error };
}

export default function ImportForm({ initialKind, onDone, onGeo }: { initialKind: DatasetKind; onDone: (id: string, message: string) => void; onGeo: (text: string, name: string) => Promise<string | null> }) {
  const [kind, setKind] = useState<DatasetKind>(initialKind);
  const [text, setText] = useState('');
  const [file, setFile] = useState<{ name: string; n: number; about?: About }>({ name: '', n: 0 });
  const [tooLarge, setTooLarge] = useState(false);
  const [over, setOver] = useState(false);
  const [message, setMessage] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => read(text), [text]);

  const take = async (f: File | undefined) => {
    if (!f) return;
    setMessage(''); setTooLarge(f.size > CSV_LIMITS.bytes);
    if (f.size > CSV_LIMITS.bytes) return;
    setText(await f.text());
    setFile((p) => ({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 100), n: p.n + 1 }));
  };
  const example = REAL_EXAMPLES[kind];
  const takeExample = async () => {
    const r = await fetch(example!.file).catch(() => null);
    if (!r?.ok) return setMessage('The example could not be read. Is the server running?');
    change(await r.text()); setFile((p) => ({ name: example!.name, n: p.n + 1, about: example }));
  };
  const change = (t: string) => { setText(t); setMessage(''); setTooLarge(false); };
  const restore = async (d: Dataset) => { const id = crypto.randomUUID(), failed = await addDataset({ ...d, id, stationId: null, history: [...d.history, { at: new Date().toISOString(), what: 'Brought in from an exported file' }] }); if (failed?.startsWith('You can keep')) setMessage(failed); else onDone(id, failed ?? `${d.name} imported with its history: ${d.rows.length} rows.`); };

  return (
    <div className="max-w-5xl space-y-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <SelectField label="Kind of data" className="w-56" value={kind} onChange={(e) => { setKind(e.target.value as DatasetKind); setMessage(''); }}>{kinds.map((k) => <option key={k} value={k}>{KINDS[k].label}</option>)}</SelectField>
          <Button variant="primary" onClick={() => input.current?.click()}><FileUp size={15} aria-hidden />Choose file</Button><input ref={input} type="file" accept=".csv,.tsv,.txt,.json,.geojson,text/csv,application/json" hidden aria-label="Data file" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} />
          {file.name && text && <span className="type-meta pb-2 text-ink-2">{file.name}</span>}
        </div>
        <p className="type-caption text-ink-2">{KINDS[kind].needs}. CSV, TSV or JSON, up to 8 MB, {CSV_LIMITS.rows.toLocaleString('en-IN')} rows and {CSV_LIMITS.columns} columns. <button type="button" className="text-accent underline underline-offset-2" onClick={() => { change(KINDS[kind].example); setFile((p) => ({ name: 'Made-up example', n: p.n + 1 })); }}>Show a made-up example</button>{example && <> or <button type="button" className="text-accent underline underline-offset-2" onClick={() => void takeExample()}>load a real record</button> ({example.what})</>}</p>
        <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }} className={cn('rounded-control', over && 'outline-2 outline-dashed outline-accent')}>
          {text.length > 200_000 ? <p className="type-body border border-line bg-canvas p-3 text-ink-2">{(text.length / 1e6).toFixed(1)} MB read. It is too long to show here. <button type="button" className="text-accent underline underline-offset-2" onClick={() => change('')}>Clear</button></p>
            : <TextArea label="Drop a file here, or paste its contents" rows={text ? 6 : 10} spellCheck={false} value={text} onChange={(e) => change(e.target.value)} />}
        </div>
        {(tooLarge || (parsed && 'error' in parsed)) && <p role="alert" className="type-body text-crit">{tooLarge ? 'The file is larger than 8 MB. Split it, or keep only the columns you need.' : (parsed as { error: string }).error}</p>}
        {message && <p role="alert" className="type-body text-crit">{message}</p>}
      </div>
      {parsed && 'geo' in parsed && <div className="border-l-2 border-info pl-3"><p className="type-body text-ink">This is GeoJSON, which belongs on the map.</p><Button className="mt-2" onClick={async () => setMessage((await onGeo(text, file.name || 'Imported layer')) ?? '')}>Add it to the GIS studio</Button></div>}
      {parsed && 'dataset' in parsed && <div className="border-l-2 border-info pl-3"><p className="type-body text-ink">This is a dataset exported from RIVERSIGHT: {parsed.dataset.name}, {parsed.dataset.rows.length} rows. {parsed.dataset.source}</p><Button variant="primary" className="mt-2" onClick={() => void restore(parsed.dataset)}>Import it with its history</Button></div>}
      {parsed && 'table' in parsed && (kind === 'time-series'
        ? (parsed.table.header.length < 2 ? <p role="alert" className="type-body text-crit">A time series needs a time column and at least one more.</p> : <SeriesImport key={`${file.n}:${parsed.table.header.join('|')}`} table={parsed.table} fileName={file.name} about={file.about} onDone={onDone} />)
        : <NumbersImport key={`${file.n}:${kind}`} kind={kind} text={text} table={parsed.table} fileName={file.name} about={file.about} onDone={onDone} />)}
    </div>
  );
}

function NumbersImport({ kind, text, table, fileName, about, onDone }: { kind: Exclude<DatasetKind, 'time-series'>; text: string; table: CsvTable; fileName: string; about?: About; onDone: (id: string, message: string) => void }) {
  const [name, setName] = useState(fileName), [source, setSource] = useState(about?.source ?? ''), [datum, setDatum] = useState(about?.datum ?? '');
  const [problems, setProblems] = useState<ImportProblem[]>([]), [missing, setMissing] = useState(false), [units, setUnits] = useState(IN_METRES), [crs, setCrs] = useState(about?.crs ?? '');
  const place = guessPosition(table.header), hasPlace = kind === 'reach-survey' && place.x >= 0 && place.y >= 0, positions = hasPlace && crs !== 'none' ? crsOf(crs) : null;
  const lengths = kind === 'gradation' ? [] : kind === 'reach-survey' ? (['chainage', 'distance', 'elevation'] as const) : (['distance', 'elevation'] as const), converted = kind === 'gradation' ? '' : describeUnits(kind, units);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lacks = !name.trim() || !source.trim() || (hasPlace && !crs);
    setMissing(lacks);
    const r = importTable(/^\s*[[{]/.test(text) ? toCsv(table.header, table.rows) : text, kind, units, positions);
    setProblems(r.ok ? [] : r.problems);
    if (!r.ok || lacks) return;
    const id = crypto.randomUUID();
    const failed = await addDataset(newDataset({ id, name: name.trim(), kind, source: source.trim(), columns: r.columns, rows: r.rows, datum: datum.trim(), ...((converted || positions) && { history: [{ at: new Date().toISOString(), what: ['Added', converted && `Converted to metres: ${converted}`, positions && `Positions read as ${crsName(positions)}${positions.kind === 'utm' ? ', and converted to longitude and latitude' : ''}`].filter(Boolean).join('. ') }] }) }));
    if (failed?.startsWith('You can keep')) return setProblems([{ row: null, message: failed }]);
    onDone(id, failed ?? `${name.trim()} imported: ${r.rows.length} rows, all valid.${converted ? ' Lengths were converted to metres.' : ''}`);
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <TextField label="Name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} error={missing && !name.trim() ? 'Enter a name.' : undefined} />
        <TextField label="Source" maxLength={300} value={source} onChange={(e) => setSource(e.target.value)} error={missing && !source.trim() ? 'Enter where the data comes from.' : undefined} />
        {kind !== 'gradation' && <TextField label="Height reference, if known" maxLength={300} placeholder="For example mean sea level" value={datum} onChange={(e) => setDatum(e.target.value)} />}
        {lengths.map((k) => <SelectField key={k} label={`${k[0].toUpperCase()}${k.slice(1)} is in`} value={units[k]} onChange={(e) => setUnits({ ...units, [k]: e.target.value as SurveyUnit })}>{(Object.keys(SURVEY_UNITS) as SurveyUnit[]).map((u) => <option key={u} value={u}>{UNIT_NAMES[u]}</option>)}</SelectField>)}
        {hasPlace && <CrsField label={`Positions in “${table.header[place.x]}” and “${table.header[place.y]}” are`} value={crs} onChange={setCrs} none="Leave the positions out" error={missing && !crs ? 'Choose one. A wrong zone puts the survey in the wrong place.' : undefined} />}
      </div>
      <Button type="submit" variant="primary">Check and import</Button>
      {problems.length > 0 && <div role="alert" className="border-l-2 border-crit pl-3"><p className="type-panel text-crit">Not imported. Fix these and try again.</p><ul className="type-meta mt-1 space-y-0.5 text-ink">{problems.map((p, i) => <li key={i}>{p.row !== null && <strong className="font-semibold">Row {p.row}: </strong>}{p.message}</li>)}</ul></div>}
      <p className="type-caption text-ink-2">Accepted only when every row is valid. Nothing is repaired or left out.{converted && ` Kept in metres: ${converted}. The history notes this.`}</p>
    </form>
  );
}
