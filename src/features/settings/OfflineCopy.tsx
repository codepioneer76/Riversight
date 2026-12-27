'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { CloudDownload, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { keepOffline, offlinePossible, offlineStore, readOffline, stopOffline } from '@/data/offlineStore';

/** Lets the program open while its server is away, for work in the field or on a train. */
export default function OfflineCopy({ size }: { size: (b: number) => string }) {
  const s = useSyncExternalStore(offlineStore.subscribe, offlineStore.getSnapshot, offlineStore.getServerSnapshot), [share, setShare] = useState<number | null>(null), [problem, setProblem] = useState('');
  useEffect(() => { void readOffline(); }, []);
  if (!offlinePossible()) return <p className="type-body text-ink-2">This browser allows it only on https or on the computer that runs RIVERSIGHT.</p>;
  const keep = async () => { setProblem(''); setShare(0); setProblem((await keepOffline(setShare)) ?? ''); setShare(null); };
  return (
    <div className="space-y-3">
      <p role="status" className="type-body text-ink">{share !== null ? `Keeping the program, ${Math.round(share * 100)}%.` : s.build ? `Kept on ${new Date(s.at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}: ${s.files} files, ${size(s.bytes)}. Every workspace opens at this address without the server.` : 'Off. Without its server the program does not open.'}</p>
      <div className="flex flex-wrap gap-2"><Button disabled={share !== null} onClick={() => void keep()}><CloudDownload size={15} aria-hidden />{s.build ? 'Keep it again' : 'Keep the program in this browser'}</Button>{s.build && <Button variant="danger" disabled={share !== null} onClick={() => void stopOffline()}><Trash2 size={15} aria-hidden />Stop keeping it</Button>}</div>
      {problem && <p role="alert" className="type-body text-crit">{problem}</p>}
      <p className="type-caption text-ink-2">Your datasets, layers and cases are in this browser anyway. The background map and readings on a server need a connection. After an update of RIVERSIGHT, the copy renews itself the next time you open it with a connection.</p>
    </div>
  );
}
