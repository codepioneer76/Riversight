'use client';
import { useMemo, useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CONTROL, SelectField, TextField } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import RangeField from '@/components/ui/RangeField';
import Split from '@/components/ui/Split';
import Status from '@/components/ui/Status';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { QUIET, allRules, removeRule, ruleStore, saveRule, switchRule, useRules } from '@/data/ruleStore';
import { findStation, useAllStations } from '@/data/stationStore';
import { useTelemetryFrame } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS } from '@/lib/constants';
import { scanEvents } from '@/lib/events/detect';
import { formatMoment } from '@/lib/timeAxis';
import { RULE_LIMITS, describeLimit, isDemoRule, ruleBook, type AlertRule, type Severity } from '@/lib/rules/rules';

const unitOf = (m: ThresholdMetric) => SENSOR_METRICS.find((x) => x.key === m)!;
type Draft = Omit<AlertRule, 'value'> & { value: string };
const blank = (metric: ThresholdMetric): Draft => ({ id: '', name: '', metric, stationIds: null, side: 'above', value: '', severity: 'warning', hold: 3, enabled: true, basis: '' });
const toDraft = (r: AlertRule, copy = false): Draft => ({ ...r, value: String(r.value), ...(copy && { id: '', name: `${r.name} copy`.slice(0, RULE_LIMITS.name), basis: isDemoRule(r) ? '' : r.basis, enabled: true }) });

/** Every rule that decides a warning or a critical state. The user's rules can be written, changed and tested here. */
export default function RuleManager() {
  const settings = useRules(), t = useTelemetryFrame();
  const [query, setQuery] = useState(''), [chosen, setChosen] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [asking, setAsking] = useState(false), [message, setMessage] = useState('');
  const rules = allRules(settings), words = query.trim().toLowerCase();
  const found = rules.filter((r) => `${r.name} ${unitOf(r.metric).label} ${r.severity} ${r.basis}`.toLowerCase().includes(words));
  const rule = rules.find((r) => r.id === chosen) ?? null;
  const edit = (d: Draft | null) => { setDraft(d); setMessage(''); setAsking(false); };

  return (
    <Split id="rule-list" label="Width of the rule list" axis="x" sized="before" initial={360} min={260} max={560}
      before={<div className="flex min-h-0 flex-1 flex-col bg-chrome">
        <div className="space-y-2 border-b border-line p-3">
          <div className="flex gap-2"><input type="search" aria-label="Search rules" placeholder="Search rules" value={query} onChange={(e) => setQuery(e.target.value)} className={cn(CONTROL, 'h-9')} /><Button variant="primary" disabled={settings.own.length >= RULE_LIMITS.rules} onClick={() => { setChosen(null); edit(blank(t.metric)); }}><Plus size={15} aria-hidden />New</Button></div>
          <label className="type-metric flex items-center justify-between gap-2 text-ink-2">Fold repeats within<select value={settings.quietHours} onChange={(e) => ruleStore.set((s) => ({ ...s, quietHours: Number(e.target.value) }))} className="type-td h-8 rounded-control border border-line-strong bg-canvas px-2 text-ink">{QUIET.map((q) => <option key={q} value={q}>{q === 0 ? 'Never' : `${q} hour${q === 1 ? '' : 's'}`}</option>)}</select></label>
        </div>
        <ul className="flex-1 divide-y divide-line overflow-y-auto">
          {settings.own.length === 0 && !words && <li className="type-meta px-4 py-3 text-ink-2">You have written no rule yet. Imported data is judged only by your own rules, so it shows “No rule” until you write one.</li>}
          {found.map((r) => { const m = unitOf(r.metric), on = r.id === chosen && !draft; return (
            <li key={r.id} className={cn('flex items-start gap-3 border-l-2 px-4 py-2.5', on ? 'border-accent bg-interactive' : 'border-transparent')}>
              <input type="checkbox" aria-label={`${r.name} on`} checked={r.enabled} onChange={() => switchRule(r, !r.enabled)} className="mt-1 size-4 shrink-0 accent-(--rs-accent)" />
              <button type="button" onClick={() => { setChosen(r.id); edit(null); }} className={cn('min-w-0 flex-1 text-left', !r.enabled && 'opacity-60')}><span className="flex items-center justify-between gap-3"><span className="type-td truncate font-medium text-ink">{r.name}</span><Status tone={r.severity === 'critical' ? 'crit' : 'warn'}>{r.severity === 'critical' ? 'Critical' : 'Warning'}</Status></span><span className="type-caption block text-ink-2">{m.label} {describeLimit(r)} {m.unit}{isDemoRule(r) && ', demonstration'}</span></button>
            </li>); })}
          {found.length === 0 && <li className="type-meta px-4 py-3 text-ink-2">No rule matches.</li>}
        </ul></div>}
      after={<div className="flex-1 overflow-y-auto bg-surface">
        {message && <p role="status" className="type-meta border-b border-line bg-interactive px-4 py-2 text-ink">{message}</p>}
        {draft ? <RuleForm key={draft.id || 'new'} start={draft} onDone={(r) => { setChosen(r.id); edit(null); setMessage(`${r.name} saved.`); }} onCancel={() => edit(null)} />
          : rule ? (
            <Pane title={rule.name} note={isDemoRule(rule) ? 'Demonstration rule' : 'Your rule'} actions={<>{!isDemoRule(rule) && <Button className="h-8" onClick={() => edit(toDraft(rule))}>Edit</Button>}<Button className="h-8" onClick={() => edit(toDraft(rule, true))}><Copy size={14} aria-hidden />{isDemoRule(rule) ? 'Copy as my rule' : 'Duplicate'}</Button>{!isDemoRule(rule) && <Button className="h-8" variant="danger" onClick={() => setAsking(true)}><Trash2 size={14} aria-hidden />Delete</Button>}</>}>
              {asking && <div className="mb-4 border-l-2 border-crit pl-3"><p className="type-body text-ink">Delete this rule? The events it caused disappear with it. Switching it off keeps it for later.</p><div className="mt-2 flex gap-2"><Button variant="danger" onClick={() => { removeRule(rule.id); setChosen(null); edit(null); setMessage(`${rule.name} deleted.`); }}>Delete rule</Button><Button onClick={() => setAsking(false)}>Keep it</Button></div></div>}
              <p className="type-body max-w-[75ch] text-ink">A {rule.severity} state begins when {unitOf(rule.metric).label.toLowerCase()} is {describeLimit(rule)} {unitOf(rule.metric).unit} for {rule.hold} reading{rule.hold === 1 ? '' : 's'} in a row, at {rule.stationIds === null ? 'every station that measures it' : rule.stationIds.map((id) => findStation(id)?.name ?? 'a deleted station').join(', ')}.{!rule.enabled && ' It is switched off.'}</p>
              <p className="type-metric mt-4 text-ink-2">Where the limit comes from</p><p className="type-body text-ink">{rule.basis}</p>
              {isDemoRule(rule) && <p className="type-caption mt-4 max-w-[75ch] text-ink-2">Demonstration rules apply only to simulated readings. They cannot be edited, so that an invented number is never taken for an official one. Copy one to start your own, and say where your limit comes from.</p>}
              <Trial rule={rule} />
            </Pane>
          ) : <div className="p-5"><p className="type-body max-w-[75ch] text-ink-2">Choose a rule, or write a new one. A rule needs a measure, a limit, a severity and the source of the limit. RIVERSIGHT suggests no limits, because none has been supplied from an authoritative source.</p></div>}
      </div>} />
  );
}

