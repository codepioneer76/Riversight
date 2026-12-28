'use client';
import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowDownUp, ArrowUp, Plus, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CONTROL, TextField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { changeDraft } from '@/data/methodStore';
import { cn } from '@/lib/cn';
import { DRAFT_LIMITS, UNITS, dimensionOf, orderSteps, unitsFor, type DraftCase, type DraftCondition, type DraftParameter, type DraftProblem, type DraftStep, type MethodDraft, type Unit } from '@/lib/river-training';
import { FUNCTION_NAMES } from '@/lib/river-training/expression';
import { AssumptionsPane, ConstantsPane } from './ConstantsEditor';
import CurvesPane from './CurvesEditor';
import MethodGraph from './MethodGraph';
import MethodVersions from './MethodVersions';
import TableEditor from './TableEditor';

const ALL_UNITS = Object.keys(UNITS) as Unit[];
const small = cn(CONTROL, 'h-8 px-2');
export const UnitSelect = ({ value, onChange, label, units = ALL_UNITS, className }: { value: Unit; onChange: (u: Unit) => void; label: string; units?: Unit[]; className?: string }) =>
  <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Unit)} className={cn(small, className)}>{units.map((u) => <option key={u} value={u}>{u === '1' ? 'none' : u}</option>)}</select>;

const IconButton = ({ label, children, ...rest }: { label: string; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) =>
  <button type="button" aria-label={label} title={label} className="grid size-8 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink disabled:opacity-35" {...rest}>{children}</button>;

const swap = <T,>(l: T[], i: number, d: number) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; };
const replace = <T extends { key: string }>(l: T[], key: string, c: Partial<T>) => l.map((x) => (x.key === key ? { ...x, ...c } : x));

