'use client';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ClipboardCheck, Download, Plus, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import Split from '@/components/ui/Split';
import Status, { type Tone } from '@/components/ui/Status';
import { changeDecision, decisionStore, useDecisions } from '@/data/decisionStore';
import { useReachView } from '@/data/reachStore';
import { useRuns } from '@/data/runStore';
import { useRangeReadings, useTelemetryFrame } from '@/hooks/useTelemetry';
import { useHydrated } from '@/hooks/useHydrated';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS } from '@/lib/constants';
import { LIMITS, OUTCOMES, TAKES, cautions, conclude, describe, judge, type Criterion, type Decision, type Judged, type Outcome, type Subject, type Take } from '@/lib/decisions';
import { downloadText, fileName } from '@/lib/download';
import { Inspector, InspectorSection } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { lookupIn } from './lookup';

export const OUTCOME_TONE: Record<Outcome, Tone> = { met: 'ok', 'not-met': 'crit', unknown: 'unavailable' };
const KINDS: Record<Subject['kind'], string> = { reading: 'A reading at a station', run: 'A result from the design studio', depth: 'Least available depth of the reach in use', typed: 'A value you type in' };
const stop = (s: string) => s.trim().replace(/([^.!?])$/, '$1.');

/** Questions answered by the user's own criteria. */
export default function Decisions({ tabs }: { tabs: React.ReactNode }) {
  const hydrated = useHydrated(), { decisions } = useDecisions(), asked = useSearchParams().get('decision');
  const [openId, setOpenId] = useState<string | null>(asked), d = decisions.find((x) => x.id === openId) ?? decisions[0];
  const frame = useTelemetryFrame(), readings = useRangeReadings(), runs = useRuns(), view = useReachView();
  const look = useMemo(() => lookupIn({ readings, archive: frame.archive, mode: frame.mode, runs, reach: view }), [readings, frame.archive, frame.mode, runs, view]);
  const add = () => { const id = crypto.randomUUID(); decisionStore.set((b) => ({ ...b, decisions: [...b.decisions, { id, question: '', rule: 'all', criteria: [], ifMet: '', ifNot: '', updatedAt: new Date().toISOString(), records: [] }] })); setOpenId(id); };
  return (
    <Workspace fill title="Decisions" data={{ kind: 'none', text: 'Your questions, criteria and limits. RIVERSIGHT compares and suggests nothing. Every outcome is preliminary.' }} toolbar={<>{tabs}<Button variant="primary" disabled={!hydrated || decisions.length >= LIMITS.decisions} onClick={add}><Plus size={15} aria-hidden />New question</Button></>}>
      <Split id="decision-list" label="Width of the list of questions" axis="x" sized="before" initial={280} min={200} max={460}
        before={<ul className="flex-1 divide-y divide-line overflow-y-auto border-b border-line bg-chrome">{decisions.map((x) => { const o = conclude(x.rule, x.criteria.map((c) => judge(c, look))); return <li key={x.id}><button type="button" aria-pressed={x.id === d?.id} onClick={() => setOpenId(x.id)} className={cn('w-full border-l-2 px-4 py-2.5 text-left -outline-offset-2', x.id === d?.id ? 'border-accent bg-interactive' : 'border-transparent hover:bg-interactive/60')}><span className="type-td block font-medium text-ink">{x.question || 'A question without words yet'}</span><Status tone={OUTCOME_TONE[o]}>{OUTCOMES[o]}</Status></button></li>; })}</ul>}
        after={d ? <One key={d.id} d={d} judged={d.criteria.map((c) => judge(c, look))} onDeleted={() => setOpenId(null)} /> : <div className="p-5"><p className="type-body max-w-[70ch] text-ink-2">Write a question such as “Must the bank at Assi Ghat be repaired before the monsoon?”, then the criteria that decide it, each with its limit and the document the limit comes from. The answer follows from your own rule and changes with the data.</p></div>} />
      <Inspector title="How an outcome is reached"><InspectorSection><ul className="type-caption list-disc space-y-2 pl-4 text-ink-2"><li>Each value is looked up in what the program shows now.</li><li>A criterion without a value, a limit or a source for its limit cannot be judged, and is never taken as met.</li><li>If every criterion must hold, one that fails settles the question. If one is enough, one that holds does.</li><li>Recording an outcome keeps the values as they were, with your name and what you decided.</li></ul></InspectorSection><InspectorSection title="Not a recommendation"><p className="type-caption text-ink-2">Whether the criteria are the right ones is for a qualified engineer to say. RIVERSIGHT has not been reviewed for this use.</p></InspectorSection></Inspector>
    </Workspace>
  );
}

