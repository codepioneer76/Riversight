'use client';
import { Plus, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import { cn } from '@/lib/cn';
import { DRAFT_LIMITS, type DraftConstant, type DraftProblem, type MethodDraft } from '@/lib/river-training';
import { Problems, UnitSelect } from './MethodEditor';

const small = cn(CONTROL, 'h-8 px-2'), remove = 'grid size-8 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink';
interface Props { draft: MethodDraft; about: (where: string) => DraftProblem[]; set: (c: Partial<MethodDraft>) => void }

/** Coefficients under their own name, so that each one has its page and shows up in every calculation. */
export function ConstantsPane({ draft: d, about, set }: Props) {
  return (
    <Pane title="Constants and coefficients" note={String(d.constants.length)} pad={false} actions={<Button className="h-8" disabled={d.constants.length >= DRAFT_LIMITS.constants} onClick={() => set({ constants: [...d.constants, { key: crypto.randomUUID(), id: '', name: '', value: '', unit: '1', locator: '' }] })}><Plus size={14} aria-hidden />Add constant</Button>}>
      {d.constants.length === 0 ? <p className="type-body p-4 text-ink-2">Add fixed numbers that the reference gives, such as a coefficient. RIVERSIGHT supplies none.</p> : (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Constants">
          <table className="w-full min-w-[640px]"><thead><tr className="border-b border-line text-left">{['Symbol', 'Name', 'Value', 'Unit', 'Page or table', ''].map((h) => <th key={h} scope="col" className="type-th px-2 py-1.5 text-ink-muted first:pl-4">{h || <span className="sr-only">Remove</span>}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{d.constants.map((c) => { const change = (x: Partial<DraftConstant>) => set({ constants: d.constants.map((y) => (y.key === c.key ? { ...y, ...x } : y)) }); return (
              <tr key={c.key} id={`symbol-${c.id}`} className="align-top">
                <td className="w-24 py-1.5 pl-4 pr-2"><input aria-label="Symbol of the constant" maxLength={32} value={c.id} onChange={(e) => change({ id: e.target.value.trim() })} className={cn(small, 'font-semibold')} /></td>
                <td className="px-2 py-1.5"><input aria-label={`Name of constant ${c.id}`} maxLength={300} value={c.name} onChange={(e) => change({ name: e.target.value })} className={small} /><Problems list={about(`Constant ${c.id || '?'}`)} /></td>
                <td className="w-28 px-2 py-1.5"><input aria-label={`Value of ${c.id}`} inputMode="decimal" maxLength={40} value={c.value} onChange={(e) => change({ value: e.target.value })} className={small} /></td>
                <td className="w-28 px-2 py-1.5"><UnitSelect label={`Unit of constant ${c.id}`} value={c.unit} onChange={(unit) => change({ unit })} /></td>
                <td className="w-44 px-2 py-1.5"><input aria-label={`Source of constant ${c.id}`} placeholder="p. 14, Table 2" maxLength={300} value={c.locator} onChange={(e) => change({ locator: e.target.value })} className={small} /></td>
                <td className="w-10 py-1.5 pr-3"><button type="button" aria-label={`Remove constant ${c.id}`} title="Remove" className={remove} onClick={() => set({ constants: d.constants.filter((y) => y.key !== c.key) })}><Trash2 size={15} /></button></td>
              </tr>); })}</tbody></table>
        </div>
      )}
    </Pane>
  );
}

export function AssumptionsPane({ draft: d, about, set }: Props) {
  return (
    <Pane title="Assumptions" note="Reported with every result" pad={false} actions={<Button className="h-8" disabled={d.assumptions.length >= DRAFT_LIMITS.assumptions} onClick={() => set({ assumptions: [...d.assumptions, { key: crypto.randomUUID(), text: '', locator: '' }] })}><Plus size={14} aria-hidden />Add assumption</Button>}>
      {d.assumptions.length === 0 ? <p className="type-body p-4 text-ink-2">Add what the reference takes for granted, in its own words, with the page.</p> : <ul className="divide-y divide-line">{d.assumptions.map((a, i) => { const change = (x: Partial<typeof a>) => set({ assumptions: d.assumptions.map((y) => (y.key === a.key ? { ...y, ...x } : y)) }); return (
        <li key={a.key} className="px-4 py-2.5"><div className="flex gap-2"><input aria-label={`Assumption ${i + 1}`} maxLength={DRAFT_LIMITS.notes} value={a.text} onChange={(e) => change({ text: e.target.value })} className={cn(small, 'flex-1')} /><input aria-label={`Page of assumption ${i + 1}`} placeholder="Page or clause" maxLength={300} value={a.locator} onChange={(e) => change({ locator: e.target.value })} className={cn(small, 'w-40')} /><button type="button" aria-label={`Remove assumption ${i + 1}`} title="Remove" className={remove} onClick={() => set({ assumptions: d.assumptions.filter((y) => y.key !== a.key) })}><Trash2 size={15} /></button></div><Problems list={about(`Assumption ${i + 1}`)} /></li>); })}</ul>}
    </Pane>
  );
}
