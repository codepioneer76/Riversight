'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Download, ExternalLink, Plus, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CONTROL, SelectField, TextArea, TextField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { THRESHOLD_CONFLICTS } from '@/config/demoThresholds';
import { SENSOR_METRICS } from '@/lib/constants';
import { downloadText } from '@/lib/download';
import { EQUATIONS, SOURCES } from '@/lib/research/register';
import { cn } from '@/lib/cn';
import { Inspector, InspectorSection } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { NOTE_LIMITS, NOTE_TAGS, setNotes, useNotes, type NoteTag, type ResearchNote } from './notesStore';

const OPEN = [
  'The river training methodology and its solved examples have not been supplied.',
  'Status limits have no authoritative source.',
  'The examples of the FHWA manual were compared with pictures of the printed pages, those of the CWC handbook only with its text. No person other than the author has checked either.',
  'The river centreline is accurate to 50 to 100 m only.',
];

export default function ResearchLibrary() {
  const notes = useNotes();
  const params = useSearchParams(), asked = params.toString();
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [tag, setTag] = useState<NoteTag | ''>('');
  const [editing, setEditing] = useState<string | null>(params.get('note'));
  // A second link from search, while this page is already open.
  const [opened, setOpened] = useState(asked);
  if (asked !== opened) { setOpened(asked); setQuery(params.get('q') ?? ''); setTag(''); setEditing(params.get('note')); }
  const [saved, setSaved] = useState(true);
  const match = (...t: string[]) => t.join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const equations = EQUATIONS.filter((e) => match(e.title, e.equation, e.result, e.source, ...e.usedIn));
  const sources = SOURCES.filter((s) => match(s.title, s.detail, s.use));
  const list = notes.filter((n) => (!tag || n.tag === tag) && match(n.title, n.source, n.text));
  const note = notes.find((n) => n.id === editing);
  const change = (c: Partial<ResearchNote>) => { if (note) setSaved(setNotes((l) => l.map((n) => (n.id === note.id ? { ...n, ...c, updatedAt: new Date().toISOString() } : n)))); };
  const add = () => {
    const id = crypto.randomUUID();
    setSaved(setNotes((l) => [{ id, title: 'New note', source: '', text: '', tag: 'reference', updatedAt: new Date().toISOString() }, ...l]));
    setEditing(id); setQuery(''); setTag('');
  };
  const exportNotes = () => downloadText('RIVERSIGHT research notes.md', ['# RIVERSIGHT research notes', ...notes.map((n) => `## ${n.title}\n\n${NOTE_TAGS[n.tag]}${n.source ? `. Source: ${n.source}` : ''}. Updated ${n.updatedAt.slice(0, 10)}.\n\n${n.text}`)].join('\n\n') + '\n', 'text/markdown');

  return (
    <Workspace title="Research library" data={{ kind: 'none', text: 'Where every equation and dataset in the program comes from, and your own notes.' }}
      toolbar={<><input type="search" aria-label="Search the library" placeholder="Search equations, sources and notes" value={query} onChange={(e) => setQuery(e.target.value)} className={cn(CONTROL, 'h-9 w-72 max-w-full')} /><Button variant="primary" disabled={notes.length >= NOTE_LIMITS.notes} onClick={add}><Plus size={15} aria-hidden />New note</Button><Button disabled={!notes.length} onClick={exportNotes}><Download size={15} aria-hidden />Export notes</Button></>}>
      <PaneGrid className="-m-4 lg:-m-5">
        <Pane title="Equation register" note={`${equations.length} of ${EQUATIONS.length}, taken from the program itself`} pad={false}>
          {equations.length === 0 ? <p className="type-body p-4 text-ink-2">No equation matches.</p> : (
            <Table inset caption="Equations" columns={[{ label: 'Equation' }, { label: 'As written' }, { label: 'Gives' }, { label: 'Unit' }, { label: 'Source' }, { label: 'Used in' }]}>
              {equations.map((e) => <tr key={e.id}><RowHead className="py-2">{e.title}</RowHead><Cell className="type-equation py-2 text-ink">{e.equation}</Cell><Cell className="py-2">{e.result}</Cell><Cell className="type-unit py-2">{e.unit}</Cell><Cell className="type-source py-2">{e.source}</Cell><Cell className="py-2">{e.usedIn.join(', ')}</Cell></tr>)}
            </Table>
          )}
        </Pane>
        <Pane title="Sources" pad={false}>
          <ul className="divide-y divide-line">
            {sources.map((s) => (
              <li key={s.title} className="grid grid-cols-1 gap-x-6 gap-y-1 px-5 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]">
                <div><p className="type-panel text-ink">{s.title}</p><p className="type-source text-ink-2">{s.detail}</p></div>
                <p className="type-body text-ink-2">{s.use}</p>
                {s.status === 'missing' ? <Status tone="warn">Not supplied</Status> : s.link && <a href={s.link} target="_blank" rel="noreferrer" className="type-meta flex items-center gap-1.5 text-accent underline underline-offset-2">Open<ExternalLink size={13} aria-hidden /></a>}
              </li>
            ))}
            {sources.length === 0 && <li className="type-body p-4 text-ink-2">No source matches.</li>}
          </ul>
        </Pane>
        <PaneGrid className="xl:grid-cols-[320px_minmax(0,1fr)]">
          <Pane title="Notes" note={`${notes.length} saved`} pad={false} actions={<select aria-label="Kind of note" value={tag} onChange={(e) => setTag(e.target.value as NoteTag | '')} className="type-td h-8 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="">All kinds</option>{(Object.keys(NOTE_TAGS) as NoteTag[]).map((t) => <option key={t} value={t}>{NOTE_TAGS[t]}</option>)}</select>}>
            <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
              {list.map((n) => <li key={n.id}><button type="button" aria-pressed={n.id === editing} onClick={() => setEditing(n.id)} className={cn('w-full px-4 py-2.5 text-left -outline-offset-2 hover:bg-interactive', n.id === editing && 'bg-interactive')}><span className="type-td block font-medium text-ink">{n.title || 'Untitled'}</span><span className="type-caption block text-ink-2">{NOTE_TAGS[n.tag]}, {n.updatedAt.slice(0, 10)}</span></button></li>)}
              {list.length === 0 && <li className="type-body p-4 text-ink-2">{notes.length ? 'No note matches.' : 'Record references, open questions and decisions here. Notes stay in this browser.'}</li>}
            </ul>
          </Pane>
          <Pane title={note ? 'Edit note' : 'No note open'} actions={note && <Button variant="danger" className="h-8" onClick={() => { setNotes((l) => l.filter((n) => n.id !== note.id)); setEditing(null); }}><Trash2 size={14} aria-hidden />Delete</Button>}>
            {note ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr]"><TextField label="Title" maxLength={NOTE_LIMITS.title} value={note.title} onChange={(e) => change({ title: e.target.value })} error={note.title.trim() ? undefined : 'A note without a title is not kept after you close the page.'} /><SelectField label="Kind" value={note.tag} onChange={(e) => change({ tag: e.target.value as NoteTag })}>{(Object.keys(NOTE_TAGS) as NoteTag[]).map((t) => <option key={t} value={t}>{NOTE_TAGS[t]}</option>)}</SelectField></div>
                <TextField label="Source, with page or equation number" maxLength={NOTE_LIMITS.source} value={note.source} onChange={(e) => change({ source: e.target.value })} />
                <TextArea label="Note" maxLength={NOTE_LIMITS.text} rows={8} value={note.text} onChange={(e) => change({ text: e.target.value })} />
                {!saved && <p role="alert" className="type-warning text-crit">This browser could not save the note. Export it to keep it.</p>}
              </div>
            ) : <p className="type-body text-ink-2">Choose a note, or start a new one.</p>}
          </Pane>
        </PaneGrid>
      </PaneGrid>
      <Inspector title="Open research points">
        <InspectorSection><ul className="type-body space-y-2.5 text-ink-2">{OPEN.map((o) => <li key={o} className="border-l-2 border-warn pl-3">{o}</li>)}</ul></InspectorSection>
        <InspectorSection title="Conflicts in the original limits"><ul className="type-caption space-y-2.5 text-ink-2">{THRESHOLD_CONFLICTS.map((c) => <li key={c.metric}><strong className="font-semibold text-ink">{SENSOR_METRICS.find((m) => m.key === c.metric)?.shortLabel}.</strong> {c.conflict} Now using {c.demonstrationChoice}</li>)}</ul></InspectorSection>
      </Inspector>
    </Workspace>
  );
}