function One({ d, judged, onDeleted }: { d: Decision; judged: Judged[]; onDeleted: () => void }) {
  const outcome = conclude(d.rule, judged), notes = cautions(judged), [asking, setAsking] = useState(false), [by, setBy] = useState(''), [decided, setDecided] = useState('');
  const change = (c: Partial<Decision>) => changeDecision(d.id, c), one = (id: string, c: Partial<Criterion>) => change({ criteria: d.criteria.map((x) => (x.id === id ? { ...x, ...c } : x)) });
  const follows = outcome === 'met' ? d.ifMet : outcome === 'not-met' ? d.ifNot : '';
  const record = (e: React.FormEvent) => { e.preventDefault(); change({ records: [...d.records, { at: new Date().toISOString(), by: by.trim(), decided: decided.trim(), outcome, lines: judged.map(describe) }].slice(-LIMITS.records) }); setDecided(''); };
  const sheet = () => [`# ${d.question || 'Question'}`, `Outcome on ${new Date().toLocaleString('en-IN')}: **${OUTCOMES[outcome]}** (${d.rule === 'all' ? 'every criterion must hold' : 'one criterion is enough'}). Preliminary, not reviewed.`, ...notes, ...(follows ? [`What follows, in the words of the author: ${follows}`] : []), '## Criteria', ...judged.map((j, i) => `${i + 1}. ${describe(j)}`), ...(d.records.length ? ['## Recorded', ...d.records.map((r) => `- ${r.at.slice(0, 10)}, ${r.by}: ${r.decided} (${OUTCOMES[r.outcome]})`)] : [])].join('\n\n');
  return (
    <div className="flex-1 overflow-y-auto"><PaneGrid>
      <Pane title="Question" actions={<><Button className="h-8" onClick={() => downloadText(fileName(d.question || 'Decision', 'md'), sheet(), 'text/markdown')}><Download size={14} aria-hidden />Sheet</Button>{asking ? <><Button variant="danger" className="h-8" onClick={() => { decisionStore.set((b) => ({ ...b, decisions: b.decisions.filter((x) => x.id !== d.id) })); onDeleted(); }}>Delete the question</Button><Button className="h-8" onClick={() => setAsking(false)}>Keep it</Button></> : <Button variant="danger" className="h-8" aria-label="Delete this question" onClick={() => setAsking(true)}><Trash2 size={14} aria-hidden /></Button>}</>}>
        <div className="space-y-3"><TextField label="What must be decided" maxLength={300} value={d.question} onChange={(e) => change({ question: e.target.value })} />
          <div className="grid gap-3 md:grid-cols-3"><SelectField label="It is met when" value={d.rule} onChange={(e) => change({ rule: e.target.value === 'any' ? 'any' : 'all' })}><option value="all">Every criterion holds</option><option value="any">At least one holds</option></SelectField><TextField label="If met, in your words" maxLength={1000} value={d.ifMet} onChange={(e) => change({ ifMet: e.target.value })} /><TextField label="If not met, in your words" maxLength={1000} value={d.ifNot} onChange={(e) => change({ ifNot: e.target.value })} /></div></div>
      </Pane>
      <Pane title="Outcome" note="Preliminary, not reviewed"><div aria-live="polite"><Status tone={OUTCOME_TONE[outcome]} className="text-base">{OUTCOMES[outcome]}</Status>{follows && <p className="type-body mt-2 max-w-[75ch] text-ink">{stop(follows)}</p>}{notes.map((n) => <p key={n} className="type-meta mt-2 text-simulated">{n}</p>)}</div></Pane>
      <Pane title="Criteria" note={String(d.criteria.length)} actions={<Button className="h-8" disabled={d.criteria.length >= LIMITS.criteria} onClick={() => change({ criteria: [...d.criteria, { id: crypto.randomUUID(), subject: { kind: 'typed', name: '', value: '', unit: '', source: '' }, side: 'atLeast', limit: '', basis: '' }] })}><Plus size={14} aria-hidden />Add criterion</Button>} pad={false}>
        {judged.length === 0 ? <p className="type-body p-4 text-ink-2">No criterion yet, so nothing can be judged.</p> : <ol className="divide-y divide-line">{judged.map((j, i) => <CriterionForm key={j.criterion.id} n={i + 1} j={j} onChange={(c) => one(j.criterion.id, c)} onRemove={() => change({ criteria: d.criteria.filter((x) => x.id !== j.criterion.id) })} />)}</ol>}
      </Pane>
      <Pane title="Record what was decided" note="Keeps the values as they are now">
        <form onSubmit={record} className="flex flex-wrap items-end gap-3"><TextField label="Your name" className="w-48" maxLength={80} value={by} onChange={(e) => setBy(e.target.value)} /><TextField label="Decided" className="min-w-64 flex-1" maxLength={1000} value={decided} onChange={(e) => setDecided(e.target.value)} /><Button type="submit" disabled={!by.trim() || !decided.trim() || judged.length === 0}><ClipboardCheck size={15} aria-hidden />Record</Button></form>
        {d.records.length > 0 && <ul className="mt-4 divide-y divide-line border-y border-line" aria-label="Recorded decisions">{d.records.toReversed().map((r, i) => <li key={i} className="py-2"><p className="type-td text-ink"><span className="font-medium">{r.at.slice(0, 10)}, {r.by}:</span> {r.decided} <span className="text-ink-2">({OUTCOMES[r.outcome].toLowerCase()})</span></p><details className="type-caption text-ink-2"><summary className="cursor-pointer">Values at that time</summary><ul className="mt-1 list-disc space-y-1 pl-4">{r.lines.map((l, k) => <li key={k}>{l}</li>)}</ul></details></li>)}</ul>}
      </Pane>
    </PaneGrid></div>
  );
}

