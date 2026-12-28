'use client';
import { useState } from 'react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import { SelectField } from '@/components/ui/Field';
import Status from '@/components/ui/Status';
import { useDatasets, useDatasetsReady } from '@/data/datasetStore';
import { useMethods } from '@/data/methodStore';
import { NATURES, type Dataset } from '@/lib/datasets/dataset';
import { LIMITS, isUnit, type Scenario, type SiteDatum } from '@/lib/river-training';
import { metricOf, toMetric } from '@/lib/series/metricUnits';
import { summarise, type Summary } from '@/lib/stats';
import { scenarioStore } from './scenarioStore';

const FIGURES: Record<string, { label: string; of: (s: Summary) => number }> = { max: { label: 'Highest', of: (s) => s.max }, min: { label: 'Lowest', of: (s) => s.min }, mean: { label: 'Mean', of: (s) => s.mean }, median: { label: 'Median', of: (s) => s.median }, p90: { label: '90th percentile', of: (s) => s.p90 }, p10: { label: '10th percentile', of: (s) => s.p10 } };

/** A value taken from a dataset, in a unit the design studio knows. Null when the column does not state one. */
export function datumFrom(d: Dataset, column: number, figure: string, id: string): SiteDatum | null {
  const f = d.fields[column - 1], k = f?.metric ? toMetric(f.metric, f.unit) : null, s = summarise(d.rows.map((r) => r[column]).filter(Number.isFinite));
  const unit = k !== null && f.metric ? metricOf(f.metric).unit : f?.unit;
  if (!s || !isUnit(unit)) return null;
  const what = FIGURES[figure];
  return { id, name: `${what.label} of ${d.columns[column]}`.slice(0, LIMITS.shortText), value: what.of(s) * (k ?? 1), unit, source: `${d.name}, version ${d.revision}, ${s.count} readings, ${NATURES[d.nature].toLowerCase()}`.slice(0, LIMITS.shortText) };
}

/** What an engineering case draws on: its datasets and the method it is meant for. */
export default function CaseData({ scenario: s }: { scenario: Scenario }) {
  const all = useDatasets(), ready = useDatasetsReady(), { drafts } = useMethods();
  const [pick, setPick] = useState({ column: '', figure: 'max' }), [said, setSaid] = useState('');
  const set = (c: Partial<Scenario>) => scenarioStore.update(s.id, c);
  const missing = ready ? s.datasets.filter((id) => !all.some((d) => d.id === id)).length : 0, series = all.filter((d) => s.datasets.includes(d.id) && d.kind === 'time-series');
  const method = drafts.find((d) => d.id === s.methodId);
  const add = () => {
    const cut = pick.column.lastIndexOf(':'), d = series.find((x) => x.id === pick.column.slice(0, cut)), datum = d && datumFrom(d, Number(pick.column.slice(cut + 1)), pick.figure, crypto.randomUUID());
    if (!datum) return setSaid('State the measure and unit of this column in the Data studio first.');
    if (s.data.length >= LIMITS.data) return setSaid(`A case can hold ${LIMITS.data} values.`);
    set({ data: [...s.data, datum] }); setSaid(`${datum.name} added.`);
  };
  return (
    <section className="grid grid-cols-1 gap-x-8 gap-y-5 border-t border-line pt-5 lg:grid-cols-2">
      <div><h2 className="type-section text-ink">Datasets behind this case</h2>
        {all.length === 0 ? <p className="type-body mt-1 text-ink-2">None imported yet. <Link href="/data" className="text-accent underline underline-offset-2">Open the Data studio</Link></p> : <ul className="mt-2 max-h-52 space-y-1 overflow-y-auto">{all.map((d) => <li key={d.id}><label className="type-td flex items-center gap-2 text-ink"><input type="checkbox" checked={s.datasets.includes(d.id)} onChange={() => set({ datasets: s.datasets.includes(d.id) ? s.datasets.filter((x) => x !== d.id) : [...s.datasets, d.id] })} className="size-4 accent-(--rs-accent)" />{d.name}<span className="type-caption text-ink-2">version {d.revision}</span></label></li>)}</ul>}
        {missing > 0 && <p className="mt-2 flex flex-wrap items-center gap-2"><Status tone="warn">{missing} dataset{missing === 1 ? ' is' : 's are'} no longer in this browser</Status><Button className="h-8" onClick={() => set({ datasets: s.datasets.filter((id) => all.some((d) => d.id === id)) })}>Forget {missing === 1 ? 'it' : 'them'}</Button></p>}
      </div>
      <div className="space-y-4">
        <SelectField label="Method this case is meant for" value={s.methodId ?? ''} onChange={(e) => set({ methodId: e.target.value || null })}><option value="">Not chosen</option>{drafts.map((d) => <option key={d.id} value={d.id}>{d.title}, {d.version}</option>)}{s.methodId && !method && <option value={s.methodId}>A method that is no longer here</option>}</SelectField>
        {series.length > 0 && <div><p className="type-metric mb-1 text-ink-2">Take a value from a time series</p><div className="flex flex-wrap items-end gap-2"><select aria-label="Column" value={pick.column} onChange={(e) => setPick({ ...pick, column: e.target.value })} className="type-td h-9 max-w-64 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="" disabled>Column</option>{series.map((d) => <optgroup key={d.id} label={d.name}>{d.columns.slice(1).map((c, i) => <option key={c} value={`${d.id}:${i + 1}`}>{c}</option>)}</optgroup>)}</select><select aria-label="Figure" value={pick.figure} onChange={(e) => setPick({ ...pick, figure: e.target.value })} className="type-td h-9 rounded-control border border-line-strong bg-canvas px-2 text-ink">{Object.entries(FIGURES).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}</select><Button disabled={!pick.column} onClick={add}>Add as site data</Button></div></div>}
        {said && <p role="status" className="type-caption text-ink">{said}</p>}
        <p className="type-caption text-ink-2">A value is copied with its source at that moment. It does not change if the dataset is edited later.</p>
      </div>
    </section>
  );
}
