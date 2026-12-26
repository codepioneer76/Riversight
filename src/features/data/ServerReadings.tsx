'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Copy, RefreshCw, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { addDataset, useDatasets } from '@/data/datasetStore';
import { POLL, ask, serverStore, useServer } from '@/data/serverStore';
import { useAllStations } from '@/data/stationStore';
import { useTelemetryFrame } from '@/hooks/useTelemetry';
import StorageAccess from '@/features/storage/StorageAccess';
import type { StoredSeries } from '@/lib/api/storageTypes';
import { SENSOR_METRICS } from '@/lib/constants';
import { NATURES, newDataset } from '@/lib/datasets/dataset';
import { formatRelativeTime } from '@/lib/formatters';
import { showMode } from '@/workspace/showMode';

const label = (s: StoredSeries) => SENSOR_METRICS.find((m) => m.key === s.metric)?.label ?? s.metric;
const EXAMPLE = `curl -X POST http://localhost:3000/api/v1/observations \\
  -H "Content-Type: application/json" -H "Authorization: Bearer YOUR_TOKEN" \\
  -d '{"station":"OWN-1","source":"Level logger","nature":"observed",
       "readings":[{"time":"2026-07-01T06:00:00+05:30","metric":"waterLevel","value":5.21,"unit":"m"}]}'`;

/** Readings that something sent to the server. */
export default function ServerReadings({ onCopied }: { onCopied: (id: string, said: string) => void }) {
  const router = useRouter(), { hasData } = useTelemetryFrame(), { status, on, series, checkedAt } = useServer(), stations = useAllStations(), datasets = useDatasets('time-series'), [asking, setAsking] = useState<number | null>(null), [problem, setProblem] = useState('');
  useEffect(() => { void serverStore.refresh(); }, []);
  const copy = async (s: StoredSeries) => {
    try {
      const { readings } = await ask<{ readings: number[][] }>(`observations?series=${s.id}`), id = crypto.randomUUID();
      if (!readings.length) return setProblem('This series has no readings.');
      const failed = await addDataset(newDataset({ id, name: `${s.station} ${label(s).toLowerCase()}`, kind: 'time-series', source: `${s.source}, copied from the server`, columns: ['time', `${label(s)} (${s.unit})`], rows: readings, fields: [{ metric: s.metric, unit: s.unit }], nature: s.nature, timeNote: 'Times were sent with their time zone.' }));
      if (failed) return setProblem(failed);
      onCopied(id, `${readings.length} readings copied into a dataset.`);
    } catch (e) { setProblem((e as Error).message); }
  };
  return (
    <PaneGrid>
      <Pane title="Readings on this server" note="Sent by a logger, a gateway or a script" actions={status === 'ready' && <Button className="h-8" onClick={() => void serverStore.refresh()}><RefreshCw size={14} aria-hidden />Check now</Button>}>
        <StorageAccess>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <label className="type-body flex items-center gap-3 text-ink"><input type="checkbox" checked={on} onChange={(e) => void serverStore.setOn(e.target.checked)} className="size-4 accent-(--rs-accent)" />Show them in “Your data”, and look for new ones every {POLL / 1000} seconds</label>
            {on && hasData && <Button className="h-8" onClick={() => { showMode('data'); router.push('/telemetry'); }}>Open in Telemetry</Button>}
            <Button className="h-8" onClick={() => void serverStore.signOut()}>Lock again</Button>
            {checkedAt && <span className="type-caption text-ink-2">Asked {formatRelativeTime(checkedAt)}</span>}
          </div>
        </StorageAccess>
        {problem && <p role="alert" className="type-warning mt-3 text-crit">{problem}</p>}
      </Pane>
      {status === 'ready' && <Pane title="Series" note={String(series.length)} pad={false}>
        {series.length === 0 ? <p className="type-body p-4 text-ink-2">Nothing has been sent yet.</p> : (
          <Table inset caption="Series on the server" columns={[{ label: 'Station code' }, { label: 'Measure' }, { label: 'Readings', numeric: true }, { label: 'Newest' }, { label: 'As stated by the sender' }, { label: 'Actions', hidden: true }]}>
            {series.map((s) => { const station = stations.find((x) => x.code === s.station), taken = station && datasets.find((d) => d.stationId === station.id && d.fields.some((f) => f.metric === s.metric)); return (
              <tr key={s.id}><RowHead className="align-top">{s.station}<span className="type-caption block font-normal text-ink-2">{station ? station.name : <Link href="/stations" className="text-warn underline underline-offset-2">No station has this code. Add one</Link>}</span></RowHead>
                <Cell className="align-top">{label(s)}, {s.unit}{taken && <span className="type-caption block text-ink-2">Not shown: “{taken.name}” supplies it</span>}</Cell><Cell numeric className="align-top">{s.count.toLocaleString('en')}</Cell>
                <Cell className="align-top">{s.last === null ? 'None' : formatRelativeTime(s.last)}{s.received !== null && <span className="type-caption block text-ink-2">received {formatRelativeTime(s.received)}</span>}</Cell><Cell className="align-top">{NATURES[s.nature]}<span className="type-caption block text-ink-2">{s.source}</span></Cell>
                <Cell className="align-top"><div className="flex flex-wrap justify-end gap-1.5">{asking === s.id ? <><Button className="h-8" variant="danger" onClick={async () => { setProblem((await serverStore.removeSeries(s.id)) ?? ''); setAsking(null); }}>Delete readings</Button><Button className="h-8" onClick={() => setAsking(null)}>Keep them</Button></> : <><Button className="h-8 px-2" aria-label={`Copy ${s.station} ${label(s)} into a dataset`} title="Copy into a dataset" onClick={() => void copy(s)}><Copy size={14} /></Button><a className="type-meta flex h-8 items-center rounded-control border border-line-strong/60 px-2.5 text-ink hover:bg-interactive" href={`/api/v1/observations?series=${s.id}&format=csv`} download>CSV</a><Button className="h-8 px-2" variant="danger" aria-label={`Delete ${s.station} ${label(s)}`} title="Delete" onClick={() => setAsking(s.id)}><Trash2 size={14} /></Button></>}</div></Cell></tr>); })}
          </Table>)}
      </Pane>}
      <Pane title="How to send readings"><p className="type-body max-w-[75ch] text-ink-2">Anything that can send a web request can deliver readings. Each one needs a time with its time zone, a measure and a unit. A faulty submission is refused as a whole, and a stored value is never replaced. No instrument is connected by RIVERSIGHT itself.</p>
        <pre tabIndex={0} aria-label="Example request" className="type-equation mt-3 overflow-x-auto rounded-control border border-line bg-canvas p-3 text-ink">{EXAMPLE}</pre>
        <p className="type-caption mt-2 text-ink-2">To send a CSV file, use <code>npm run readings:send</code>. Both are described in docs/storage-and-api.md.</p></Pane>
    </PaneGrid>
  );
}
