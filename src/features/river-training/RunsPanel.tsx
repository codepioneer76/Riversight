'use client';
import { useMemo, useState } from 'react';
import { Download, RotateCcw, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import Status, { type Tone } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { runCollection, useRuns } from '@/data/runStore';
import { cn } from '@/lib/cn';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText, fileName } from '@/lib/download';
import { compareRuns, markOfRun, repeatRun, type SavedRun } from '@/lib/river-training';
import TraceTable from './TraceTable';
import { showNumber } from './format';

const STATUS: Record<SavedRun['status'], [Tone, string]> = { completed: ['ok', 'Completed'], failed: ['crit', 'Stopped'], 'invalid-input': ['crit', 'Input refused'] };
const MOST = 5;

function useRepeat(run: SavedRun | undefined) { return useMemo(() => (run ? repeatRun(run) : null), [run]); }

/** Calculations kept with their method and inputs: open one, repeat it, or set several side by side. */
export default function RunsPanel() {
  const runs = useRuns().toReversed();
  const [query, setQuery] = useState(''), [chosen, setChosen] = useState<string[]>([]), [open, setOpen] = useState<string | null>(null), [asking, setAsking] = useState(false);
  const words = query.trim().toLowerCase(), shown = runs.filter((r) => `${r.name} ${r.caseName} ${r.method.title}`.toLowerCase().includes(words));
  const picked = chosen.flatMap((id) => runs.find((r) => r.id === id) ?? []), run = runs.find((r) => r.id === open);
  const again = useRepeat(run);
  if (runs.length === 0) return <p className="type-body p-5 text-ink-2">No run is saved yet. In Calculate, fill in every input and choose “Save this run”. The run then keeps the method, the inputs and the results together.</p>;
  const rows = compareRuns(picked), cell = (r: (typeof rows)[number], i: number) => (r.values[i] === null ? '–' : showNumber(Number(r.values[i]!.toPrecision(7))));
  const change = (v: number | null, a: number | null) => (v === null || a === null || a === 0 ? '' : ` (${v >= a ? '+' : '−'}${Math.abs(((v - a) / a) * 100).toFixed(1)}%)`);
  return (
    <PaneGrid>
      <Pane title="Saved runs" note={`${runs.length}. Tick up to ${MOST} to compare them.`} pad={false}>
        <div className="border-b border-line px-4 py-2"><input type="search" aria-label="Search runs" placeholder="Search runs, cases and methods" value={query} onChange={(e) => setQuery(e.target.value)} className={cn(CONTROL, 'h-8 max-w-72')} /></div>
        <Table inset caption="Saved runs" columns={[{ label: 'Compare' }, { label: 'Run' }, { label: 'Case' }, { label: 'Method' }, { label: 'Saved' }, { label: 'Outcome' }]}>
          {shown.map((r) => <tr key={r.id} className={r.id === open ? 'bg-interactive/50' : undefined}><Cell className="py-2"><input type="checkbox" aria-label={`Compare ${r.name}`} checked={chosen.includes(r.id)} disabled={!chosen.includes(r.id) && picked.length >= MOST} onChange={() => setChosen(chosen.includes(r.id) ? chosen.filter((x) => x !== r.id) : [...chosen, r.id])} className="size-4 accent-(--rs-accent)" /></Cell><RowHead className="py-2"><button type="button" onClick={() => { setOpen(r.id === open ? null : r.id); setAsking(false); }} className="text-left text-accent underline-offset-2 hover:underline">{r.name}</button></RowHead><Cell className="py-2">{r.caseName}</Cell><Cell className="py-2">{r.method.title}, {r.method.version}</Cell><Cell className="whitespace-nowrap py-2">{new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</Cell><Cell className="py-2"><Status tone={STATUS[r.status][0]}>{STATUS[r.status][1]}</Status></Cell></tr>)}
        </Table>
        {shown.length === 0 && <p className="type-body p-4 text-ink-2">No run matches.</p>}
      </Pane>
      {picked.length > 1 && <Pane title="Side by side" note={`Percentages are against ${picked[0].name}`} pad={false} actions={<Button className="h-8" onClick={() => downloadText('Runs compared.csv', toCsv(['kind', 'symbol', 'name', 'unit', ...picked.map((r) => r.name)], rows.map((r) => [r.kind, r.id, r.name, r.unit === '1' ? '' : r.unit, ...r.values.map((v) => v ?? '')])), 'text/csv')}><Download size={14} aria-hidden />CSV</Button>}>
        {new Set(picked.map((r) => r.fingerprint)).size > 1 && <p className="type-meta border-b border-line px-4 py-2 text-warn">These runs used different methods or versions, so a difference may come from the method and not from the inputs.</p>}
        <Table inset caption="Runs side by side" columns={[{ label: 'Value' }, { label: 'Unit' }, ...picked.map((r) => ({ label: r.name, numeric: true }))]}>
          {rows.map((r, k) => { const differs = r.values.some((v) => v !== r.values[0]); return <tr key={`${r.kind}${r.id}${r.unit}`} className={cn(rows[k - 1]?.kind === 'input' && r.kind === 'result' && 'border-t-2 border-t-line-strong')}><RowHead className="py-2">{r.id}<span className="type-caption ml-2 font-normal text-ink-2">{r.name}{r.kind === 'input' && ', input'}</span></RowHead><Cell className="py-2">{r.unit === '1' ? '' : r.unit}</Cell>{r.values.map((v, i) => <Cell key={i} numeric className={cn('py-2', differs && 'font-semibold')}>{cell(r, i)}{i > 0 && <span className="type-caption font-normal text-ink-2">{change(v, r.values[0])}</span>}</Cell>)}</tr>; })}
        </Table>
      </Pane>}
      {run && again && <Pane key={run.id} title={run.name} note={`${run.caseName}. Repeat mark ${markOfRun(run)}, ${run.at.slice(0, 16).replace('T', ' ')} UTC, RIVERSIGHT ${run.appVersion}`} actions={<><Button className="h-8" onClick={() => downloadText(fileName(run.name, 'json'), JSON.stringify({ format: 'riversight-run-1', notice: 'Research software output. Not an approved river design.', mark: markOfRun(run), run }, null, 1), 'application/json')}><Download size={14} aria-hidden />JSON</Button>{asking ? <><Button className="h-8" variant="danger" onClick={() => { void runCollection.remove(run.id); setOpen(null); }}>Delete run</Button><Button className="h-8" onClick={() => setAsking(false)}>Keep it</Button></> : <Button className="h-8" variant="danger" onClick={() => setAsking(true)}><Trash2 size={14} aria-hidden />Delete</Button>}</>}>
        <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2"><label className="type-metric text-ink-2">Name<input maxLength={160} defaultValue={run.name} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== run.name) void runCollection.put({ ...run, name }); }} className={cn(CONTROL, 'mt-1 h-9')} /></label><label className="type-metric text-ink-2">Notes<input maxLength={4000} defaultValue={run.notes} onBlur={(e) => { if (e.target.value !== run.notes) void runCollection.put({ ...run, notes: e.target.value }); }} className={cn(CONTROL, 'mt-1 h-9')} /></label></div>
        <p className="type-meta mb-4 flex flex-wrap items-center gap-2 text-ink"><RotateCcw size={14} aria-hidden className="text-ink-2" />{again.same ? <Status tone="ok">Repeated now with its own copy of the method: identical, digit for digit</Status> : <><Status tone="crit">Repeated now, and the results differ</Status> {again.differences.slice(0, 5).join(' ')}</>}</p>
        {again.result && <TraceTable result={again.result} />}
      </Pane>}
    </PaneGrid>
  );
}
