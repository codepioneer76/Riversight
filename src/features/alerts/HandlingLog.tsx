'use client';
import { useState } from 'react';
import { Download } from 'lucide-react';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { changeAlertLog, clearLog, useAlertLog } from '@/data/alertLogStore';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { ACTIONS, NOTIFY, SHELF_LIMITS, type AlertLog } from '@/lib/events/shelf';

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const canNotify = () => typeof window !== 'undefined' && 'Notification' in window;

/** Who did what with which event, and whether the browser may show notices. */
export default function HandlingLog() {
  const { log, actor, notify } = useAlertLog(), [asking, setAsking] = useState(false), [message, setMessage] = useState('');
  const choose = async (v: AlertLog['notify']) => {
    setMessage('');
    if (v === 'off') return changeAlertLog({ notify: v });
    if (!canNotify()) return setMessage('This browser cannot show notices.');
    const answer = await Notification.requestPermission();
    if (answer === 'granted') changeAlertLog({ notify: v }); else setMessage('The browser did not allow notices from this page. You can change that in its site settings.');
  };
  return (
    <PaneGrid className="flex-1 overflow-y-auto xl:grid-cols-[minmax(0,1fr)_380px]">
      <Pane title="Handling log" note={`${log.length} entries, newest first`} pad={false} actions={<><Button className="h-8" disabled={!log.length} onClick={() => downloadText('RIVERSIGHT handling log.csv', toCsv(['at', 'action', 'what', 'by', 'reason'], log.map((e) => [e.at, ACTIONS[e.action], e.what, e.by, e.reason])), 'text/csv')}><Download size={14} aria-hidden />Export</Button>
        {asking ? <><Button className="h-8" variant="danger" onClick={() => { clearLog(); setAsking(false); }}>Clear the log</Button><Button className="h-8" onClick={() => setAsking(false)}>Keep it</Button></> : <Button className="h-8" disabled={!log.length} onClick={() => setAsking(true)}>Clear</Button>}</>}>
        {log.length === 0 ? <p className="type-body p-4 text-ink-2">Nothing has been acknowledged, resolved or shelved yet.</p> : (
          <Table inset caption="Handling log" columns={[{ label: 'When' }, { label: 'Action' }, { label: 'What' }, { label: 'By' }]}>
            {log.map((e) => <tr key={e.id}><RowHead className="whitespace-nowrap">{when(e.at)}</RowHead><Cell>{ACTIONS[e.action]}</Cell><Cell>{e.what}{e.reason && <span className="type-caption block text-ink-2">Reason: {e.reason}</span>}</Cell><Cell>{e.by || 'No name given'}</Cell></tr>)}
          </Table>)}
      </Pane>
      <Pane title="Name and notices">
        <div className="space-y-4">
          <TextField label="Your name, for the log" maxLength={SHELF_LIMITS.actor} value={actor} onChange={(e) => changeAlertLog({ actor: e.target.value })} />
          <p className="type-caption text-ink-2">Names are typed, not checked. There are no accounts, so this log is a record for you and not proof of who acted. It keeps the last {SHELF_LIMITS.log} entries.</p>
          <SelectField label="Notices from the browser" value={notify} onChange={(e) => void choose(e.target.value as AlertLog['notify'])}>{Object.entries(NOTIFY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
          {message && <p role="alert" className="type-caption text-crit">{message}</p>}
          <p className="type-caption text-ink-2">Shown for new events in the live feed, and in your data when newer readings arrive from this server. Only on this computer, and only while RIVERSIGHT is open in a tab. This is not a warning service.</p>
        </div>
      </Pane>
    </PaneGrid>
  );
}
