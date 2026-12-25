'use client';
import { useState } from 'react';
import LinesChart, { type Row } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import { SelectField, TextField } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import { runCalculation, toNumber, type MethodologyDefinition, type Quantity } from '@/lib/river-training';

const unitText = (u: string) => (u === '1' ? 'no unit' : u);

/** Repeats the whole calculation while one input moves through a range the user chooses. */
export default function Sensitivity({ method, inputs }: { method: MethodologyDefinition; inputs: Record<string, Quantity> }) {
  const [vary, setVary] = useState({ parameter: '', from: '', to: '', output: '' });
  const outputs = method.steps.map((s) => s.result);
  const p = method.parameters.find((x) => x.id === vary.parameter);
  const out = outputs.find((o) => o.id === vary.output) ?? outputs.find((o) => ['Q', 'y', 'yc'].includes(o.id)) ?? outputs[outputs.length - 1];
  const [from, to] = [toNumber(vary.from), toNumber(vary.to)];
  const rows: Row[] = !p || !(from < to) ? [] : Array.from({ length: 41 }, (_, i) => {
    const x = from + ((to - from) * i) / 40;
    const r = runCalculation(method, { ...inputs, [p.id]: { value: x, unit: p.unit } });
    return { x, v: r.status === 'completed' ? r.outputs[out.id].value : null };
  });
  return (
    <Pane title="What if one input changes?" note="Every point is a full calculation">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SelectField label="Vary" value={vary.parameter} onChange={(e) => setVary({ ...vary, parameter: e.target.value, from: '', to: '' })}><option value="" disabled>Choose an input</option>{method.parameters.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</SelectField>
        <TextField label={`From${p ? ` (${unitText(p.unit)})` : ''}`} inputMode="decimal" value={vary.from} onChange={(e) => setVary({ ...vary, from: e.target.value })} />
        <TextField label={`To${p ? ` (${unitText(p.unit)})` : ''}`} inputMode="decimal" value={vary.to} onChange={(e) => setVary({ ...vary, to: e.target.value })} error={Number.isFinite(from) && Number.isFinite(to) && from >= to ? 'Must be larger than From.' : undefined} />
        <SelectField label="Show" value={out.id} onChange={(e) => setVary({ ...vary, output: e.target.value })}>{outputs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</SelectField>
      </div>
      {rows.some((r) => r.v !== null) ? <div className="mt-3"><LinesChart rows={rows} series={[{ key: 'v', name: out.name, color: SERIES[0] }]} unit={out.unit === '1' ? '' : out.unit} decimals={3} xLabel={`${p!.name}${p!.unit === '1' ? '' : `, ${p!.unit}`}`} yLabel={out.name} vLines={inputs[p!.id].value >= from && inputs[p!.id].value <= to ? [{ x: inputs[p!.id].value, label: 'Your value' }] : []} height={250} /></div>
        : <p className="type-caption mt-3 text-ink-2">Choose an input and a range to see how the result responds.</p>}
    </Pane>
  );
}
