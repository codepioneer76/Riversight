'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, Send, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import Status, { type Tone } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { useRules } from '@/data/ruleStore';
import { serverStore, useServer } from '@/data/serverStore';
import { loadWatch, sameRules, saveWatch, toServerRules, type ServerWatchState } from '@/data/serverWatch';
import { useAllStations } from '@/data/stationStore';
import StorageAccess from '@/features/storage/StorageAccess';
import type { ServerEvent, Watch } from '@/lib/api/storageTypes';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS } from '@/lib/constants';
import { formatRelativeTime } from '@/lib/formatters';
import { DeviceReports, Senders } from './Senders';

const TONE: Record<string, Tone> = { normal: 'ok', warning: 'warn', critical: 'crit', silent: 'warn', reporting: 'ok' };
const DELIVERY: Record<ServerEvent['delivery'], string> = { none: 'Not meant to be passed on', waiting: 'Still to be passed on', sent: 'Passed on', failed: 'Could not be passed on' };
const when = (t: number) => new Date(t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const what = (e: ServerEvent) => (e.kind === 'silence' ? `No reading since ${when(e.time)}` : e.kind === 'back' ? 'Reporting again' : `${SENSOR_METRICS.find((m) => m.key === e.metric)?.label ?? e.metric} ${Number(e.value!.toPrecision(6))} ${e.unit}`);

/** What the server watches while nobody has a page open. */
export default function ServerWatch() {
  const { status, series } = useServer(), ready = status === 'ready', own = useRules().own, stations = useAllStations();
  const [state, setState] = useState<ServerWatchState | null>(null), [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null), [draft, setDraft] = useState<Array<{ station: string; minutes: string }> | null>(null);
  const load = useCallback(() => loadWatch().then(setState, (e: Error) => setMessage({ ok: false, text: e.message })), []);
  useEffect(() => { void serverStore.refresh(); }, []);
  useEffect(() => { if (ready) void load(); }, [ready, load]);
  const mine = useMemo(() => toServerRules(own, stations), [own, stations]);
  const codes = useMemo(() => [...new Set([...stations.filter((s) => s.own).map((s) => s.code), ...series.map((s) => s.station)])].sort(), [stations, series]);
  const watches = draft ?? state?.watches.map((w) => ({ station: w.station, minutes: String(w.everyMinutes) })) ?? [];
  const parsed = watches.map((w): Watch | null => (/^\d+$/.test(w.minutes) && Number(w.minutes) >= 1 && Number(w.minutes) <= 43_200 && w.station ? { station: w.station, everyMinutes: Number(w.minutes) } : null));
  const send = async (rules: ServerWatchState['rules'], w: Watch[], text: string) => { try { await saveWatch(rules, w); setDraft(null); setMessage({ ok: true, text }); await load(); } catch (e) { setMessage({ ok: false, text: (e as Error).message }); } };

  return (
    <PaneGrid className="flex-1 overflow-y-auto">
      <Pane title="Watching on the server" note="Goes on while no page is open, as long as the server runs" actions={ready && <Button className="h-8" onClick={() => void load()}><RefreshCw size={14} aria-hidden />Check now</Button>}>
        <StorageAccess>
          {message && <p role={message.ok ? 'status' : 'alert'} className={cn('type-meta mb-3', message.ok ? 'text-ink' : 'text-crit')}>{message.text}</p>}
          {state && <div className="space-y-3">
            <p className="type-body max-w-[80ch] text-ink-2">{state.savedAt === null ? 'The server has no rules yet.' : `The server judges new readings by ${state.rules.length} ${state.rules.length === 1 ? 'rule' : 'rules'}, sent ${formatRelativeTime(state.savedAt)}.`} {own.length === 0 ? 'You have not written a rule in this browser.' : sameRules(state.rules, mine.rules) ? 'They are the same as in this browser.' : 'They differ from the rules in this browser.'}{mine.left.length > 0 && ` Left out, because their stations are gone: ${mine.left.join(', ')}.`}</p>
            <Button variant="primary" disabled={own.length === 0 || sameRules(state.rules, mine.rules)} onClick={() => void send(mine.rules, state.watches, 'The server uses these rules from the next reading on. It does not go back over the past.')}><Send size={15} aria-hidden />Send my rules to the server</Button>
            <p className="type-caption max-w-[80ch] text-ink-2">{state.passesOn ? 'Events from observed readings are passed on to the address set on the server. Simulated values, model output and values of unstated origin never are.' : 'Events are listed here only. Nobody is told. The owner of the server can name an address with RIVERSIGHT_NOTIFY_URL; see docs/storage-and-api.md.'} These are not official warnings.</p>
          </div>}
        </StorageAccess>
      </Pane>
      {ready && state && <>
        <Pane title="Stations expected to report" note="You decide the interval. RIVERSIGHT suggests none" actions={<Button className="h-8" disabled={watches.length >= 200} onClick={() => setDraft([...watches, { station: codes.find((c) => !watches.some((w) => w.station === c)) ?? '', minutes: '' }])}><Plus size={14} aria-hidden />Add station</Button>}>
          {watches.length === 0 ? <p className="type-body text-ink-2">No station is watched for silence.</p> : <ul className="space-y-2">{watches.map((w, i) => { const quiet = state.silent.find((s) => s.station === w.station), change = (c: Partial<typeof w>) => setDraft(watches.map((x, j) => (j === i ? { ...x, ...c } : x))); return (
            <li key={i} className="flex flex-wrap items-center gap-2.5"><input aria-label={`Station code ${i + 1}`} list="watch-codes" maxLength={16} value={w.station} onChange={(e) => change({ station: e.target.value.trim().toUpperCase() })} className={cn(CONTROL, 'h-8 w-44 px-2')} /><span className="type-body text-ink-2">at least every</span><input aria-label={`Minutes between readings of ${w.station}`} inputMode="numeric" maxLength={5} value={w.minutes} aria-invalid={parsed[i] ? undefined : true} onChange={(e) => change({ minutes: e.target.value.trim() })} className={cn(CONTROL, 'h-8 w-20 px-2')} /><span className="type-body text-ink-2">{w.minutes === '1' ? 'minute' : 'minutes'}</span>{quiet && <Status tone="warn">Silent since {when(quiet.since)}</Status>}<button type="button" aria-label={`Stop watching ${w.station}`} title="Remove" onClick={() => setDraft(watches.filter((_, j) => j !== i))} className="grid size-8 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-crit"><Trash2 size={15} /></button></li>); })}</ul>}
          <datalist id="watch-codes">{codes.map((c) => <option key={c} value={c} />)}</datalist>
          {draft && <div className="mt-3 flex items-center gap-2"><Button variant="primary" disabled={parsed.some((p) => p === null) || new Set(watches.map((w) => w.station)).size !== watches.length} onClick={() => void send(state.rules, parsed as Watch[], 'Saved on the server.')}>Save on the server</Button><Button onClick={() => setDraft(null)}>Leave as it was</Button></div>}
        </Pane>
        <Pane title="Noticed by the server" note={String(state.events.length)} pad={false}>
          {state.events.length === 0 ? <p className="type-body p-4 text-ink-2">Nothing so far.</p> : <Table inset caption="Events noticed by the server" columns={[{ label: 'State' }, { label: 'Station' }, { label: 'What' }, { label: 'Rule' }, { label: 'Reading of' }, { label: 'Passed on' }]}>{state.events.map((e) => <tr key={e.id}><RowHead><Status tone={TONE[e.state] ?? 'info'}>{e.state.replace(/^./, (c) => c.toUpperCase())}</Status></RowHead><Cell className="whitespace-nowrap">{e.station}{e.nature && e.nature !== 'observed' && <span className="type-caption block text-simulated">{e.nature}</span>}</Cell><Cell className="text-ink">{what(e)}</Cell><Cell>{e.rule}{e.kind === 'limit' && e.limit !== null && `, ${e.limit} ${e.unit}`}<span className="type-caption block">{e.basis}</span></Cell><Cell className="whitespace-nowrap">{when(e.time)}<span className="type-caption block">noticed {formatRelativeTime(e.noticed)}</span></Cell><Cell>{DELIVERY[e.delivery]}</Cell></tr>)}</Table>}
        </Pane>
        <DeviceReports reports={state.reports} />
        <Senders senders={state.senders} codes={codes} onChange={() => void load()} />
        <Pane title="Log of writes" note="Every write and every refused one" pad={false}>
          {state.writes.length === 0 ? <p className="type-body p-4 text-ink-2">Nothing has been written yet.</p> : <Table inset caption="Log of writes" columns={[{ label: 'When' }, { label: 'What' }, { label: 'Station' }, { label: 'Sender' }, { label: 'Result' }]}>{state.writes.map((w) => <tr key={w.id}><RowHead className="whitespace-nowrap py-2 font-normal">{when(w.at)}</RowHead><Cell className="py-2 text-ink">{w.action}</Cell><Cell className="whitespace-nowrap py-2">{w.station || '–'}</Cell><Cell className="py-2">{w.sender}<span className="type-caption block text-ink-2">{w.proven ? 'known by its own key' : 'as stated'}</span></Cell><Cell className="py-2">{w.result}</Cell></tr>)}</Table>}
        </Pane>
      </>}
    </PaneGrid>
  );
}
