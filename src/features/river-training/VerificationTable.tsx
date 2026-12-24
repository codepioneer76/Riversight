import { cn } from '@/lib/cn';
import { summarise, type CaseReport } from '@/lib/river-training';
import { showNumber, showQuantity } from './format';

const OUTCOME = { passed: ['Passed', 'text-emerald-400'], failed: ['Failed', 'text-red-300'], 'not-run': ['Not run', 'text-amber-300'] } as const;

export default function VerificationTable({ reports }: { reports: CaseReport[] }) {
  if (reports.length === 0) {
    return (
      <div className="space-y-3 max-w-2xl text-text-secondary">
        <p><strong className="text-text-primary">Not verified.</strong> No published examples have been entered, because the reference has not been supplied.</p>
        <p className="text-sm">Verification will show whether the program reproduces the published answers. It cannot show whether a design is safe in a real river.</p>
      </div>
    );
  }
  const n = summarise(reports);
  return (
    <div className="space-y-6">
      <p className="text-sm text-text-secondary">{n.passed} passed, {n.failed} failed, {n.notRun} not run</p>
      {reports.map((r) => (
        <section key={r.caseId}>
          <h3 className="text-text-primary font-medium">{r.title} <span className={cn('ml-2 text-sm', OUTCOME[r.outcome][1])}>{OUTCOME[r.outcome][0]}</span></h3>
          {r.message && <p className="text-sm text-text-secondary mt-1">{r.message}</p>}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-text-tertiary"><tr className="border-b border-border-glass">
                {['Result', 'Published', 'Calculated', 'Absolute error', 'Relative error', 'Tolerance basis', 'Outcome'].map((h) => <th key={h} scope="col" className="py-2 pr-6 font-medium whitespace-nowrap">{h}</th>)}
              </tr></thead>
              <tbody className="font-mono">
                {r.comparisons.map((c) => (
                  <tr key={c.resultId} className="border-b border-border-subtle">
                    <th scope="row" className="py-2.5 pr-6 font-normal text-text-primary">{c.resultId}</th>
                    <td className="pr-6 whitespace-nowrap">{showQuantity(c.expected.value, c.expected.unit)}</td>
                    <td className="pr-6 whitespace-nowrap">{c.actual === null ? 'None' : showQuantity(c.actual, c.expected.unit)}</td>
                    <td className="pr-6 whitespace-nowrap">{c.absoluteError === null ? 'None' : showNumber(c.absoluteError)}</td>
                    <td className="pr-6 whitespace-nowrap">{c.relativeError === null ? 'Not defined' : `${showNumber(c.relativeError * 100)}%`}</td>
                    <td className="pr-6 font-sans text-text-secondary">{c.toleranceReason}</td>
                    <td className={cn('font-sans', c.passed ? 'text-emerald-400' : 'text-red-300')}>{c.passed ? 'Pass' : 'Fail'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
