'use client';
import { useState } from 'react';
import { Lock, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import { addDraft } from '@/data/methodStore';
import { freezeVersion, useVersions, versionCollection } from '@/data/runStore';
import { diffDrafts, fingerprint, type MethodDraft } from '@/lib/river-training';

/** Versions of a method that are kept unchanged, and what has changed since each one. */
export default function MethodVersions({ draft: d }: { draft: MethodDraft }) {
  const all = useVersions().filter((v) => v.methodId === d.id).toReversed();
  const [note, setNote] = useState(''), [said, setSaid] = useState(''), [asking, setAsking] = useState<string | null>(null);
  const now = fingerprint(d), last = all[0], changed = last ? diffDrafts(last.method, d) : [];
  return (
    <Pane title="Versions" note={`Contents ${now.slice(0, 8)}`}>
      <form className="flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); const failed = await freezeVersion(d, note); setSaid(failed ?? `Version ${d.version} is kept.`); if (!failed) setNote(''); }}>
        <TextField label="What this version is, optional" className="w-80 max-w-full" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /><Button type="submit"><Lock size={14} aria-hidden />Keep version {d.version}</Button>
      </form>
      {said && <p role="status" className="type-meta mt-2 text-ink">{said}</p>}
      {last && <p className="type-meta mt-3 text-ink-2">{changed.length === 0 ? `Nothing has changed since version ${last.version}.` : <>Since version {last.version}: <span className="text-ink">{changed.slice(0, 12).join(' ')}{changed.length > 12 && ` And ${changed.length - 12} more.`}</span></>}</p>}
      {all.length === 0 ? <p className="type-body mt-3 text-ink-2">None kept yet. A kept version cannot be edited, so results can always be traced to it.</p> : <ul className="mt-3 divide-y divide-line border-y border-line">{all.map((v) => (
        <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2"><span className="type-td font-medium text-ink">{v.version}</span><span className="type-caption text-ink-2">{v.at.slice(0, 10)}, contents {v.fingerprint.slice(0, 8)}</span><span className="type-meta min-w-0 flex-1 text-ink-2">{v.note}</span>
          {asking === v.id ? <><Button className="h-8" variant="danger" onClick={() => { void versionCollection.remove(v.id); setAsking(null); }}>Delete version</Button><Button className="h-8" onClick={() => setAsking(null)}>Keep it</Button></> : <><Button className="h-8" onClick={() => setSaid(addDraft({ ...structuredClone(v.method), id: crypto.randomUUID(), title: `${v.method.title}, ${v.version}`.slice(0, 300) }) ? 'Opened as a separate method.' : 'There is no room for another method. Delete one first.')}>Open a copy</Button><button type="button" aria-label={`Delete version ${v.version}`} onClick={() => setAsking(v.id)} className="grid size-8 place-items-center rounded-control text-ink-2 hover:text-crit"><Trash2 size={14} /></button></>}
        </li>))}</ul>}
    </Pane>
  );
}
