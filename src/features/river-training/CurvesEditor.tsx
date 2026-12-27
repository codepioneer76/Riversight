'use client';
import { Plus, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import { cn } from '@/lib/cn';
import { DRAFT_LIMITS, type DraftCurve, type DraftProblem, type MethodDraft } from '@/lib/river-training';
import { Problems, UnitSelect } from './MethodEditor';

const small = cn(CONTROL, 'h-8 px-2');

/** Results that are a list, such as one value for each distance along a wall. */
export default function CurvesPane({ draft: d, about, set }: { draft: MethodDraft; about: (where: string) => DraftProblem[]; set: (c: Partial<MethodDraft>) => void }) {
  const curves = d.curves ?? [], keep = (next: DraftCurve[]) => set({ curves: next.length ? next : undefined });
  return (
    <Pane title="Lists of results" note="One equation, repeated while one quantity runs" pad={false} actions={<Button className="h-8" disabled={curves.length >= DRAFT_LIMITS.curves || !d.steps.length} onClick={() => keep([...curves, { key: crypto.randomUUID(), id: '', name: '', unit: 'm', locator: '', equation: '', expression: '', along: { id: 'x', name: '', unit: 'm', from: '0', to: '', step: '' } }])}><Plus size={14} aria-hidden />Add list</Button>}>
      {curves.length === 0 ? <p className="type-body p-4 text-ink-2">Add one when the reference gives a value for each place or each spur, not a single number. It may use every input and result.</p> : <ul className="divide-y divide-line">{curves.map((c) => {
        const change = (x: Partial<DraftCurve>) => keep(curves.map((y) => (y.key === c.key ? { ...y, ...x } : y))), along = (x: Partial<DraftCurve['along']>) => change({ along: { ...c.along, ...x } });
        const field = (text: string, value: string, on: (v: string) => void, more = '', max = 300) => <label className={cn('type-caption block min-w-0 text-ink-2', more)}>{text}<input maxLength={max} spellCheck={false} value={value} onChange={(e) => on(e.target.value)} className={cn(small, 'mt-0.5')} /></label>;
        return (
          <li key={c.key} id={`symbol-${c.id}`} className="space-y-2 px-4 py-3">
            <div className="grid grid-cols-2 items-end gap-2 md:grid-cols-[6rem_minmax(0,1fr)_8rem_11rem_2rem]">
              {field('Symbol', c.id, (v) => change({ id: v.trim() }), '', 32)}{field('What it gives', c.name, (v) => change({ name: v }))}
              <div className="type-caption text-ink-2">Unit<UnitSelect label={`Unit of list ${c.id}`} value={c.unit} onChange={(unit) => change({ unit })} className="mt-0.5" /></div>
              {field('Page and equation number', c.locator, (v) => change({ locator: v }))}
              <button type="button" aria-label={`Remove list ${c.id}`} title="Remove" onClick={() => keep(curves.filter((y) => y.key !== c.key))} className="grid size-8 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-crit"><Trash2 size={15} /></button>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">{field('As printed', c.equation, (v) => change({ equation: v }), '', 1000)}{field(`Formula, with ${c.along.id || 'the running symbol'}`, c.expression, (v) => change({ expression: v }), '', 1000)}</div>
            <div className="grid grid-cols-2 items-end gap-2 md:grid-cols-[6rem_minmax(0,1fr)_8rem_repeat(3,7rem)]">
              {field('Runs', c.along.id, (v) => along({ id: v.trim() }), '', 32)}{field('Name of what runs', c.along.name, (v) => along({ name: v }))}
              <div className="type-caption text-ink-2">Its unit<UnitSelect label={`Unit of ${c.along.id}`} value={c.along.unit} onChange={(unit) => along({ unit })} className="mt-0.5" /></div>
              {field('From', c.along.from, (v) => along({ from: v }))}{field('To', c.along.to, (v) => along({ to: v }))}{field('In steps of', c.along.step, (v) => along({ step: v }))}
            </div>
            <Problems list={about(`List ${c.id || '?'}`)} />
          </li>
        );
      })}</ul>}
    </Pane>
  );
}
