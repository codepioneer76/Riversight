import { ProvenanceTag } from '@/components/ui/Provenance';
import Status, { type Tone } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { summarise, type CalculationStep, type CaseReport } from '@/lib/river-training';
import { showNumber, showQuantity } from './format';

const OUTCOME: Record<CaseReport['outcome'], [Tone, string]> = { passed: ['ok', 'Passed'], failed: ['crit', 'Failed'], 'not-run': ['unavailable', 'Not run'] };
const COLUMNS = [
  { label: 'Result' }, { label: 'Expected', numeric: true }, { label: 'Calculated', numeric: true }, { label: 'Absolute error', numeric: true },
  { label: 'Relative error', numeric: true }, { label: 'Tolerance basis' }, { label: 'Outcome' },
];

/** What is left of the last binary digits of the computer is not a difference between the program and the document. */
const small = (v: number, scale: number) => (v !== 0 && v <= 1e-12 * Math.max(Math.abs(scale), 1e-300) ? 'below 1e-12' : showNumber(v));

export default function VerificationTable({ reports, steps = [] }: { reports: CaseReport[]; steps?: readonly CalculationStep[] }) {
  // A result that a later equation reads is a step on the way, not an answer of the method.
  const between = new Set(steps.flatMap((s) => s.uses));
  if (reports.length === 0) {
    return (
      <div className="type-body max-w-[75ch] space-y-3 text-ink-2">
        <p><ProvenanceTag kind="unverified" className="mr-2 font-medium">Not verified.</ProvenanceTag>No published examples have been entered, because the reference has not been supplied.</p>
        <p>Verification will show whether the program reproduces the published answers. It cannot show whether a design is safe in a real river.</p>
      </div>
    );
  }
  const n = summarise(reports);
  return (
    <div className="space-y-6">
      <p className="type-meta text-ink-2">{n.passed} passed, {n.failed} failed, {n.notRun} not run</p>
      {reports.map((r) => (
        <section key={r.caseId}>
          <h3 className="type-panel flex items-center gap-4 text-ink">{r.title}<Status tone={OUTCOME[r.outcome][0]}>{OUTCOME[r.outcome][1]}</Status></h3>
          {r.message && <p className="type-body mt-1 text-ink-2">{r.message}</p>}
          <div className="mt-2">
            <Table caption={`Comparison for ${r.title}`} columns={COLUMNS}>
              {r.comparisons.map((c) => (
                <tr key={c.resultId}>
                  <RowHead>{c.resultId}{between.has(c.resultId) && <span className="type-caption ml-2 font-normal text-ink-2">intermediate</span>}</RowHead>
                  <Cell numeric>{showQuantity(c.expected.value, c.expected.unit)}</Cell>
                  <Cell numeric>{c.actual === null ? 'None' : showQuantity(c.actual, c.expected.unit)}</Cell>
                  <Cell numeric>{c.absoluteError === null ? 'None' : small(c.absoluteError, c.expected.value)}</Cell>
                  <Cell numeric>{c.relativeError === null ? 'Not defined' : `${small(c.relativeError * 100, 100)}%`}</Cell>
                  <Cell>{c.toleranceReason}</Cell>
                  <Cell><Status tone={c.passed ? 'ok' : 'crit'}>{c.passed ? 'Pass' : 'Fail'}</Status></Cell>
                </tr>
              ))}
            </Table>
          </div>
        </section>
      ))}
    </div>
  );
}
