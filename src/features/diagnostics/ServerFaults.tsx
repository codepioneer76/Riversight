'use client';
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import Button from '@/components/ui/Button';
import Pane from '@/components/ui/Pane';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { clearServerFaults, serverFaults, setSendsFaults, useSendsFaults } from '@/data/errorLogStore';
import { serverStore, useServer } from '@/data/serverStore';
import StorageAccess from '@/features/storage/StorageAccess';
import type { ServerFault } from '@/lib/api/storageTypes';

const when = (t: number) => new Date(t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

/** Faults of every browser that was asked to report them, in one place: the server that this page comes from. */
export default function ServerFaults() {
  const ready = useServer().status === 'ready', on = useSendsFaults(), [list, setList] = useState<ServerFault[] | null>(null), [problem, setProblem] = useState('');
  const load = useCallback(() => serverFaults().then((l) => { setList(l); setProblem(''); }, (e: Error) => setProblem(e.message)), []);
  useEffect(() => { void serverStore.refresh(); }, []);
  useEffect(() => { if (ready) void load(); }, [ready, load]);
  return (
    <Pane title="Faults of all browsers" note="Kept on the server of this page, and nowhere else" pad={false} actions={ready && <><Button className="h-8" onClick={() => void load()}><RefreshCw size={14} aria-hidden />Check now</Button>{!!list?.length && <Button className="h-8" onClick={() => void clearServerFaults().then(load, (e: Error) => setProblem(e.message))}>Clear on the server</Button>}</>}>
      <div className="space-y-3 p-4">
        <StorageAccess>
          <label className="type-body flex max-w-[80ch] items-start gap-2.5 text-ink"><input type="checkbox" checked={on} onChange={(e) => void setSendsFaults(e.target.checked).then((p) => { setProblem(p ?? ''); if (!p) void load(); })} className="mt-1 size-4 accent-(--rs-accent)" /><span>Send the faults of this browser to this server<span className="type-caption block text-ink-2">Sent are the message, the page, the version, how often, and the kind of browser. Readings, files and typed text are not.</span></span></label>
          {problem && <p role="alert" className="type-meta text-crit">{problem}</p>}
        </StorageAccess>
      </div>
      {ready && list && (list.length === 0 ? <p className="type-body px-4 pb-4 text-ink-2">No browser has reported a fault.</p> : (
        <Table inset caption="Faults reported by browsers" columns={[{ label: 'Last seen' }, { label: 'Browser' }, { label: 'Page' }, { label: 'Message' }, { label: 'Times', numeric: true }, { label: 'Version' }]}>
          {list.map((f) => <tr key={f.id}><RowHead className="whitespace-nowrap py-2">{when(f.last)}</RowHead><Cell className="py-2">{f.browser}</Cell><Cell className="py-2">{f.page}</Cell><Cell className="py-2 [overflow-wrap:anywhere]">{f.message}</Cell><Cell numeric className="py-2">{f.times}</Cell><Cell className="py-2">{f.version}</Cell></tr>)}
        </Table>))}
    </Pane>
  );
}
