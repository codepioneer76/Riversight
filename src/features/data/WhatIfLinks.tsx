'use client';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import { ProvenanceTag } from '@/components/ui/Provenance';
import { swapLink, useDatasets } from '@/data/datasetStore';
import { useMethods } from '@/data/methodStore';
import { findStation } from '@/data/stationStore';
import { useCases } from '@/features/river-training/scenarioStore';
import type { Dataset } from '@/lib/datasets/dataset';
import { showMode } from '@/workspace/showMode';

/** Where a what-if copy comes from, where it is used, and the switch between it and its original. */
export default function WhatIfLinks({ d, onSaid }: { d: Dataset; onSaid: (text: string, ok: boolean) => void }) {
  const base = useDatasets().find((x) => x.id === d.whatIf?.baseId), cases = useCases().filter((c) => c.datasets.includes(d.id)), { drafts } = useMethods();
  if (!d.whatIf) return null;
  const swap = async (from: Dataset, to: Dataset, text: string) => { const failed = await swapLink(from.id, to.id); onSaid(failed ?? text, !failed); };
  const here = d.stationId && findStation(d.stationId)?.name, there = base?.stationId && findStation(base.stationId)?.name;
  return (
    <div className="space-y-2">
      <p className="type-body text-ink"><ProvenanceTag kind="simulated" /> {d.whatIf.changes}</p>
      <p className="type-caption text-ink-2">Only these numbers were changed. No other quantity follows them, because nothing here models the river.</p>
      <p className="type-caption text-ink-2">Copy of {base ? <Link href={`/data?dataset=${base.id}`} className="text-accent underline underline-offset-2">{base.name}</Link> : `“${d.whatIf.baseName}”, which is no longer here`}, version {d.whatIf.baseRevision}{base && base.revision !== d.whatIf.baseRevision && `. The original is now version ${base.revision}, so the copy may be out of date`}.</p>
      {base && there && <Button className="h-8" onClick={() => void swap(base, d, `${there} now shows the what-if copy in every workspace. Put the original back when you are done.`).then(() => showMode('data'))}>Show it at {there} in place of the original</Button>}
      {base && here && <Button className="h-8" onClick={() => void swap(d, base, `${here} shows the original readings again.`)}>Put the original back at {here}</Button>}
      <p className="type-caption text-ink-2">{cases.length === 0 ? <>No design case uses it. <Link href="/river-training" className="text-accent underline underline-offset-2">Open the design studio</Link> to attach it to one.</> : <>Used by {cases.map((c) => { const m = drafts.find((x) => x.id === c.methodId); return `${c.name}${m ? ` (method: ${m.title}, ${m.version})` : ''}`; }).join(', ')}.</>}</p>
    </div>
  );
}
