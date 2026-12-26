'use client';
import { useCallback, useEffect, useState } from 'react';
import { HardDriveDownload } from 'lucide-react';
import Button from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { siteConfig } from '@/config/siteConfig';
import { COLLECTIONS } from '@/data/collections';
import { listCopies, readCopy, removeCopy, saveCopy, serverStore, useServer } from '@/data/serverStore';
import type { SnapshotInfo } from '@/lib/api/storageTypes';
import { createBackup } from '@/lib/backup';
import { formatRelativeTime } from '@/lib/formatters';
import StorageAccess from './StorageAccess';

/** Copies of this browser's work on the computer that runs the site. They outlive the browser's own storage. */
export default function ServerCopies({ onRestore, size }: { onRestore: (text: string) => void; size: (bytes: number) => string }) {
  const { status } = useServer(), [copies, setCopies] = useState<SnapshotInfo[] | null>(null), [name, setName] = useState(''), [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null), [asking, setAsking] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const read = useCallback(() => listCopies().then(setCopies, () => setCopies(null)), []);
  useEffect(() => { void serverStore.refresh(); }, []);
  useEffect(() => { if (status === 'ready') void read(); }, [status, read]);
  const run = async (work: () => Promise<string>) => { setBusy(true); try { setSaid({ ok: true, text: await work() }); } catch (e) { setSaid({ ok: false, text: (e as Error).message }); } setBusy(false); };
  return (
    <StorageAccess>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { const at = new Date().toISOString(); await saveCopy(name.trim() || `Copy of ${at.slice(0, 10)}`, siteConfig.version, await createBackup(localStorage, COLLECTIONS, siteConfig.version, at)); setName(''); await read(); return 'Everything in this browser is now also on the server.'; }); }}>
        <TextField label="Name of the copy, optional" className="w-72 max-w-full" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /><Button type="submit" disabled={busy}><HardDriveDownload size={15} aria-hidden />Save a copy</Button>
      </form>
      {said && <p role="status" className={`type-body ${said.ok ? 'text-ink' : 'text-crit'}`}>{said.text}</p>}
      {copies && (copies.length === 0 ? <p className="type-body text-ink-2">No copies yet.</p> : <ul className="divide-y divide-line border-y border-line">{copies.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2"><span className="type-td min-w-0 flex-1 truncate font-medium text-ink">{c.name}</span><span className="type-caption text-ink-2">{formatRelativeTime(c.createdAt)}, {size(c.bytes)}, version {c.version || 'not stated'}</span>
          {asking === c.id ? <><Button className="h-8" variant="danger" disabled={busy} onClick={() => void run(async () => { await removeCopy(c.id); setAsking(null); await read(); return `${c.name} deleted.`; })}>Delete copy</Button><Button className="h-8" onClick={() => setAsking(null)}>Keep it</Button></> : <><Button className="h-8" disabled={busy} onClick={() => void run(async () => { onRestore(await readCopy(c.id)); return ''; })}>Restore</Button><Button className="h-8" variant="danger" onClick={() => setAsking(c.id)}>Delete<span className="sr-only"> {c.name}</span></Button></>}</li>))}</ul>)}
    </StorageAccess>
  );
}
