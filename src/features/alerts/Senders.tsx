'use client';
import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { endSender, makeSender } from '@/data/serverWatch';
import type { HealthReport, SenderInfo } from '@/lib/api/storageTypes';
import { formatDuration, formatRelativeTime } from '@/lib/formatters';

const when = (t: number) => new Date(t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

/** Keys for loggers and scripts. With a key of its own, a sender can send readings and nothing else, and its name in the log is proven. */
export function Senders({ senders, codes, onChange }: { senders: SenderInfo[]; codes: string[]; onChange: () => void }) {
  const [name, setName] = useState(''), [station, setStation] = useState(''), [made, setMade] = useState<{ name: string; key: string } | null>(null), [problem, setProblem] = useState(''), [ending, setEnding] = useState<number | null>(null);
  const make = async () => { try { const { key } = await makeSender(name.trim(), station || null); setMade({ name: name.trim(), key }); setName(''); setProblem(''); onChange(); } catch (e) { setProblem((e as Error).message); } };
  const end = async (id: number) => { try { await endSender(id); setEnding(null); setProblem(''); onChange(); } catch (e) { setProblem((e as Error).message); } };
  return (
    <Pane title="Senders with a key of their own" note="Instead of the storage token, which opens everything" pad={false}>
      <div className="space-y-3 p-4">
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void make(); }}>
          <TextField label="Name of the sender" maxLength={60} placeholder="Level logger 7" className="w-64 max-w-full" value={name} onChange={(e) => setName(e.target.value)} />
          <SelectField label="May send for" className="w-44" value={station} onChange={(e) => setStation(e.target.value)}><option value="">Any station</option>{codes.map((c) => <option key={c} value={c}>{c} only</option>)}</SelectField>
          <Button type="submit" disabled={!name.trim()}><KeyRound size={15} aria-hidden />Make a key</Button>
        </form>
        {problem && <p role="alert" className="type-meta text-crit">{problem}</p>}
        {made && <div role="status" className="type-body max-w-[80ch] rounded-control border border-line bg-canvas p-3 text-ink"><p>Key of {made.name}. Copy it now into the device: it is shown this once, and the server keeps only a mark of it.</p><p className="type-equation mt-1 select-all break-all">{made.key}</p><Button className="mt-2 h-8" onClick={() => setMade(null)}>I have copied it</Button></div>}
      </div>
      {senders.length > 0 && <Table inset caption="Senders" columns={[{ label: 'Sender' }, { label: 'Station' }, { label: 'Key made' }, { label: 'Last used' }, { label: 'State' }]}>
        {senders.map((s) => <tr key={s.id}><RowHead className="py-2">{s.name}</RowHead><Cell className="py-2">{s.station ?? 'Any'}</Cell><Cell className="whitespace-nowrap py-2">{when(s.created)}</Cell><Cell className="whitespace-nowrap py-2">{s.used === null ? 'Never' : formatRelativeTime(s.used)}</Cell><Cell className="py-2">{s.ended !== null ? <Status tone="unavailable">Ended {when(s.ended)}</Status> : ending === s.id ? <span className="flex gap-2"><Button className="h-8" variant="danger" onClick={() => void end(s.id)}>End this key</Button><Button className="h-8" onClick={() => setEnding(null)}>Keep it</Button></span> : <Button className="h-8" onClick={() => setEnding(s.id)} aria-label={`End the key of ${s.name}`}>End</Button>}</Cell></tr>)}
      </Table>}
    </Pane>
  );
}

/** Beyond this, a reading would be refused as lying in the future, or carry a time that is clearly wrong. */
const CLOCK = 5 * 60_000;
/** What devices said about themselves. The program shows it and judges nothing but the clock, because which voltage is low depends on the battery. */
export function DeviceReports({ reports }: { reports: HealthReport[] }) {
  const value = (v: number | null, unit: string) => (v === null ? '–' : `${v} ${unit}`);
  return (
    <Pane title="What devices report about themselves" note="The last report of each station. A device decides what it sends" pad={reports.length === 0}>
      {reports.length === 0 ? <p className="type-body max-w-[80ch] text-ink-2">No device has reported its battery, signal or clock. How to send them is in docs/storage-and-api.md.</p> : (
        <Table inset caption="Reports of devices" columns={[{ label: 'Station' }, { label: 'Battery', numeric: true }, { label: 'Signal', numeric: true }, { label: 'Temperature', numeric: true }, { label: 'Clock' }, { label: 'Note' }, { label: 'Received' }]}>
          {reports.map((r) => <tr key={r.station}><RowHead className="py-2">{r.station}</RowHead><Cell numeric className="py-2">{r.batteryVolts === null && r.batteryPercent === null ? '–' : [r.batteryVolts !== null && `${r.batteryVolts} V`, r.batteryPercent !== null && `${r.batteryPercent}%`].filter(Boolean).join(', ')}</Cell><Cell numeric className="py-2">{value(r.signalDbm, 'dBm')}</Cell><Cell numeric className="py-2">{value(r.temperatureC, '°C')}</Cell><Cell className="py-2">{r.ahead === null ? '–' : Math.abs(r.ahead) <= CLOCK ? 'Right, within 5 minutes' : <Status tone="warn">{formatDuration(Math.abs(r.ahead))} {r.ahead > 0 ? 'fast' : 'slow'}</Status>}</Cell><Cell className="py-2">{r.note || '–'}</Cell><Cell className="whitespace-nowrap py-2">{when(r.received)}<span className="type-caption block">{r.sender}</span></Cell></tr>)}
        </Table>)}
    </Pane>
  );
}