function CriterionForm({ n, j, onChange, onRemove }: { n: number; j: Judged; onChange: (c: Partial<Criterion>) => void; onRemove: () => void }) {
  const { criterion: c, found } = j, s = c.subject, runs = useRuns().filter((r) => r.status === 'completed'), { allStations } = useTelemetryFrame(), run = s.kind === 'run' ? runs.find((r) => r.id === s.runId) : undefined;
  const set = (x: Partial<Subject>) => onChange({ subject: { ...s, ...x } as Subject });
  const kind = (k: Subject['kind']) => onChange({ subject: k === 'depth' ? { kind: k } : k === 'typed' ? { kind: k, name: '', value: '', unit: '', source: '' } : k === 'run' ? { kind: k, runId: runs[0]?.id ?? '', outputId: runs[0]?.outputs.at(-1)?.id ?? '' } : { kind: k, stationId: allStations[0]?.id ?? '', metric: 'waterLevel', take: 'latest' } });
  return (
    <li className="space-y-3 px-4 py-3.5" aria-label={`Criterion ${n}`}>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="type-td text-ink"><span className="font-medium">{n}. {found.name}</span>{found.ok && <>: {Number(found.value.toPrecision(6))} {found.unit}{found.nature === 'simulated' && <span className="type-caption ml-2 text-simulated">Simulated</span>}</>}</p><span className="flex items-center gap-2"><Status tone={OUTCOME_TONE[j.outcome]}>{OUTCOMES[j.outcome]}</Status><button type="button" aria-label={`Remove criterion ${n}`} title="Remove" onClick={onRemove} className="grid size-8 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-crit"><Trash2 size={15} /></button></span></div>
      <div className="grid items-end gap-3 md:grid-cols-4">
        <SelectField label="Value" value={s.kind} onChange={(e) => kind(e.target.value as Subject['kind'])}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
        {s.kind === 'typed' && <><TextField label="What it is" maxLength={160} value={s.name} onChange={(e) => set({ name: e.target.value })} /><div className="grid grid-cols-2 gap-2"><TextField label="Its value" inputMode="decimal" maxLength={40} value={s.value} onChange={(e) => set({ value: e.target.value })} /><TextField label="Unit" maxLength={40} value={s.unit} onChange={(e) => set({ unit: e.target.value })} /></div><TextField label="Source of the value" maxLength={300} value={s.source} onChange={(e) => set({ source: e.target.value })} /></>}
        {s.kind === 'reading' && <><SelectField label="Station" value={s.stationId} onChange={(e) => set({ stationId: e.target.value })}>{allStations.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</SelectField><SelectField label="Measure" value={s.metric} onChange={(e) => set({ metric: e.target.value as typeof s.metric })}>{SENSOR_METRICS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</SelectField><SelectField label="In the shown range" value={s.take} onChange={(e) => set({ take: e.target.value as Take })}>{Object.entries(TAKES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField></>}
        {s.kind === 'run' && <><SelectField label="Saved run" value={s.runId} onChange={(e) => { const r = runs.find((x) => x.id === e.target.value); set({ runId: e.target.value, outputId: r?.outputs.at(-1)?.id ?? '' }); }}><option value="">{runs.length ? 'Choose' : 'None yet. Save one in the design studio'}</option>{runs.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</SelectField><SelectField label="Result" value={s.outputId} onChange={(e) => set({ outputId: e.target.value })}><option value="">Choose</option>{run?.outputs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</SelectField></>}
      </div>
      <div className="grid gap-3 md:grid-cols-4"><SelectField label="It must be" value={c.side} onChange={(e) => onChange({ side: e.target.value === 'atMost' ? 'atMost' : 'atLeast' })}><option value="atLeast">At least</option><option value="atMost">At most</option></SelectField><TextField label={`Limit${found.ok && found.unit ? `, ${found.unit}` : ''}`} inputMode="decimal" maxLength={40} value={c.limit} onChange={(e) => onChange({ limit: e.target.value })} /><TextArea label="Where this limit comes from" rows={1} maxLength={300} value={c.basis} onChange={(e) => onChange({ basis: e.target.value })} className="md:col-span-2 [&_textarea]:min-h-9" /></div>
      <p className="type-caption text-ink-2">{j.why || (found.ok && `Value: ${found.from}.`)}</p>
    </li>
  );
}