function RuleForm({ start, onDone, onCancel }: { start: Draft; onDone: (r: AlertRule) => void; onCancel: () => void }) {
  const stations = useAllStations();
  const [d, setD] = useState(start), [tried, setTried] = useState(false);
  const set = (c: Partial<Draft>) => setD({ ...d, ...c });
  const value = d.value.trim() === '' ? NaN : Number(d.value.replace('−', '-')), m = unitOf(d.metric);
  const errors = { name: d.name.trim() ? undefined : 'Enter a name.', value: Number.isFinite(value) ? undefined : `Enter a number in ${m.unit}.`, basis: d.basis.trim() ? undefined : 'Say where the limit comes from, even if it is your own judgement.', stations: d.stationIds?.length === 0 ? 'Choose at least one station.' : undefined };
  const ready = Object.values(errors).every((e) => !e), rule: AlertRule = { ...d, id: d.id || 'trial', name: d.name.trim(), basis: d.basis.trim(), value };
  const measuring = stations.filter((s) => s.sensors.includes(d.metric) || s.own);
  return (
    <Pane title={d.id ? `Edit ${start.name}` : 'New rule'}>
      <form noValidate className="max-w-4xl space-y-4" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!ready) return; const saved = { ...rule, id: d.id || crypto.randomUUID() }; saveRule(saved); onDone(saved); }}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <TextField label="Name" className="md:col-span-2" maxLength={RULE_LIMITS.name} value={d.name} onChange={(e) => set({ name: e.target.value })} error={tried ? errors.name : undefined} />
          <SelectField label="Severity" value={d.severity} onChange={(e) => set({ severity: e.target.value as Severity })}><option value="warning">Warning</option><option value="critical">Critical</option></SelectField>
          <SelectField label="Measure" value={d.metric} onChange={(e) => set({ metric: e.target.value as ThresholdMetric })}>{SENSOR_METRICS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</SelectField>
          <SelectField label="Met when the reading is" value={d.side} onChange={(e) => set({ side: e.target.value as AlertRule['side'] })}><option value="above">At or above the limit</option><option value="below">Below the limit</option></SelectField>
          <TextField label={`Limit, ${m.unit}`} inputMode="decimal" value={d.value} onChange={(e) => set({ value: e.target.value })} error={tried ? errors.value : undefined} />
        </div>
        <TextField label="Where the limit comes from" maxLength={RULE_LIMITS.basis} placeholder="A standard, a manual, a gauge owner, or your own judgement" value={d.basis} onChange={(e) => set({ basis: e.target.value })} error={tried ? errors.basis : undefined} />
        <div className="max-w-md"><RangeField label="Readings in a row before it counts" unit="" min={RULE_LIMITS.hold[0]} max={RULE_LIMITS.hold[1]} step={1} value={d.hold} onChange={(hold) => set({ hold })} /></div>
        <fieldset><legend className="type-metric mb-1.5 text-ink-2">Stations</legend>
          <label className="type-td mb-1.5 flex items-center gap-2 text-ink"><input type="checkbox" checked={d.stationIds === null} onChange={(e) => set({ stationIds: e.target.checked ? null : [] })} className="size-4 accent-(--rs-accent)" />Every station, including ones added later</label>
          {d.stationIds !== null && <div className="flex flex-wrap gap-x-6 gap-y-1.5">{measuring.map((s) => <label key={s.id} className="type-td flex items-center gap-2 text-ink"><input type="checkbox" checked={d.stationIds!.includes(s.id)} onChange={() => set({ stationIds: d.stationIds!.includes(s.id) ? d.stationIds!.filter((x) => x !== s.id) : [...d.stationIds!, s.id] })} className="size-4 accent-(--rs-accent)" />{s.name}</label>)}</div>}
          {tried && errors.stations && <p className="type-caption mt-1 text-crit">{errors.stations}</p>}</fieldset>
        <div className="flex gap-2"><Button type="submit" variant="primary">Save rule</Button><Button onClick={onCancel}>Cancel</Button></div>
      </form>
      {Number.isFinite(value) && !errors.stations && <Trial rule={rule} />}
    </Pane>
  );
}

