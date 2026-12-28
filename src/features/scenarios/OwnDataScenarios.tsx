'use client';
import { useMemo } from 'react';
import Link from 'next/link';
import Pane from '@/components/ui/Pane';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { useDatasets } from '@/data/datasetStore';
import { useMethods } from '@/data/methodStore';
import { findStation } from '@/data/stationStore';
import { useCases } from '@/features/river-training/scenarioStore';
import type { Dataset } from '@/lib/datasets/dataset';
import { summarise } from '@/lib/stats';

const n = (v: number) => String(Number(v.toPrecision(5)));
/** Highest value of the first column that was changed, in the copy and in its original. */
function peaks(d: Dataset, base: Dataset | undefined) {
  const c = Math.max(1, d.columns.findIndex((x, i) => i > 0 && d.whatIf!.changes.includes(`“${x}”`))), top = (x: Dataset | undefined) => summarise((x?.rows ?? []).map((r) => r[c]).filter(Number.isFinite))?.max;
  return { name: d.columns[c], unit: d.fields[c - 1]?.unit ?? '', copy: top(d), original: base?.columns[c] === d.columns[c] ? top(base) : undefined };
}

/** Scenarios made from the user's own readings: what each changed, where it stands in, and which design case and method use it. */
export default function OwnDataScenarios() {
  const all = useDatasets('time-series'), cases = useCases(), { drafts } = useMethods();
  const list = useMemo(() => all.filter((d) => d.whatIf).map((d) => { const base = all.find((x) => x.id === d.whatIf!.baseId); return { d, base, peak: peaks(d, base) }; }), [all]);
  return (
    <Pane title="What if, on your own data" note="Changed copies of imported series" pad={list.length === 0}>
      {list.length === 0 ? <p className="type-body text-ink-2">{all.length === 0 ? <>Import a time series first. <Link href="/data?kind=time-series" className="text-accent underline underline-offset-2">Open the Data studio</Link></> : <>None yet. Open a time series in the <Link href="/data" className="text-accent underline underline-offset-2">Data studio</Link>, choose Calculate, and save a what-if copy.</>}</p> : (
        <><p className="type-caption border-b border-line px-4 py-2 text-ink-2">A copy changes numbers, not river physics: raising the discharge does not raise the level with it. Copies are marked as simulated everywhere and are never observations.</p><Table inset caption="What-if copies of your data" columns={[{ label: 'Copy' }, { label: 'What was changed' }, { label: 'Highest value' }, { label: 'Shown at' }, { label: 'Design cases and methods' }]}>
          {list.map(({ d, base, peak: p }) => { const used = cases.filter((c) => c.datasets.includes(d.id)); return (
            <tr key={d.id}><RowHead><Link href={`/data?dataset=${d.id}`} className="text-accent underline-offset-2 hover:underline">{d.name}</Link><span className="type-caption block font-normal text-ink-2">From {base?.name ?? `“${d.whatIf!.baseName}”, now removed`}</span></RowHead>
              <Cell>{d.whatIf!.changes}</Cell><Cell>{p.copy === undefined ? '–' : <>{p.name}: {n(p.copy)} {p.unit}{p.original !== undefined && <span className="type-caption block text-ink-2">was {n(p.original)} {p.unit}</span>}</>}</Cell>
              <Cell>{d.stationId ? findStation(d.stationId)?.name ?? 'A deleted station' : 'Nowhere'}</Cell><Cell>{used.length === 0 ? 'None' : used.map((c) => { const m = drafts.find((x) => x.id === c.methodId); return <span key={c.id} className="block">{c.name}<span className="type-caption text-ink-2">{m ? `, ${m.title} ${m.version}` : ', no method chosen'}</span></span>; })}</Cell></tr>); })}
        </Table></>)}
    </Pane>
  );
}