export default function MethodEditor({ draft: d, problems }: { draft: MethodDraft; problems: DraftProblem[] }) {
  const [selected, setSelected] = useState<string | null>(null), [order, setOrder] = useState('');
  const set = (c: Partial<MethodDraft>) => changeDraft(d.id, c);
  const ref = (c: Partial<MethodDraft['reference']>) => set({ reference: { ...d.reference, ...c } });
  const arrange = () => { const r = orderSteps(d); if (!r.ok) return setOrder(`These depend on each other in a circle: ${r.circle.join(', ')}. Solve one of them by iteration.`); setOrder(r.moved ? 'Each equation now comes after the ones it needs.' : 'They were already in order.'); if (r.moved) set({ steps: r.steps }); };
  const about = (where: string) => problems.filter((p) => p.where === where);
  const select = (id: string) => { setSelected(id); document.getElementById(`symbol-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };

  return (
    <PaneGrid>
      <Pane title="Reference document" note="Everything below must come from it">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_2fr_1fr_6rem]">
          <TextField label="Title" maxLength={300} value={d.reference.title} onChange={(e) => ref({ title: e.target.value })} />
          <TextField label="Authors or organization" maxLength={300} value={d.reference.authors} onChange={(e) => ref({ authors: e.target.value })} />
          <TextField label="Edition" maxLength={300} value={d.reference.edition} onChange={(e) => ref({ edition: e.target.value })} />
          <TextField label="Year" inputMode="numeric" maxLength={4} value={d.reference.year} onChange={(e) => ref({ year: e.target.value })} />
          <TextField label="Name of this method" maxLength={300} value={d.title} onChange={(e) => { if (e.target.value.trim()) set({ title: e.target.value }); }} />
          <TextField label="Version of your transcription" maxLength={20} value={d.version} onChange={(e) => set({ version: e.target.value })} />
        </div>
        <Problems list={about('Reference')} />
      </Pane>
      <Pane title="How the values connect" note="Rounded: inputs. Square: results. Choose one to find it."><MethodGraph draft={d} selected={selected} onSelect={select} /></Pane>
      <Pane title="Inputs" note={String(d.parameters.length)} pad={false} actions={<Button className="h-8" disabled={d.parameters.length >= DRAFT_LIMITS.parameters} onClick={() => set({ parameters: [...d.parameters, { key: crypto.randomUUID(), id: '', name: '', unit: 'm', locator: '', min: '', max: '' }] })}><Plus size={14} aria-hidden />Add input</Button>}>
        {d.parameters.length === 0 ? <p className="type-body p-4 text-ink-2">Add each quantity the method needs, with the symbol used in the equations.</p> : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Inputs">
            <table className="w-full min-w-[680px]"><thead><tr className="border-b border-line text-left">{['Symbol', 'Name', 'Unit', 'Page or table', 'Lowest', 'Highest', ''].map((h) => <th key={h} scope="col" className="type-th px-2 py-1.5 text-ink-muted first:pl-4">{h || <span className="sr-only">Remove</span>}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">{d.parameters.map((p) => { const change = (c: Partial<DraftParameter>) => set({ parameters: replace(d.parameters, p.key, c) }); const bad = about(`Input ${p.id || '?'}`); return (
                <tr key={p.key} id={`symbol-${p.id}`} className={cn('align-top', selected === p.id && p.id && 'bg-interactive/50')}>
                  <td className="w-24 py-1.5 pl-4 pr-2"><input aria-label="Symbol" maxLength={32} value={p.id} onChange={(e) => change({ id: e.target.value.trim() })} className={cn(small, 'font-semibold')} /></td>
                  <td className="px-2 py-1.5"><input aria-label={`Name of ${p.id}`} maxLength={300} value={p.name} onChange={(e) => change({ name: e.target.value })} className={small} /><Problems list={bad} /></td>
                  <td className="w-32 px-2 py-1.5"><UnitSelect label={`Unit of ${p.id}`} value={p.unit} onChange={(unit) => change({ unit })} /></td>
                  <td className="w-40 px-2 py-1.5"><input aria-label={`Source of ${p.id}`} placeholder="p. 12, Table 3" maxLength={300} value={p.locator} onChange={(e) => change({ locator: e.target.value })} className={small} /></td>
                  {(['min', 'max'] as const).map((k) => <td key={k} className="w-24 px-2 py-1.5"><input aria-label={`${k === 'min' ? 'Lowest' : 'Highest'} ${p.id}`} inputMode="decimal" maxLength={40} value={p[k]} onChange={(e) => change({ [k]: e.target.value })} className={small} /></td>)}
                  <td className="w-10 py-1.5 pr-3"><IconButton label={`Remove input ${p.id}`} onClick={() => set({ parameters: d.parameters.filter((x) => x.key !== p.key) })}><Trash2 size={15} /></IconButton></td>
                </tr>); })}</tbody></table>
          </div>
        )}
      </Pane>
      <ConstantsPane draft={d} about={about} set={set} />
      <TableEditor tables={d.tables} problems={about} onChange={(tables) => set({ tables })} />
      <Pane title="Equations" note="Calculated from top to bottom" pad={false} actions={<><Button className="h-8" disabled={d.steps.length < 2} onClick={arrange}><ArrowDownUp size={14} aria-hidden />Put in order</Button><Button className="h-8" disabled={d.steps.length >= DRAFT_LIMITS.steps} onClick={() => set({ steps: [...d.steps, { key: crypto.randomUUID(), id: '', name: '', unit: 'm', locator: '', equation: '', expression: '', solve: null }] })}><Plus size={14} aria-hidden />Add equation</Button></>}>
        {order && <p role="status" className="type-meta border-b border-line bg-interactive px-4 py-2 text-ink">{order}</p>}
        {d.steps.length === 0 && <p className="type-body p-4 text-ink-2">Add each equation in the order the reference uses it.</p>}
        <ol className="divide-y divide-line">{d.steps.map((s, i) => <StepRow key={s.key} step={s} index={i} count={d.steps.length} active={selected === s.id && s.id !== ''} problems={about(`Equation for ${s.id || '?'}`)} onChange={(c) => set({ steps: replace(d.steps, s.key, c) })} onMove={(by) => set({ steps: swap(d.steps, i, by) })} onRemove={() => set({ steps: d.steps.filter((x) => x.key !== s.key) })} />)}</ol>
        <p className="type-caption border-t border-line px-4 py-2.5 text-ink-2">Write every multiplication with *, powers with ^, and brackets where the print shows a fraction bar. Functions: {FUNCTION_NAMES.join(', ')}.{d.tables.some((t) => t.id) && ` Tables: ${d.tables.filter((t) => t.id).map((t) => `${t.id}(${t.twoWay ? `${t.x.name || 'across'}, ${t.z.name || 'curve'}` : t.x.name || 'across'})`).join('; ')}.`} Example: if(x &gt; 2, a, b).</p>
        <Problems list={about('Equations')} className="px-4 pb-3" />
      </Pane>
      <CurvesPane draft={d} about={about} set={set} />
      <AssumptionsPane draft={d} about={about} set={set} />
      <Pane title="Conditions" note="Requirements, and limits of where the method applies" pad={false} actions={<Button className="h-8" disabled={d.conditions.length >= DRAFT_LIMITS.conditions || !(d.parameters.length + d.steps.length)} onClick={() => set({ conditions: [...d.conditions, { key: crypto.randomUUID(), title: '', locator: '', expression: '', severity: 'warn' }] })}><Plus size={14} aria-hidden />Add condition</Button>}>
        {d.conditions.length === 0 ? <p className="type-body p-4 text-ink-2">Add what the reference requires between values, for example a ratio that must stay below a limit. Each condition is checked as soon as its values are known.</p>
          : <ul className="divide-y divide-line">{d.conditions.map((c, i) => <ConditionRow key={c.key} c={c} problems={about(c.title.trim() ? `Condition ${c.title.trim()}` : `Condition ${i + 1}`)} onChange={(x) => set({ conditions: replace(d.conditions, c.key, x) })} onRemove={() => set({ conditions: d.conditions.filter((y) => y.key !== c.key) })} />)}</ul>}
      </Pane>
      <Pane title="Solved examples from the reference" note={String(d.cases.length)} pad={false} actions={<Button className="h-8" disabled={d.cases.length >= DRAFT_LIMITS.cases || !d.steps.length} onClick={() => set({ cases: [...d.cases, { key: crypto.randomUUID(), title: `Example ${d.cases.length + 1}`, locator: '', inputs: Object.fromEntries(d.parameters.map((p) => [p.id, { value: '', unit: p.unit }])), expected: [], notes: '' }] })}><Plus size={14} aria-hidden />Add example</Button>}>
        {d.cases.length === 0 && <p className="type-body p-4 text-ink-2">Copy the inputs and answers of each published example. The Verify stage then checks whether the program reproduces them.</p>}
        <ul className="divide-y divide-line">{d.cases.map((c, i) => <CaseRow key={c.key} draft={d} c={c} problems={about(c.title.trim() || `Example ${i + 1}`)} onChange={(x) => set({ cases: replace(d.cases, c.key, x) })} onRemove={() => set({ cases: d.cases.filter((y) => y.key !== c.key) })} />)}</ul>
      </Pane>
      <MethodVersions draft={d} />
    </PaneGrid>
  );
}

export function Problems({ list, className }: { list: DraftProblem[]; className?: string }) {
  if (list.length === 0) return null;
  return <ul className={cn('type-caption mt-1.5 space-y-0.5', className)}>{list.map((p, i) => <li key={i} className={p.level === 'error' ? 'text-crit' : 'text-warn'}>{p.level === 'hint' && 'Check: '}{p.message}</li>)}</ul>;
}

function StepRow({ step: s, index, count, active, problems, onChange, onMove, onRemove }: { step: DraftStep; index: number; count: number; active: boolean; problems: DraftProblem[]; onChange: (c: Partial<DraftStep>) => void; onMove: (by: number) => void; onRemove: () => void }) {
  return (
    <li id={`symbol-${s.id}`} className={cn('flex gap-3 px-4 py-3', active && 'bg-interactive/50')}>
      <span className="type-td w-5 pt-1.5 text-right text-ink-muted">{index + 1}</span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-[6rem_minmax(0,1fr)_8rem_11rem]">
          <Labelled text="Symbol"><input maxLength={32} value={s.id} onChange={(e) => onChange({ id: e.target.value.trim() })} className={cn(small, 'font-semibold')} /></Labelled>
          <Labelled text="Result"><input maxLength={300} value={s.name} onChange={(e) => onChange({ name: e.target.value })} className={small} /></Labelled>
          <Labelled text="Unit"><UnitSelect label={`Unit of ${s.id}`} value={s.unit} onChange={(unit) => onChange({ unit })} /></Labelled>
          <Labelled text="Page and equation number"><input maxLength={300} placeholder="p. 14, Eq. 2.3" value={s.locator} onChange={(e) => onChange({ locator: e.target.value })} className={small} /></Labelled>
        </div>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          <Labelled text="As printed"><input maxLength={1000} value={s.equation} onChange={(e) => onChange({ equation: e.target.value })} className={cn(small, 'type-equation')} /></Labelled>
          <Labelled text={s.solve ? 'Expression that must equal zero' : `Formula for ${s.id || 'the result'}`}><input maxLength={1000} spellCheck={false} value={s.expression} onChange={(e) => onChange({ expression: e.target.value })} className={cn(small, 'type-equation')} /></Labelled>
        </div>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <label className="type-meta flex h-8 items-center gap-2 text-ink-2"><input type="checkbox" checked={s.solve !== null} onChange={(e) => onChange({ solve: e.target.checked ? { low: '', high: '', tolerance: '' } : null })} className="size-4 accent-(--rs-accent)" />Solve by iteration</label>
          {s.solve && (['low', 'high', 'tolerance'] as const).map((k) => <Labelled key={k} text={{ low: 'Between', high: 'and', tolerance: 'Tolerance' }[k]} className="w-28"><input maxLength={300} value={s.solve![k]} onChange={(e) => onChange({ solve: { ...s.solve!, [k]: e.target.value } })} className={small} /></Labelled>)}
          {s.solve && <Labelled text="Together with equations marked" className="w-52"><input maxLength={40} placeholder="Leave empty to solve alone" value={s.solve.together ?? ''} onChange={(e) => onChange({ solve: { low: s.solve!.low, high: s.solve!.high, tolerance: s.solve!.tolerance, ...(e.target.value && { together: e.target.value }) } })} className={small} /></Labelled>}
        </div>
        <Problems list={problems} />
      </div>
      <div className="flex flex-col"><IconButton label={`Move equation ${index + 1} up`} disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp size={15} /></IconButton><IconButton label={`Move equation ${index + 1} down`} disabled={index === count - 1} onClick={() => onMove(1)}><ArrowDown size={15} /></IconButton><IconButton label={`Remove equation ${index + 1}`} onClick={onRemove}><Trash2 size={15} /></IconButton></div>
    </li>
  );
}
const Labelled = ({ text, className, children }: { text: string; className?: string; children: ReactNode }) => <label className={cn('type-caption block min-w-0 text-ink-2', className)}>{text}<span className="mt-0.5 block">{children}</span></label>;

function ConditionRow({ c, problems, onChange, onRemove }: { c: DraftCondition; problems: DraftProblem[]; onChange: (c: Partial<DraftCondition>) => void; onRemove: () => void }) {
  return (
    <li className="px-4 py-3"><div className="grid grid-cols-1 items-end gap-2 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)_11rem_2rem]">
      <Labelled text="What it requires"><input maxLength={300} value={c.title} onChange={(e) => onChange({ title: e.target.value })} className={small} /></Labelled>
      <Labelled text="Comparison"><input maxLength={1000} placeholder="a/b <= 0.4" value={c.expression} onChange={(e) => onChange({ expression: e.target.value })} className={cn(small, 'type-equation')} /></Labelled>
      <Labelled text="Page or clause"><input maxLength={300} value={c.locator} onChange={(e) => onChange({ locator: e.target.value })} className={small} /></Labelled>
      <Labelled text="When it is not met"><select value={c.severity} onChange={(e) => onChange({ severity: e.target.value as DraftCondition['severity'] })} className={small}><option value="warn">Warn and go on</option><option value="stop">Stop the calculation</option></select></Labelled>
      <IconButton label={`Remove condition ${c.title}`} onClick={onRemove}><Trash2 size={15} /></IconButton></div>
      <Problems list={problems} /></li>
  );
}

function CaseRow({ draft: d, c, problems, onChange, onRemove }: { draft: MethodDraft; c: DraftCase; problems: DraftProblem[]; onChange: (c: Partial<DraftCase>) => void; onRemove: () => void }) {
  const expect = (i: number, x: Partial<DraftCase['expected'][number]>) => onChange({ expected: c.expected.map((e, j) => (j === i ? { ...e, ...x } : e)) });
  return (
    <li className="space-y-3 px-4 py-3.5">
      <div className="flex items-end gap-2"><Labelled text="Title" className="flex-1"><input maxLength={300} value={c.title} onChange={(e) => onChange({ title: e.target.value })} className={small} /></Labelled><Labelled text="Page or example number" className="w-48"><input maxLength={300} value={c.locator} onChange={(e) => onChange({ locator: e.target.value })} className={small} /></Labelled><IconButton label={`Remove ${c.title}`} onClick={onRemove}><Trash2 size={15} /></IconButton></div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div><p className="type-th mb-1 text-ink-muted">Given</p><div className="space-y-1.5">{d.parameters.filter((p) => p.id).map((p) => { const q = c.inputs[p.id] ?? { value: '', unit: p.unit }; return <div key={p.key} className="grid grid-cols-[3.5rem_1fr_6.5rem] items-center gap-2"><span className="type-td font-semibold text-ink">{p.id}</span><input aria-label={`${c.title}, ${p.id}`} inputMode="decimal" maxLength={40} value={q.value} onChange={(e) => onChange({ inputs: { ...c.inputs, [p.id]: { ...q, value: e.target.value } } })} className={small} /><UnitSelect label={`${c.title}, unit of ${p.id}`} units={unitsFor(dimensionOf(p.unit))} value={q.unit} onChange={(unit) => onChange({ inputs: { ...c.inputs, [p.id]: { ...q, unit } } })} /></div>; })}</div></div>
        <div><p className="type-th mb-1 text-ink-muted">Published answers, intermediate ones too</p>
          <div className="space-y-1.5">{c.expected.map((e, i) => { const [list, place] = e.id.split('@'), curve = d.curves?.find((x) => x.id === list), s = curve ?? d.steps.find((x) => x.id === e.id); return (
            <div key={i} className="grid grid-cols-[5rem_1fr_5.5rem] items-center gap-2 border-l-2 border-line pl-2.5 sm:grid-cols-[5rem_1fr_5.5rem_5rem_4.5rem_2rem]">
              <span className="block"><select aria-label="Result" value={curve ? `${list}@` : e.id} onChange={(x) => { const id = x.target.value; expect(i, { id, unit: [...d.steps, ...(d.curves ?? [])].find((y) => y.id === id.replace('@', ''))?.unit ?? e.unit }); }} className={small}><option value="">Choose</option>{d.steps.filter((x) => x.id).map((x) => <option key={x.key} value={x.id}>{x.id}</option>)}{d.curves?.filter((x) => x.id).map((x) => <option key={x.key} value={`${x.id}@`}>{x.id} at …</option>)}</select>{curve && <input aria-label={`${curve.along.name || 'Place'} of the answer`} placeholder={curve.along.id || 'at'} inputMode="decimal" maxLength={30} value={place ?? ''} onChange={(x) => expect(i, { id: `${list}@${x.target.value.trim()}` })} className={cn(small, 'mt-1')} />}</span>
              <input aria-label={`Published ${e.id}`} inputMode="decimal" maxLength={40} value={e.value} onChange={(x) => expect(i, { value: x.target.value })} className={small} />
              <UnitSelect label={`Unit of published ${e.id}`} units={s ? unitsFor(dimensionOf(s.unit)) : ALL_UNITS} value={e.unit} onChange={(unit) => expect(i, { unit })} />
              <input aria-label={`Tolerance for ${e.id}`} placeholder="Within" inputMode="decimal" maxLength={40} value={e.tolerance} onChange={(x) => expect(i, { tolerance: x.target.value })} className={small} />
              <select aria-label={`Kind of tolerance for ${e.id}`} value={e.relative ? 'r' : 'a'} onChange={(x) => expect(i, { relative: x.target.value === 'r' })} className={small}><option value="a">{e.unit === '1' ? 'units' : e.unit}</option><option value="r">%</option></select>
              <IconButton label={`Remove answer ${e.id}`} onClick={() => onChange({ expected: c.expected.filter((_, j) => j !== i) })}><Trash2 size={14} /></IconButton>
              <input aria-label={`Reason for the tolerance of ${e.id}`} placeholder="Why this tolerance is fair" maxLength={300} value={e.reason} onChange={(x) => expect(i, { reason: x.target.value })} className={cn(small, 'col-span-full')} />
            </div>); })}</div>
          <Button className="mt-2 h-8" onClick={() => onChange({ expected: [...c.expected, { id: '', value: '', unit: '1', tolerance: '', relative: true, reason: '' }] })}><Plus size={14} aria-hidden />Add answer</Button></div>
      </div>
      <Labelled text="What was found, for example a suspected misprint. It goes into the verification report"><textarea rows={2} maxLength={DRAFT_LIMITS.notes} value={c.notes} onChange={(e) => onChange({ notes: e.target.value })} className={cn(CONTROL, 'resize-y px-2 py-1.5')} /></Labelled>
      <Problems list={problems} />
    </li>
  );
}
