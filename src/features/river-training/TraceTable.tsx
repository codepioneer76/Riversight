import { ProvenanceTag } from '@/components/ui/Provenance';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import type { CalculationResult, FailureCode } from '@/lib/river-training';
import CurveResultView from './CurveResultView';
import { showNumber, showQuantity } from './format';

const WHY: Record<FailureCode, string> = { math: 'Arithmetic', 'no-solution': 'No solution', 'outside-table': 'Outside a table', condition: 'A requirement is not met', definition: 'Fault in the method' };

export default function TraceTable({ result: r }: { result: CalculationResult }) {
  if (r.status === 'awaiting-methodology') {
    return <p className="type-body max-w-[75ch] text-ink-2">Nothing has been calculated. When the methodology is supplied, each step will appear here with its equation, inputs, result and page reference.</p>;
  }
  return (
    <div className="space-y-4">
      {r.status === 'failed' && <p role="alert" className="type-warning text-crit">{WHY[r.failure.code]}{r.failure.code !== 'condition' && `, at ${r.failure.stepId}`}. {r.failure.message}</p>}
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
              <Cell className="type-equation min-w-40 text-ink">{t.equation}</Cell>
              <Cell className="whitespace-nowrap">{t.inputs.map((i) => <span key={i.id} className="block">{i.symbol} = {showQuantity(i.value, i.unit)}</span>)}{t.lookups?.map((l, i) => <span key={`l${i}`} className="block whitespace-normal text-info" title={`${l.name}, ${l.locator}`}>{l.table}({showNumber(l.x)}{l.z !== null && `, ${showNumber(l.z)}`}) = {showNumber(l.y)}</span>)}</Cell>
              <Cell className="whitespace-nowrap font-medium text-ink">{t.result.symbol} = {showQuantity(t.result.value, t.result.unit)}</Cell>
              <Cell className="type-source">{t.source.locator}</Cell>
            </tr>
          ))}
        </Table>
      )}
      {r.status === 'completed' && r.curves.map((c) => <CurveResultView key={c.id} c={c} />)}
      {(r.status === 'completed' || r.status === 'failed') && r.checks.length > 0 && (
        <Table caption="Conditions" columns={['Condition', 'Comparison', 'Outcome', 'Source'].map((label) => ({ label }))}>
          {r.checks.map((c) => <tr key={c.id}><RowHead className="py-2">{c.title}</RowHead><Cell className="type-equation py-2 text-ink">{c.text}</Cell><Cell className="py-2"><Status tone={c.holds ? 'ok' : c.severity === 'stop' ? 'crit' : 'warn'}>{c.holds ? 'Met' : c.severity === 'stop' ? 'Not met, stopped here' : 'Not met'}</Status></Cell><Cell className="type-source py-2">{c.source.locator}</Cell></tr>)}
        </Table>
      )}
    </div>
  );
}
