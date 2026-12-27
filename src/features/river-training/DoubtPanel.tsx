'use client';
import { useMemo, useState } from 'react';
import { CONTROL } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { cn } from '@/lib/cn';
import { chartDoubts, resultRanges, toNumber, type Doubt, type MethodDraft, type Quantity } from '@/lib/river-training';
import { showNumber } from './format';

const unitText = (u: string) => (u === '1' ? '' : ` ${u}`);

/** What the user's own doubt about each input, and the reading error of each chart, does to every result. */
export default function DoubtPanel({ draft, inputs }: { draft: MethodDraft; inputs: Record<string, Quantity> }) {
  const [by, setBy] = useState<Record<string, string>>({});
  const doubts = useMemo((): Doubt[] => [...draft.parameters.flatMap((p) => { const v = toNumber(by[p.id] ?? ''); return v > 0 && inputs[p.id] ? [{ kind: 'input' as const, id: p.id, name: p.name, by: v, unit: inputs[p.id].unit }] : []; }), ...chartDoubts(draft)], [by, draft, inputs]);
  const rows = useMemo(() => (doubts.length ? resultRanges(draft, inputs, doubts) : null), [draft, inputs, doubts]);
  const silent = draft.tables.filter((t) => t.kind === 'chart' && !(toNumber(t.error ?? '') > 0));
  return (
    <Pane title="How sure are the results?" note="The whole calculation is repeated with each value a little lower and higher">
      <ul className="grid grid-cols-2 gap-x-5 gap-y-2.5 md:grid-cols-4 xl:grid-cols-6">{draft.parameters.map((p) => <li key={p.id}><label className="type-metric block text-ink-2"><strong className="font-semibold text-ink">{p.id}</strong> may be off by ±<span className="mt-1 flex items-center gap-1.5"><input inputMode="decimal" maxLength={20} placeholder="exact" title={p.name} value={by[p.id] ?? ''} onChange={(e) => setBy({ ...by, [p.id]: e.target.value })} className={cn(CONTROL, 'h-8 px-2')} /><span className="type-caption w-12 shrink-0">{unitText(inputs[p.id]?.unit ?? p.unit)}</span></span></label></li>)}</ul>
      {silent.length > 0 && <p className="type-caption mt-3 text-warn">The reading error of {silent.map((t) => t.name || t.id).join(', ')} is not given as a number, so it is left out here. Enter it in the Methodology stage.</p>}
      {rows ? <div className="mt-4"><Table caption="Range of each result" columns={[{ label: 'Result' }, { label: 'Value', numeric: true }, { label: 'Off by about', numeric: true }, { label: 'Mostly because of' }]}>{rows.map((r) => {
        const most = [...r.shifts].map((s) => ({ s, size: Math.max(Math.abs(s.lower ?? Infinity), Math.abs(s.higher ?? Infinity)) })).filter((x) => x.size > 0).sort((a, b) => b.size - a.size)[0];
        return <tr key={r.id}><RowHead className="py-2">{r.name}, {r.id}</RowHead><Cell numeric className="py-2">{showNumber(r.value)}{unitText(r.unit)}</Cell><Cell numeric className="py-2 text-ink">{r.around === null ? 'Not known' : r.around === 0 ? 'Not affected' : `± ${showNumber(Number(r.around.toPrecision(2)))}${unitText(r.unit)}${r.value !== 0 ? ` (${showNumber(Number(((r.around / Math.abs(r.value)) * 100).toPrecision(2)))}%)` : ''}`}</Cell><Cell className="py-2">{!most ? '' : most.size === Infinity ? `The method cannot be calculated with ${most.s.doubt.id} changed that much` : `${most.s.doubt.name}`}</Cell></tr>;
      })}</Table><p className="type-caption mt-2 text-ink-2">The doubts are taken as independent of each other. The method itself is taken as right, which only field evidence can show.</p></div>
        : <p className="type-caption mt-3 text-ink-2">Enter how far one or more inputs may be off. RIVERSIGHT suggests no value.</p>}
    </Pane>
  );
}
