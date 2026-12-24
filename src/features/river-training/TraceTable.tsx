import type { CalculationResult } from '@/lib/river-training';
import { showNumber, showQuantity } from './format';

export default function TraceTable({ result: r }: { result: CalculationResult }) {
  if (r.status === 'awaiting-methodology') {
    return <p className="text-text-secondary max-w-2xl">Nothing has been calculated. When the methodology is supplied, each step will appear here with its equation, inputs, result and page reference.</p>;
  }
  return (
    <div className="space-y-4">
      {r.status === 'failed' && <p role="alert" className="text-sm text-red-300">Stopped at {r.failure.stepId}: {r.failure.message}</p>}
      {r.issues.map((i) => <p key={`${i.code}-${i.parameterId}`} className={i.severity === 'error' ? 'text-sm text-red-300' : 'text-sm text-amber-300'}>{i.message}</p>)}
      {r.trace.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-text-tertiary"><tr className="border-b border-border-glass">
              {['Step', 'Equation', 'Inputs', 'Result', 'Source'].map((h) => <th key={h} scope="col" className="py-2 pr-6 font-medium">{h}</th>)}
            </tr></thead>
            <tbody>
              {r.trace.map((t) => (
                <tr key={t.stepId} className="border-b border-border-subtle align-top">
                  <th scope="row" className="py-3 pr-6 font-normal text-text-primary">
                    {t.title}
                    {t.convergence && <span className="block text-xs text-text-tertiary mt-1">{t.convergence.method}, {t.convergence.iterations} iterations, residual {showNumber(t.convergence.residual)}</span>}
                    {t.readFromChart && <span className="block text-xs text-amber-300 mt-1">Read from a chart: {t.readFromChart.uncertainty}</span>}
                  </th>
                  <td className="py-3 pr-6 font-mono text-text-primary whitespace-nowrap">{t.equation}</td>
                  <td className="py-3 pr-6 font-mono text-text-secondary whitespace-nowrap">{t.inputs.map((i) => <span key={i.id} className="block">{i.symbol} = {showQuantity(i.value, i.unit)}</span>)}</td>
                  <td className="py-3 pr-6 font-mono text-text-primary whitespace-nowrap">{t.result.symbol} = {showQuantity(t.result.value, t.result.unit)}</td>
                  <td className="py-3 text-text-secondary">{t.source.locator}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
