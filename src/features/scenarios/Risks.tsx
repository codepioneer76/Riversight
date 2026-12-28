'use client';
import { useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CONTROL, SelectField, TextField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import Status from '@/components/ui/Status';
import { decisionStore, useDecisions } from '@/data/decisionStore';
import { useHydrated } from '@/hooks/useHydrated';
import { cn } from '@/lib/cn';
import { toCsv } from '@/lib/datasets/csv';
import { LIMITS, TONES, classify, fitCells, type Risk, type RiskScale, type RiskTone } from '@/lib/decisions';
import { downloadText } from '@/lib/download';
import { Inspector, InspectorSection } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';

const LOOK: Record<RiskTone, string> = { ok: 'Green', info: 'Blue', warn: 'Amber', crit: 'Red' };
/** A list of risks judged on a scale that the user supplies. */
export default function Risks({ tabs }: { tabs: React.ReactNode }) {
  const hydrated = useHydrated(), { scale, risks } = useDecisions(), [editing, setEditing] = useState(false), ready = scale.likelihood.length > 0 && scale.consequence.length > 0 && scale.classes.length > 0;
  const setRisks = (f: (l: Risk[]) => Risk[]) => decisionStore.set((b) => ({ ...b, risks: f(b.risks) })), change = (id: string, c: Partial<Risk>) => setRisks((l) => l.map((r) => (r.id === id ? { ...r, ...c } : r)));
  const csv = () => downloadText('Risks.csv', toCsv(['hazard', 'likelihood', 'consequence', 'class', 'grounds', 'response', 'responsible', 'scale_from', 'status'], risks.map((r) => { const c = classify(scale, r); return [r.hazard, scale.likelihood[r.likelihood] ?? '', scale.consequence[r.consequence] ?? '', c.ok ? c.name : c.why, r.grounds, r.response, r.owner, scale.basis, 'preliminary, not reviewed']; })), 'text/csv');
  return (
    <Workspace fill title="Risks" data={{ kind: 'none', text: 'Judged on the scale that you enter, with its source. RIVERSIGHT has no scale of its own. Preliminary, not reviewed.' }} toolbar={<>{tabs}<Button disabled={risks.length === 0} onClick={csv}><Download size={15} aria-hidden />CSV</Button><Button variant="primary" disabled={!hydrated || risks.length >= LIMITS.risks} onClick={() => setRisks((l) => [...l, { id: crypto.randomUUID(), hazard: '', likelihood: -1, consequence: -1, grounds: '', response: '', owner: '' }])}><Plus size={15} aria-hidden />New risk</Button></>}>
      <div className="flex-1 overflow-y-auto"><PaneGrid>
        <Pane title="Scale" note={scale.basis || 'No source stated'} actions={<Button className="h-8" onClick={() => setEditing(!editing)}>{editing ? 'Done' : ready ? 'Change the scale' : 'Enter a scale'}</Button>}>
          {!ready && !editing && <p className="type-body max-w-[75ch] text-ink-2">There is no scale yet. Enter the levels of likelihood and consequence, and the class of each combination, from the manual or procedure your work follows.</p>}
          {editing ? <ScaleForm scale={scale} /> : ready && <Matrix scale={scale} />}
        </Pane>
        <Pane title="Risks" note={String(risks.length)} pad={false}>
          {risks.length === 0 ? <p className="type-body p-4 text-ink-2">None yet.</p> : <ul className="divide-y divide-line">{risks.map((r, i) => { const c = classify(scale, r); return (
            <li key={r.id} aria-label={`Risk ${i + 1}`} className="space-y-3 px-4 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3"><p className="type-td font-medium text-ink">{i + 1}. {r.hazard || 'Not described yet'}</p><span className="flex items-center gap-2">{c.ok ? <Status tone={c.tone}>{c.name}</Status> : <Status tone="unavailable">No class</Status>}<button type="button" aria-label={`Remove risk ${i + 1}`} title="Remove" onClick={() => setRisks((l) => l.filter((x) => x.id !== r.id))} className="grid size-8 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-crit"><Trash2 size={15} /></button></span></div>
              <div className="grid gap-3 md:grid-cols-3"><TextField label="What could go wrong" maxLength={300} value={r.hazard} onChange={(e) => change(r.id, { hazard: e.target.value })} />
                {(['likelihood', 'consequence'] as const).map((k) => <SelectField key={k} label={k === 'likelihood' ? 'Likelihood' : 'Consequence'} value={r[k]} onChange={(e) => change(r.id, { [k]: Number(e.target.value) })}><option value={-1}>Choose</option>{scale[k].map((n, j) => <option key={j} value={j}>{n}</option>)}</SelectField>)}
                <TextField label="Why these levels" maxLength={1000} value={r.grounds} onChange={(e) => change(r.id, { grounds: e.target.value })} /><TextField label="What will be done" maxLength={1000} value={r.response} onChange={(e) => change(r.id, { response: e.target.value })} /><TextField label="Responsible" maxLength={80} value={r.owner} onChange={(e) => change(r.id, { owner: e.target.value })} /></div>
              {!c.ok && <p className="type-caption text-ink-2">{c.why}</p>}
            </li>); })}</ul>}
        </Pane>
      </PaneGrid></div>
      <Inspector title="What a class means"><InspectorSection><p className="type-caption text-ink-2">The class is read from your table and is as good as that table and the two levels you chose. The program works out no probability and no damage.</p></InspectorSection></Inspector>
    </Workspace>
  );
}

function Matrix({ scale: s, onCell }: { scale: RiskScale; onCell?: (i: number, j: number, v: number) => void }) {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Scale of risk"><table className="type-td"><caption className="sr-only">Class for each likelihood and consequence</caption><thead><tr><th scope="col" className="type-th p-2 text-left text-ink-muted">Likelihood</th>{s.consequence.map((c, j) => <th key={j} scope="col" className="type-th p-2 text-left text-ink-muted">{c || `Consequence ${j + 1}`}</th>)}</tr></thead>
      <tbody>{s.likelihood.map((l, i) => <tr key={i}><th scope="row" className="p-2 text-left font-medium text-ink">{l || `Likelihood ${i + 1}`}</th>{s.consequence.map((c, j) => { const v = s.cells[i][j], k = s.classes[v]; return <td key={j} className="border border-line p-2">{onCell ? <select aria-label={`Class for ${l || `likelihood ${i + 1}`} and ${c || `consequence ${j + 1}`}`} value={v} onChange={(e) => onCell(i, j, Number(e.target.value))} className={cn(CONTROL, 'h-8 min-w-28 px-2')}><option value={-1}>Open</option>{s.classes.map((x, n) => <option key={n} value={n}>{x.name || `Class ${n + 1}`}</option>)}</select> : k ? <Status tone={k.tone}>{k.name}</Status> : <span className="text-ink-2">Open</span>}</td>; })}</tr>)}</tbody></table></div>
  );
}

