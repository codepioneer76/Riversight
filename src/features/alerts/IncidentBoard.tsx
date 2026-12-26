'use client';
import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import Split from '@/components/ui/Split';
import Status, { type Tone } from '@/components/ui/Status';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { INCIDENT_LIMITS, INCIDENT_STATUS, changeIncident, incidentText, isDue, logIncident, removeIncident, useIncidents, type Incident, type IncidentStatus } from '@/data/incidentStore';
import { findStation } from '@/data/stationStore';
import { cn } from '@/lib/cn';
import { downloadText, fileName } from '@/lib/download';

const TONE: Record<IncidentStatus, Tone> = { open: 'warn', investigating: 'info', resolved: 'ok' };
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export default function IncidentBoard({ selected, onSelect }: { selected: string | null; onSelect: (id: string | null) => void }) {
  const incidents = useIncidents();
  const [filter, setFilter] = useState<IncidentStatus[]>([]), [query, setQuery] = useState('');
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [today] = useState(() => new Date().toLocaleDateString('en-CA'));
  const words = query.trim().toLowerCase();
  const shown = incidents.filter((i) => (!filter.length || filter.includes(i.status)) && `${i.title} ${i.owner} ${i.notes.map((n) => n.text).join(' ')}`.toLowerCase().includes(words));
  const i = incidents.find((x) => x.id === selected) ?? shown[0];
  if (incidents.length === 0) return <p className="type-body max-w-[75ch] p-5 text-ink-2">No incidents yet. In Limit events, filter to the events that belong together and choose “Open incident from shown”. The incident then keeps those events, who is responsible, and a dated log.</p>;
  const change = (c: Partial<Incident>) => changeIncident(i!.id, c);

  return (
    <Split id="incident-list" label="Width of the incident list" axis="x" sized="before" initial={320} min={220} max={520}
      before={<div className="flex min-h-0 flex-1 flex-col bg-chrome"><div className="space-y-2 border-b border-line p-3"><input type="search" aria-label="Search incidents" placeholder="Search titles, people and log" value={query} onChange={(e) => setQuery(e.target.value)} className="type-td h-9 w-full rounded-control border border-line-strong bg-canvas px-3 text-ink" /><ToggleGroup label="Filter by status" options={(Object.keys(INCIDENT_STATUS) as IncidentStatus[]).map((value) => ({ value, label: `${INCIDENT_STATUS[value]} ${incidents.filter((x) => x.status === value).length}` }))} selected={filter} onToggle={(f) => setFilter((l) => (l.includes(f) ? l.filter((x) => x !== f) : [...l, f]))} /></div>
        <ul className="flex-1 divide-y divide-line overflow-y-auto">{shown.map((x) => <li key={x.id}><button type="button" aria-pressed={x.id === i?.id} onClick={() => { onSelect(x.id); setConfirming(false); }} className={cn('w-full border-l-2 px-4 py-2.5 text-left -outline-offset-2', x.id === i?.id ? 'border-accent bg-interactive' : 'border-transparent hover:bg-interactive/60')}><span className="flex justify-between gap-3"><Status tone={TONE[x.status]}>{INCIDENT_STATUS[x.status]}</Status><span className={cn('type-caption capitalize', x.severity === 'critical' ? 'text-crit' : 'text-warn')}>{x.severity}</span></span><span className="type-td block font-medium text-ink">{x.title}</span><span className="type-caption block text-ink-2">{x.events.length} events, updated {when(x.updatedAt)}</span>{isDue(x, today) && <Status tone="warn">Look again</Status>}</button></li>)}
          {shown.length === 0 && <li className="type-body p-4 text-ink-2">No incident matches.</li>}</ul></div>}
      after={i ? (
        <div key={i.id} className="animate-reveal flex-1 divide-y divide-line overflow-y-auto bg-surface">
          <div className="space-y-3 p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <TextField label="Title" className="md:col-span-3" maxLength={INCIDENT_LIMITS.title} value={i.title} onChange={(e) => change({ title: e.target.value })} error={i.title.trim() ? undefined : 'Enter a title, or the incident will not be kept.'} />
              <SelectField label="Status" value={i.status} onChange={(e) => { const status = e.target.value as IncidentStatus; logIncident(i, { status }, i.status === 'resolved' ? `Opened again as ${INCIDENT_STATUS[status].toLowerCase()}.` : `Status changed to ${INCIDENT_STATUS[status].toLowerCase()}.`); }}>{Object.entries(INCIDENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
              <SelectField label="Severity" value={i.severity} onChange={(e) => logIncident(i, { severity: e.target.value as Incident['severity'] }, `Severity changed to ${e.target.value}.`)}><option value="warning">Warning</option><option value="critical">Critical</option></SelectField>
              <TextField label="Responsible" maxLength={INCIDENT_LIMITS.owner} defaultValue={i.owner} onBlur={(e) => { const owner = e.target.value.trim(); if (owner !== i.owner) logIncident(i, { owner }, owner ? `Responsible: ${owner}.` : 'Nobody is responsible now.'); }} />
              <TextField label="Next look on" type="date" value={i.reviewOn} onChange={(e) => change({ reviewOn: e.target.value })} />
              <div className="md:col-span-2 md:self-end">{isDue(i, today) && <Status tone="warn">The day for the next look has come</Status>}{i.status === 'resolved' && !(i.cause.trim() && i.outcome.trim()) && <Status tone="warn">Closed without {i.cause.trim() ? 'saying what was done' : i.outcome.trim() ? 'a cause' : 'a cause or what was done'}</Status>}</div>
              <TextArea label="Cause" rows={2} maxLength={INCIDENT_LIMITS.summary} value={i.cause} onChange={(e) => change({ cause: e.target.value })} className="[&_textarea]:min-h-16" />
              <TextArea label="What was done" rows={2} maxLength={INCIDENT_LIMITS.summary} value={i.outcome} onChange={(e) => change({ outcome: e.target.value })} className="md:col-span-2 [&_textarea]:min-h-16" />
            </div>
            <div className="flex items-center justify-between gap-3"><p className="type-caption text-ink-2">Opened {when(i.createdAt)}{i.stationId && `, ${findStation(i.stationId)?.name}`}</p>{confirming ? <span className="flex gap-2"><Button variant="danger" className="h-8" onClick={() => { removeIncident(i.id); onSelect(null); setConfirming(false); }}>Delete incident</Button><Button className="h-8" onClick={() => setConfirming(false)}>Keep it</Button></span> : <span className="flex gap-2"><Button className="h-8" onClick={() => downloadText(fileName(i.title, 'txt'), incidentText(i, (id) => findStation(id)?.name ?? 'Unknown station'), 'text/plain')}><Download size={14} aria-hidden />Export</Button><Button variant="danger" className="h-8" onClick={() => setConfirming(true)}><Trash2 size={14} aria-hidden />Delete</Button></span>}</div>
          </div>
          <div className="grid grid-cols-1 gap-px bg-line xl:grid-cols-2">
            <section className="bg-surface p-4"><h2 className="type-panel mb-2 text-ink">Log</h2>
              <form onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; logIncident(i, {}, note.trim()); setNote(''); }}><TextArea label="New entry" rows={2} maxLength={INCIDENT_LIMITS.note} value={note} onChange={(e) => setNote(e.target.value)} className="[&_textarea]:min-h-16" /><Button type="submit" className="mt-2 h-8" disabled={!note.trim()}>Add entry</Button></form>
              <ol className="mt-4 border-l border-line-strong/60">{i.notes.map((n) => <li key={n.id} className="relative pb-3 pl-4"><span aria-hidden className="absolute -left-[4.5px] top-1.5 size-2 rounded-full bg-line-strong" /><p className="type-caption text-ink-2">{when(n.at)}{n.by && `, ${n.by}`}</p><p className="type-body whitespace-pre-wrap text-ink">{n.text}</p></li>)}</ol></section>
            <section className="bg-surface p-4"><h2 className="type-panel mb-2 text-ink">Events in this incident</h2><ul className="divide-y divide-line">{i.events.map((e) => <li key={e.id} className="py-1.5"><p className="type-meta text-ink">{e.text}</p><p className="type-caption text-ink-2">{findStation(e.stationId)?.name}, {e.time}</p></li>)}</ul></section>
          </div>
        </div>
      ) : <p className="type-body p-5 text-ink-2">Choose an incident.</p>} />
  );
}
