import Panel from '@/components/ui/Panel';
import { ProvenanceNote } from '@/components/ui/Provenance';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { samplePredictions } from '@/data/mockPredictions';

const show = (n: number) => n.toLocaleString('en-IN');

export default function PredictionTable() {
  return (
    <div className="space-y-5">
      <ProvenanceNote kind="simulated">
        These are fixed sample records. No model is trained or connected, so no confidence or accuracy is shown. Nothing
        here is a forecast or a recommendation.
      </ProvenanceNote>
      <Panel flush title="Sample model outputs">
        <Table inset caption="Sample model outputs" columns={[{ label: 'Output' }, { label: 'Now', numeric: true }, { label: 'Later', numeric: true }, { label: 'Unit' }, { label: 'Period' }, { label: 'Inputs it would use' }, { label: 'Model' }]}>
          {samplePredictions.map((p) => (
            <tr key={p.id} className="align-top">
              <RowHead className="min-w-60">{p.title}<span className="type-caption block max-w-xs font-normal text-ink-2">{p.description}</span></RowHead>
              <Cell numeric>{show(p.currentValue)}</Cell>
              <Cell numeric className="pr-2">{show(p.predictedValue)}</Cell>
              <Cell className="type-unit">{p.unit}</Cell>
              <Cell className="whitespace-nowrap">{p.horizon}</Cell>
              <Cell className="min-w-56">{p.factors.map((f) => <span key={f.name} className="block">{f.name}: {show(f.value)} {f.unit}</span>)}</Cell>
              <Cell className="min-w-44">Not connected<span className="type-caption block text-ink-muted">{p.intendedModel}</span></Cell>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}