/** What one rule, alone, would have found in the series on screen. */
function Trial({ rule }: { rule: AlertRule }) {
  const { archive, stations, mode } = useTelemetryFrame();
  const key = JSON.stringify({ ...rule, enabled: true });
  const events = useMemo(() => { const r = JSON.parse(key) as AlertRule; return isDemoRule(r) && archive.kind === 'imported' ? null : stations.filter((s) => s.status === 'active').flatMap((s) => scanEvents({ ...s, sensors: s.sensors.filter((m) => m === r.metric) }, archive.rows(s.id), ruleBook([r]))).filter((e) => e.state !== 'normal').sort((a, b) => a.timestamp - b.timestamp); }, [key, archive, stations]);
  if (!events) return <p className="type-caption mt-5 text-ink-2">Demonstration rules are not applied to your data.</p>;
  const by = Map.groupBy(events, (e) => e.stationId);
  return (
    <section className="mt-6 border-t border-line pt-4"><h3 className="type-panel text-ink">Tried on {mode === 'data' ? 'your data' : 'the 90-day synthetic record'}</h3>
      {events.length === 0 ? <p className="type-body mt-1 text-ink-2">It would not have been met once.</p> : <><p className="type-body mt-1 text-ink-2">Met {events.length} time{events.length === 1 ? '' : 's'}, before any folding of repeats.</p>
        <ul className="mt-2 divide-y divide-line">{[...by].map(([id, l]) => <li key={id} className="type-meta flex flex-wrap justify-between gap-x-6 py-1.5 text-ink"><span>{findStation(id)?.name ?? id}</span><span className="text-ink-2">{l.length} time{l.length === 1 ? '' : 's'}, first {formatMoment(l[0].timestamp)}</span></li>)}</ul></>}
    </section>
  );
}
