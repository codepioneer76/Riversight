'use client';
import { useMemo, useRef, useState } from 'react';
import { ChevronRight, Download, FileCheck2, Link2, Plus, Trash2, Upload } from 'lucide-react';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { siteConfig } from '@/config/siteConfig';
import { MAX_EXTRACTIONS, changeExtraction, extractionCollection, useExtractions } from '@/data/extractionStore';
import { addDraft, useMethods } from '@/data/methodStore';
import { cn } from '@/lib/cn';
import { downloadText, fileName } from '@/lib/download';
import { toHtml, toMarkdown } from '@/lib/report/document';
import { KIND_LABEL, agreedMethod, compareExtractions, exportDraft, extractionReport, importDraft, needsDecision, practiceDraft, readerKit, resolutionOf, statusText, tally, type Extraction, type Item, type MethodDraft, type Resolution } from '@/lib/river-training';

const FROM_FILE = 'file';
const saveKit = () => downloadText('RIVERSIGHT reader kit.md', readerKit(exportDraft(practiceDraft('example', '2026-01-01'))), 'text/markdown');

/** Two readings of the reference, made separately, compared item by item. Nothing here decides which one is right. */
export default function ExtractionPanel({ onAgreed }: { onAgreed: () => void }) {
  const all = useExtractions(), [openId, setOpenId] = useState<string | null>(null), [adding, setAdding] = useState(false);
  const current = all.find((x) => x.id === openId) ?? all.at(-1);
  return (
    <PaneGrid>
      <Pane title="Two readings of the same reference" note="Made separately, then compared" actions={<Button className="h-8" onClick={saveKit}><Download size={14} aria-hidden />Reader kit</Button>}>
        <p className="type-body max-w-3xl text-ink-2">Give the reader kit and the reference to each reader, for example Claude and ChatGPT. Neither should see the other’s file before both are finished. Then compare the two files here, settle each difference by looking at the original page, and make the agreed method.</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          {all.length > 0 && <SelectField label="Comparison" className="w-72 max-w-full" value={current?.id ?? ''} onChange={(e) => { setOpenId(e.target.value); setAdding(false); }}>{all.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</SelectField>}
          {!(adding || all.length === 0) && <Button disabled={all.length >= MAX_EXTRACTIONS} onClick={() => setAdding(true)}><Plus size={15} aria-hidden />New comparison</Button>}
        </div>
      </Pane>
      {(adding || all.length === 0) && <NewComparison onCancel={all.length ? () => setAdding(false) : null} onDone={(id) => { setOpenId(id); setAdding(false); }} />}
      {current && !adding && <Comparison key={current.id} x={current} onAgreed={onAgreed} />}
    </PaneGrid>
  );
}

function ReadingPicker({ label, value, onChange }: { label: string; value: MethodDraft | null; onChange: (d: MethodDraft | null) => void }) {
  const { drafts } = useMethods(), file = useRef<HTMLInputElement>(null), [error, setError] = useState(''), [from, setFrom] = useState('');
  const read = async (f: File | undefined) => { if (!f) return; const r = f.size > 1_000_000 ? { ok: false as const, error: 'The file is too large to be a method.' } : importDraft(await f.text()); setError(r.ok ? '' : r.error); onChange(r.ok ? r.draft : null); setFrom(r.ok ? FROM_FILE : ''); };
  return (
    <div className="flex items-end gap-2">
      <SelectField label={label} error={error} className="min-w-0 flex-1" value={from} onChange={(e) => { setFrom(e.target.value); setError(''); onChange(drafts.find((d) => d.id === e.target.value) ?? null); }}><option value="">Choose a method or a file</option>{from === FROM_FILE && value && <option value={FROM_FILE}>{value.title}, from a file</option>}{drafts.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</SelectField>
      <Button onClick={() => file.current?.click()}><Upload size={15} aria-hidden />File</Button>
      <input ref={file} type="file" accept=".json,application/json" hidden aria-label={`${label}, file`} onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}

function NewComparison({ onCancel, onDone }: { onCancel: (() => void) | null; onDone: (id: string) => void }) {
  const [title, setTitle] = useState(''), [a, setA] = useState<MethodDraft | null>(null), [b, setB] = useState<MethodDraft | null>(null), [nameA, setNameA] = useState('Claude'), [nameB, setNameB] = useState('ChatGPT'), [problem, setProblem] = useState('');
  const start = async () => {
    if (!a || !b) return setProblem('Choose both readings.');
    if (!nameA.trim() || !nameB.trim() || nameA.trim() === nameB.trim()) return setProblem('Give the two readers different names.');
    const at = new Date().toISOString(), id = crypto.randomUUID();
    const saved = await extractionCollection.put({ id, title: title.trim() || a.title, readerA: nameA.trim(), readerB: nameB.trim(), a: structuredClone(a), b: structuredClone(b), links: [], resolutions: {}, createdAt: at, updatedAt: at });
    if (!saved) return setProblem('This browser has no room to save it.');
    onDone(id);
  };
  return (
    <Pane title="New comparison">
      <form className="grid max-w-4xl grid-cols-1 gap-3 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void start(); }}>
        <TextField label="Name of the method" maxLength={300} className="md:col-span-2" value={title} placeholder={a?.title ?? ''} onChange={(e) => setTitle(e.target.value)} />
        <TextField label="First reader" maxLength={60} value={nameA} onChange={(e) => setNameA(e.target.value)} /><ReadingPicker label="First reading" value={a} onChange={setA} />
        <TextField label="Second reader" maxLength={60} value={nameB} onChange={(e) => setNameB(e.target.value)} /><ReadingPicker label="Second reading" value={b} onChange={setB} />
        {problem && <p role="alert" className="type-warning text-crit md:col-span-2">{problem}</p>}
        <div className="flex gap-2 md:col-span-2"><Button type="submit" variant="primary">Compare</Button>{onCancel && <Button onClick={onCancel}>Cancel</Button>}</div>
      </form>
    </Pane>
  );
}

type Show = 'open' | 'different' | 'all';
function Comparison({ x, onAgreed }: { x: Extraction; onAgreed: () => void }) {
  const items = useMemo(() => compareExtractions(x), [x]), t = tally(x, items);
  const [show, setShow] = useState<Show>(t.open ? 'open' : 'all'), [by, setBy] = useState(''), [said, setSaid] = useState(''), [asking, setAsking] = useState(false);
  const listed = items.filter((i) => show === 'all' || (show === 'different' ? i.status !== 'agree' : needsDecision(i) && !resolutionOf(x, i)));
  const settle = (i: Item, r: Omit<Resolution, 'at' | 'mark'> | null) => { const rest = { ...x.resolutions }; delete rest[i.id]; void changeExtraction(x, { resolutions: r ? { ...rest, [i.id]: { ...r, at: new Date().toISOString(), mark: i.mark } } : rest }); };
  const make = () => {
    const d = agreedMethod(x, crypto.randomUUID(), new Date().toISOString());
    if (!d) return setSaid('Settle every open item first.');
    if (!addDraft({ ...d, title: `${x.title}, agreed` })) return setSaid('There is no room for another method. Delete one first.');
    onAgreed();
  };
  const report = (kind: 'html' | 'md') => { const doc = { ...extractionReport(x, siteConfig.version), author: by }; downloadText(fileName(doc.title, kind), kind === 'html' ? toHtml(doc) : toMarkdown(doc), kind === 'html' ? 'text/html' : 'text/markdown'); };
  return (
    <>
      <Pane title={x.title} note={`${x.readerA} and ${x.readerB}`} actions={<><Button className="h-8" onClick={() => report('html')}><Download size={14} aria-hidden />Report</Button><Button className="h-8" onClick={() => report('md')}>Markdown</Button>{asking ? <><Button className="h-8" variant="danger" onClick={() => void extractionCollection.remove(x.id)}>Delete comparison</Button><Button className="h-8" onClick={() => setAsking(false)}>Keep it</Button></> : <Button className="h-8 px-2" variant="danger" aria-label="Delete comparison" title="Delete comparison" onClick={() => setAsking(true)}><Trash2 size={14} /></Button>}</>}>
        <dl className="flex flex-wrap gap-x-8 gap-y-2">{([['Agree', t.agree], ['Worded differently', t.wording], ['Settled', t.settled], ['Open', t.open], ['Items', t.total]] as const).map(([k, v]) => <div key={k}><dt className="type-metric text-ink-2">{k}</dt><dd className={cn('type-value', k === 'Open' && v > 0 ? 'text-warn' : 'text-ink')}>{v}</dd></div>)}</dl>
        <div className="mt-4 flex flex-wrap items-center gap-3"><Button variant="primary" disabled={t.open > 0} onClick={make}><FileCheck2 size={15} aria-hidden />Make the agreed method</Button><p className="type-caption text-ink-2">{t.open ? `${t.open} ${t.open === 1 ? 'item needs' : 'items need'} a decision first.` : 'Every item is settled. The agreed method becomes version 1.0.0 and stays under review.'}</p></div>
        {said && <p role="status" className="type-meta mt-2 text-ink">{said}</p>}
        <p className="type-caption mt-2 text-ink-2">If both readings are wrong, correct one of them in the Methodology stage and make a new comparison.</p>
      </Pane>
      <Pane title="Items" pad={false} actions={<div role="group" aria-label="Show" className="flex rounded-control border border-line-strong/60">{(['open', 'different', 'all'] as const).map((s) => <button key={s} type="button" aria-pressed={show === s} onClick={() => setShow(s)} className={cn('type-meta h-8 px-3', show === s ? 'bg-interactive text-ink' : 'text-ink-2 hover:text-ink')}>{{ open: 'Open', different: 'Not identical', all: 'All' }[s]}</button>)}</div>}>
        {listed.length === 0 ? <p className="type-body p-4 text-ink-2">{show === 'open' ? 'Nothing is open.' : 'The two readings are identical.'}</p>
          : <ul className="divide-y divide-line">{listed.map((i) => <ItemRow key={`${i.id}${i.mark}`} x={x} item={i} items={items} by={by} onBy={setBy} onSettle={(r) => settle(i, r)} />)}</ul>}
      </Pane>
    </>
  );
}

function ItemRow({ x, item: i, items, by, onBy, onSettle }: { x: Extraction; item: Item; items: Item[]; by: string; onBy: (s: string) => void; onSettle: (r: Omit<Resolution, 'at' | 'mark'> | null) => void }) {
  const done = resolutionOf(x, i), needs = needsDecision(i), [open, setOpen] = useState(needs && !done), [choice, setChoice] = useState<Resolution['choice'] | null>(null), [basis, setBasis] = useState(''), [problem, setProblem] = useState('');
  const others = i.status === 'only-a' || i.status === 'only-b' ? items.filter((o) => o.kind === i.kind && o.status === (i.status === 'only-a' ? 'only-b' : 'only-a')) : [];
  const pair = (id: string) => { const o = others.find((y) => y.id === id); if (o) void changeExtraction(x, { links: [...x.links, { kind: i.kind, a: (i.a ?? o.a)!, b: (i.b ?? o.b)! }] }); };
  const save = () => { if (!choice) return setProblem('Choose what to keep.'); if (!basis.trim()) return setProblem('Say what you looked at, for example "p. 42 of the original".'); if (!by.trim()) return setProblem('Enter who decided.'); setProblem(''); onSettle({ choice, basis: basis.trim(), by: by.trim() }); setOpen(false); };
  const options: Array<[Resolution['choice'], string]> = [...(i.a ? [['a', `As read by ${x.readerA}`] as [Resolution['choice'], string]] : []), ...(i.b ? [['b', `As read by ${x.readerB}`] as [Resolution['choice'], string]] : []), ...(i.kind === 'reference' ? [] : [['omit', 'Leave it out'] as [Resolution['choice'], string]])];
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-interactive/50">
        <ChevronRight size={15} aria-hidden className={cn('shrink-0 text-ink-2 transition-transform', open && 'rotate-90')} />
        <span className="type-meta w-32 shrink-0 text-ink-2">{KIND_LABEL[i.kind]}</span><span className="type-td min-w-0 flex-1 truncate font-medium text-ink">{i.label}</span>
        <Status tone={needs ? (done ? 'ok' : 'warn') : i.status === 'wording' ? 'info' : 'ok'}>{needs && done ? 'Settled' : statusText(x, i.status)}</Status>
      </button>
      {open && <div className="space-y-3 border-t border-line bg-canvas/40 px-4 py-3 pl-11">
        {i.fields.length > 0 && <Table inset caption={`${KIND_LABEL[i.kind]} ${i.label}`} columns={[{ label: 'What' }, { label: x.readerA }, { label: x.readerB }, { label: 'Outcome' }]}>{i.fields.map((f) => (
          <tr key={f.name}><RowHead className="py-2 align-top">{f.name}</RowHead><Cell className="whitespace-pre-wrap py-2 align-top">{f.a || 'blank'}</Cell><Cell className="whitespace-pre-wrap py-2 align-top">{f.b || 'blank'}</Cell><Cell className="py-2 align-top"><Status tone={f.same ? 'ok' : f.matters ? 'warn' : 'info'}>{f.same ? 'Same' : f.matters ? 'Different' : 'Wording'}</Status>{f.note && <span className="type-caption block text-ink-2">{f.note}</span>}</Cell></tr>))}</Table>}
        {others.length > 0 && !done && <label className="type-metric flex flex-wrap items-center gap-2 text-ink-2"><Link2 size={14} aria-hidden />It is the same as<select defaultValue="" onChange={(e) => pair(e.target.value)} className="type-td h-8 max-w-72 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="">Choose, if another symbol was used</option>{others.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>}
        {needs && done && <p className="type-body flex flex-wrap items-center gap-3 text-ink">{options.find(([c]) => c === done.choice)?.[1]}. {done.basis} <span className="type-caption text-ink-2">{done.by}, {done.at.slice(0, 10)}</span><Button className="h-8" onClick={() => onSettle(null)}>Decide again</Button></p>}
        {needs && !done && <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <fieldset className="flex flex-wrap gap-x-5 gap-y-1"><legend className="type-metric mb-1 text-ink-2">Keep</legend>{options.map(([c, label]) => <label key={c} className="type-td flex items-center gap-2 text-ink"><input type="radio" name={`keep-${i.id}`} checked={choice === c} onChange={() => setChoice(c)} className="size-4 accent-(--rs-accent)" />{label}</label>)}</fieldset>
          <div className="flex flex-wrap items-end gap-3"><TextField label="Decided by looking at" placeholder="p. 42 of the original" className="w-72 max-w-full" maxLength={1000} value={basis} onChange={(e) => setBasis(e.target.value)} /><TextField label="Decided by" className="w-44" maxLength={120} value={by} onChange={(e) => onBy(e.target.value)} /><Button type="submit">Save decision</Button></div>
          {problem && <p role="alert" className="type-caption text-crit">{problem}</p>}
        </form>}
      </div>}
    </li>
  );
}
