'use client';
import { useState } from 'react';
import { SelectField } from '@/components/ui/Field';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { compareScenarios, type Scenario, type SiteDatum } from '@/lib/river-training';
import { showNumber, showQuantity } from './format';

const show = (d: SiteDatum | null) => (d ? showQuantity(d.value, d.unit) : 'Not entered');

export default function ComparePanel({ scenarios, active }: { scenarios: Scenario[]; active: Scenario }) {
  const others = scenarios.filter((s) => s.id !== active.id);
  const [id, setId] = useState('');
  const other = others.find((s) => s.id === id) ?? others[0];
  if (!other) return <p className="type-body text-ink-2">Create or duplicate a second scenario to compare it with this one.</p>;
  const rows = compareScenarios(active, other);
  return (
    <div className="space-y-4">
      <SelectField label={`Compare “${active.name}” with`} className="max-w-sm" value={other.id} onChange={(e) => setId(e.target.value)}>{others.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SelectField>
      {rows.length === 0 ? <p className="type-body text-ink-2">Neither scenario has site data yet.</p> : (
        <Table caption="Scenario comparison" columns={[{ label: 'Name' }, { label: active.name, numeric: true }, { label: other.name, numeric: true }, { label: 'Difference', numeric: true }, { label: 'Sources' }]}>
          {rows.map((r, i) => <tr key={i}><RowHead>{r.name}</RowHead><Cell numeric>{show(r.a)}</Cell><Cell numeric>{show(r.b)}</Cell><Cell numeric>{r.difference === null ? (r.a && r.b ? 'Different dimensions' : '') : `${r.difference > 0 ? '+' : ''}${showNumber(Number(r.difference.toPrecision(12)))}${r.a!.unit === '1' ? '' : ` ${r.a!.unit}`}`}</Cell><Cell className="type-source">{[r.a?.source, r.b?.source].filter(Boolean).join(' / ')}</Cell></tr>)}
        </Table>
      )}
      <p className="type-caption text-ink-2">Values are paired by name. Design results will be compared here too once a method can produce them.</p>
    </div>
  );
}
