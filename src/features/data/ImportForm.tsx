'use client';
import { useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import Button from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import { MAX_DATASETS, addDataset, allDatasets } from '@/data/datasetStore';
import { cn } from '@/lib/cn';
import { KINDS, importTable, type DatasetKind, type ImportProblem } from '@/lib/datasets/dataset';

const kinds = Object.keys(KINDS) as DatasetKind[];
export const isKind = (x: string | null): x is DatasetKind => kinds.includes(x as DatasetKind);

export default function ImportForm({ initialKind, onDone }: { initialKind: DatasetKind; onDone: (id: string, message: string) => void }) {
  const [kind, setKind] = useState<DatasetKind>(initialKind);
  const [name, setName] = useState('');
  const [source, setSource] = useState('');
  const [text, setText] = useState('');
  const [problems, setProblems] = useState<ImportProblem[]>([]);
  const [missing, setMissing] = useState(false);
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const take = async (f: File | undefined) => {
    if (!f) return;
    setProblems([]);
    if (f.size > 2_000_000) return setProblems([{ row: null, message: 'The file is larger than 2 MB.' }]);
    setText(await f.text());
    if (!name) setName(f.name.replace(/\.[^.]+$/, '').slice(0, 100));
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const noSource = !name.trim() || !source.trim();
    setMissing(noSource);
    const r = importTable(text, kind);
    setProblems(r.ok ? [] : r.problems);
    if (!r.ok || noSource) return;
    if (allDatasets().length >= MAX_DATASETS) return setProblems([{ row: null, message: `You can keep up to ${MAX_DATASETS} datasets. Remove one first.` }]);
    const id = crypto.randomUUID();
    const problem = addDataset({ id, name: name.trim(), kind, source: source.trim(), columns: r.columns, rows: r.rows, importedAt: new Date().toISOString() });
    onDone(id, problem ?? `${name.trim()} imported: ${r.rows.length} rows, all valid.`);
  };
  return (
    <form onSubmit={submit} noValidate className="max-w-4xl space-y-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <SelectField label="Kind of data" value={kind} onChange={(e) => { setKind(e.target.value as DatasetKind); setProblems([]); }}>{kinds.map((k) => <option key={k} value={k}>{KINDS[k].label}</option>)}</SelectField>
        <TextField label="Name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} error={missing && !name.trim() ? 'Enter a name.' : undefined} />
        <TextField label="Source" maxLength={300} value={source} onChange={(e) => setSource(e.target.value)} error={missing && !source.trim() ? 'Enter where the data comes from.' : undefined} />
      </div>
      <p className="type-caption text-ink-2">{KINDS[kind].needs}. <button type="button" className="text-accent underline underline-offset-2" onClick={() => { setText(KINDS[kind].example); setProblems([]); }}>Show a made-up example</button></p>
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }} className={cn('rounded-control', over && 'outline-2 outline-dashed outline-accent')}>
        <TextArea label="Drop a file here, or paste its contents" rows={12} spellCheck={false} value={text} onChange={(e) => { setText(e.target.value); setProblems([]); }} />
      </div>
      <div className="flex flex-wrap gap-2"><Button type="submit" variant="primary" disabled={!text.trim()}>Check and import</Button><Button onClick={() => file.current?.click()}><FileUp size={15} aria-hidden />Choose file</Button><input ref={file} type="file" accept=".csv,.tsv,.txt,text/csv" hidden aria-label="Data file" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} /></div>
      {problems.length > 0 && <div role="alert" className="border-l-2 border-crit pl-3"><p className="type-panel text-crit">Not imported. Fix these and try again.</p><ul className="type-meta mt-1 space-y-0.5 text-ink">{problems.map((p, i) => <li key={i}>{p.row !== null && <strong className="font-semibold">Row {p.row}: </strong>}{p.message}</li>)}</ul></div>}
      <p className="type-caption text-ink-2">A file is accepted only when every row is valid. Nothing is repaired or left out without telling you.</p>
    </form>
  );
}