function ScaleForm({ scale: s }: { scale: RiskScale }) {
  const set = (c: Partial<RiskScale>) => decisionStore.set((b) => ({ ...b, scale: fitCells({ ...b.scale, ...c }) }));
  const names = (k: 'likelihood' | 'consequence', title: string, note: string) => <fieldset className="space-y-2"><legend className="type-metric text-ink-2">{title}, {note}</legend>{s[k].map((n, i) => <div key={i} className="flex gap-2"><input aria-label={`${title} level ${i + 1}`} maxLength={60} value={n} onChange={(e) => set({ [k]: s[k].map((x, j) => (j === i ? e.target.value : x)) })} className={cn(CONTROL, 'h-9')} /><Remove label={`${title} level ${i + 1}`} onClick={() => decisionStore.set((b) => ({ ...b, scale: fitCells({ ...b.scale, [k]: s[k].filter((_, j) => j !== i), cells: k === 'likelihood' ? s.cells.filter((_, j) => j !== i) : s.cells.map((r) => r.filter((_, j) => j !== i)) }), risks: b.risks.map((r) => ({ ...r, [k]: r[k] === i ? -1 : r[k] > i ? r[k] - 1 : r[k] })) }))} /></div>)}<Button className="h-8" disabled={s[k].length >= LIMITS.levels} onClick={() => set({ [k]: [...s[k], ''] })}><Plus size={14} aria-hidden />Add level</Button></fieldset>;
  return (
    <div className="space-y-5">
      <TextField className="max-w-xl" label="Where this scale comes from" maxLength={300} value={s.basis} onChange={(e) => set({ basis: e.target.value })} error={s.basis.trim() ? undefined : 'Without a source nothing is classified.'} />
      <div className="grid gap-6 lg:grid-cols-3">{names('likelihood', 'Likelihood', 'rarest first')}{names('consequence', 'Consequence', 'smallest first')}
        <fieldset className="space-y-2"><legend className="type-metric text-ink-2">Classes and their colours</legend>{s.classes.map((c, i) => <div key={i} className="flex gap-2"><input aria-label={`Class ${i + 1}`} maxLength={60} value={c.name} onChange={(e) => set({ classes: s.classes.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} className={cn(CONTROL, 'h-9')} /><select aria-label={`Colour of class ${i + 1}`} value={c.tone} onChange={(e) => set({ classes: s.classes.map((x, j) => (j === i ? { ...x, tone: e.target.value as RiskTone } : x)) })} className={cn(CONTROL, 'h-9 w-28 px-2')}>{TONES.map((t) => <option key={t} value={t}>{LOOK[t]}</option>)}</select><Remove label={`class ${i + 1}`} onClick={() => set({ classes: s.classes.filter((_, j) => j !== i), cells: s.cells.map((r) => r.map((v) => (v === i ? -1 : v > i ? v - 1 : v))) })} /></div>)}<Button className="h-8" disabled={s.classes.length >= LIMITS.classes} onClick={() => set({ classes: [...s.classes, { name: '', tone: 'info' }] })}><Plus size={14} aria-hidden />Add class</Button></fieldset></div>
      {s.likelihood.length > 0 && s.consequence.length > 0 && s.classes.length > 0 && <Matrix scale={s} onCell={(i, j, v) => set({ cells: s.cells.map((r, a) => r.map((x, b) => (a === i && b === j ? v : x))) })} />}
    </div>
  );
}
const Remove = ({ label, onClick }: { label: string; onClick: () => void }) => <button type="button" aria-label={`Remove ${label}`} title="Remove" onClick={onClick} className="grid size-9 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-crit"><Trash2 size={15} /></button>;
