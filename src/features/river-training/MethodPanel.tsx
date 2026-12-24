import type { MethodologyDefinition } from '@/lib/river-training';

const STATUS = { 'awaiting-reference': 'Awaiting the reference document', 'under-review': 'Under review', approved: 'Approved' } as const;
const NEEDED = [
  'The full document or chapters, with title, author, edition and year',
  'Every table, chart and notation list it refers to',
  'All solved examples, with their intermediate steps',
  'Any errata, and any standards it cites for coefficients',
];

export default function MethodPanel({ method: m }: { method: MethodologyDefinition }) {
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-1 sm:grid-cols-[12rem_1fr] gap-x-6 gap-y-3 text-sm">
        <Row k="Method" v={m.title} />
        <Row k="Status" v={STATUS[m.status]} />
        <Row k="Implementation version" v={m.version} />
        <Row k="Reference" v={m.reference ? `${m.reference.authors}, ${m.reference.title}, ${m.reference.edition}, ${m.reference.year}` : 'Not supplied'} />
        <Row k="Inputs defined" v={String(m.parameters.length)} />
        <Row k="Calculation steps" v={String(m.steps.length)} />
      </dl>
      {m.status === 'awaiting-reference' && (
        <section>
          <h2 className="font-semibold text-text-primary mb-2">What is needed</h2>
          <ul className="list-disc pl-5 space-y-1 text-sm text-text-secondary">{NEEDED.map((n) => <li key={n}>{n}</li>)}</ul>
        </section>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <><dt className="text-text-secondary">{k}</dt><dd className="text-text-primary">{v}</dd></>;
}
