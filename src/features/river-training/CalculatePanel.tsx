'use client';
import { useState } from 'react';
import { Eraser, Save } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { ProvenanceNote } from '@/components/ui/Provenance';
import { siteConfig } from '@/config/siteConfig';
import { useMethodInputs } from '@/data/methodStore';
import { saveRun, useRuns } from '@/data/runStore';
import { cn } from '@/lib/cn';
import { describeRange, dimensionOf, makeRun, runCalculation, toNumber, unitsFor, type CalculationResult, type MethodDraft, type MethodologyDefinition, type Quantity, type Scenario } from '@/lib/river-training';
import { UnitSelect } from './MethodEditor';
import DoubtPanel from './DoubtPanel';
import Sensitivity from './Sensitivity';
import TraceTable from './TraceTable';

export type CaseRun = { inputs: Record<string, Quantity>; complete: boolean; result: CalculationResult | null };
export function useCaseRun(scenario: Scenario | null, method: MethodologyDefinition | null): CaseRun & { entries: ReturnType<typeof useMethodInputs>[0]; setEntries: ReturnType<typeof useMethodInputs>[1] } {
  const [entries, setEntries] = useMethodInputs(scenario?.id ?? 'none', method?.id ?? 'none');
  const inputs: Record<string, Quantity> = {};
  for (const p of method?.parameters ?? []) { const e = entries[p.id], v = toNumber(e?.value ?? ''); if (!Number.isNaN(v)) inputs[p.id] = { value: v, unit: e.unit }; }
  const complete = method !== null && method.parameters.every((p) => inputs[p.id]);
  return { entries, setEntries, inputs, complete, result: method && (complete || method.status === 'awaiting-reference') ? runCalculation(method, inputs) : null };
}

/** Inputs for one engineering case, each typed in or taken from its site data, and the calculation they give. */
export default function CalculatePanel({ scenario, method, draft, run, onRuns }: { scenario: Scenario; method: MethodologyDefinition; draft: MethodDraft | null; onRuns: () => void; run: ReturnType<typeof useCaseRun> }) {
  const { entries, setEntries, inputs, complete, result } = run;
  const issues = result?.issues ?? [], count = useRuns().length;
  const [saved, setSaved] = useState('');
  const save = async () => {
    const r = draft && makeRun({ id: crypto.randomUUID(), name: `${scenario.name}, run ${count + 1}`.slice(0, 160), at: new Date().toISOString(), appVersion: siteConfig.version, caseId: scenario.id, caseName: scenario.name, method: draft, inputs: Object.fromEntries(draft.parameters.map((p) => [p.id, entries[p.id]])) });
    setSaved(r ? ((await saveRun(r)) ?? `${r.name} saved.`) : 'This method cannot run yet.');
  };
  return (
    <PaneGrid>
      <Pane title="Inputs" note={scenario.name} actions={<>{draft && draft.cases.length > 0 && <select aria-label="Fill in from a solved example" value="" onChange={(e) => { const c = draft.cases.find((x) => x.key === e.target.value); if (c) setEntries(structuredClone(c.inputs)); }} className={cn(CONTROL, 'h-8 max-w-56 px-2')}><option value="">Fill in from an example…</option>{draft.cases.map((c) => <option key={c.key} value={c.key}>{c.title || 'An example without a title'}</option>)}</select>}<Button className="h-8" onClick={() => setEntries({})}><Eraser size={14} aria-hidden />Clear</Button></>}>
        <ul className="grid grid-cols-1 gap-x-6 gap-y-3.5 sm:grid-cols-[repeat(auto-fill,minmax(250px,1fr))]">
          {method.parameters.map((p) => {
            const e = entries[p.id] ?? { value: '', unit: p.unit }, set = (value: string, unit = e.unit) => setEntries({ ...entries, [p.id]: { value, unit } });
            const fits = scenario.data.filter((x) => dimensionOf(x.unit) === dimensionOf(p.unit));
            const wrong = e.value.trim() !== '' && Number.isNaN(toNumber(e.value)) ? 'Enter a number, using a point for decimals.' : issues.find((i) => i.parameterId === p.id)?.message;
            return (
              <li key={p.id}>
                <p className="type-metric flex justify-between gap-3 text-ink-2"><span>{p.name}, <strong className="font-semibold text-ink">{p.symbol}</strong></span><span className="type-source text-right">{p.source.locator}</span></p>
                <div className="mt-1 flex gap-2"><input aria-label={p.name} inputMode="decimal" maxLength={40} value={e.value} aria-invalid={wrong ? true : undefined} onChange={(x) => set(x.target.value)} className={cn(CONTROL, 'h-9')} /><UnitSelect label={`Unit of ${p.name}`} className="h-9 w-28" units={unitsFor(dimensionOf(p.unit))} value={e.unit} onChange={(u) => set(e.value, u)} /></div>
                {fits.length > 0 && <select aria-label={`Site data for ${p.name}`} value="" onChange={(x) => { const s = fits.find((y) => y.id === x.target.value); if (s) set(String(s.value), s.unit); }} className="type-caption mt-1 w-full rounded-control bg-transparent text-accent"><option value="">Use a value from the site data</option>{fits.map((s) => <option key={s.id} value={s.id}>{s.name}: {s.value} {s.unit}</option>)}</select>}
                {wrong ? <p className="type-caption mt-1 text-crit">{wrong}</p> : p.validRange && <p className="type-caption mt-0.5 text-ink-muted">Allowed: {describeRange(p.validRange, p.unit)}</p>}
              </li>
            );
          })}
        </ul>
      </Pane>
        <Pane title="Calculation" note={`${method.title}, version ${method.version}`} actions={draft && <>{saved && <span role="status" className="type-caption text-ink-2">{saved} <button type="button" onClick={onRuns} className="text-accent underline underline-offset-2">See saved runs</button></span>}<Button className="h-8" disabled={!complete} onClick={() => void save()}><Save size={14} aria-hidden />Save this run</Button></>}>
        <div className="mb-4"><ProvenanceNote kind="unverified">This method was typed in by the user and has not been approved. The results are arithmetic on those equations, not a design.</ProvenanceNote></div>
        {result ? <TraceTable result={result} /> : <p className="type-body text-ink-2">Fill in every input. Each step will then show its equation, values, result and page.</p>}</Pane>
        {complete && draft && result?.status === 'completed' && <DoubtPanel key={`d${method.id}`} draft={draft} inputs={inputs} />}
        {complete && result?.status === 'completed' && <Sensitivity key={method.id} method={method} inputs={inputs} />}
    </PaneGrid>
  );
}
