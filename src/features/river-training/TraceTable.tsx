import { ProvenanceTag } from '@/components/ui/Provenance';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import type { CalculationResult } from '@/lib/river-training';
import { showNumber, showQuantity } from './format';

export default function TraceTable({ result: r }: { result: CalculationResult }) {
  if (r.status === 'awaiting-methodology') {
    return <p className="type-body max-w-[75ch] text-ink-2">Nothing has been calculated. When the methodology is supplied, each step will appear here with its equation, inputs, result and page reference.</p>;
  }
  return (
    <div className="space-y-4">
      {r.status === 'failed' && <p role="alert" className="type-warning text-crit">Stopped at {r.failure.stepId}: {r.failure.message}</p>}
      {r.issues.map((i) => <p key={`${i.code}-${i.parameterId}`} className={i.severity === 'error' ? 'type-warning text-crit' : 'type-warning text-warn'}>{i.message}</p>)}
      {r.trace.length > 0 && (
        <Table caption="Calculation steps" columns={['Step', 'Equation', 'Inputs', 'Result', 'Source'].map((label) => ({ label }))}>
          {r.trace.map((t) => (
            <tr key={t.stepId} className="align-top">
              <RowHead>
                {t.title}
                {t.convergence && <span className="type-caption block font-normal text-ink-muted">{t.convergence.method}, {t.convergence.iterations} iterations, residual {showNumber(t.convergence.residual)}</span>}
                {t.readFromChart && <ProvenanceTag kind="unverified" className="mt-1">Read from a chart: {t.readFromChart.uncertainty}</ProvenanceTag>}
              </RowHead>
              <Cell className="type-equation whitespace-nowrap text-ink">{t.equation}</Cell>
              <Cell className="whitespace-nowrap">{t.inputs.map((i) => <span key={i.id} className="block">{i.symbol} = {showQuantity(i.value, i.unit)}</span>)}</Cell>
              <Cell className="whitespace-nowrap font-medium text-ink">{t.result.symbol} = {showQuantity(t.result.value, t.result.unit)}</Cell>
              <Cell className="type-source">{t.source.locator}</Cell>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
