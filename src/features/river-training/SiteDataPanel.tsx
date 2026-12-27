'use client';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { LIMITS, UNITS, dimensionOf, parseDatum, type DatumDraft, type Dimension, type Scenario, type Unit } from '@/lib/river-training';
import CaseData from './CaseData';
import { scenarioStore } from './scenarioStore';

const BLANK: DatumDraft = { name: '', value: '', unit: '', source: '' };
const DIMENSIONS: Record<Dimension, string> = {
  dimensionless: 'No dimension', length: 'Length', area: 'Area', volume: 'Volume', velocity: 'Velocity', discharge: 'Discharge',
  unitDischarge: 'Discharge per unit width', density: 'Density', time: 'Time', angle: 'Angle', mass: 'Mass', acceleration: 'Acceleration', force: 'Force', lineForce: 'Force for each metre', stress: 'Stress or pressure', unitWeight: 'Unit weight', viscosity: 'Kinematic viscosity', chezy: 'Chézy coefficient', roughness: 'Manning roughness',
};
const allUnits = Object.keys(UNITS) as Unit[];
export const unitLabel = (u: Unit) => (u === '1' ? 'none' : u);

export default function SiteDataPanel({ scenario }: { scenario: Scenario }) {
  const [draft, setDraft] = useState(BLANK);
  const [errors, setErrors] = useState<Partial<Record<keyof DatumDraft, string>>>({});
  const set = (change: Partial<Scenario>) => scenarioStore.update(scenario.id, change);
  const edit = (field: keyof DatumDraft) => (e: { target: { value: string } }) => setDraft({ ...draft, [field]: e.target.value });

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (scenario.data.length >= LIMITS.data) return setErrors({ name: `A scenario can hold ${LIMITS.data} values.` });
    const r = parseDatum(draft, crypto.randomUUID());
    if (!r.ok) return setErrors(r.errors);
    set({ data: [...scenario.data, r.datum] });
    setDraft(BLANK);
    setErrors({});
  };

  return (
    <div className="space-y-7">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ScenarioName key={scenario.name} name={scenario.name} onSave={(name) => set({ name })} />
        <TextField label="River" maxLength={LIMITS.shortText} value={scenario.river} onChange={(e) => set({ river: e.target.value })} />
        <TextField label="Reach or location" maxLength={LIMITS.shortText} value={scenario.reach} onChange={(e) => set({ reach: e.target.value })} />
      </div>

      <section>
        <h2 className="type-section text-ink">Site data</h2>
        <p className="type-body mb-4 mt-1 max-w-[75ch] text-ink-2">Record measured or published values with their source. The method will say which ones it needs once it is supplied.</p>

        <form onSubmit={add} noValidate className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_2fr_auto] gap-4 items-start">
          <TextField label="Name" value={draft.name} onChange={edit('name')} error={errors.name} />
          <TextField label="Value" inputMode="decimal" value={draft.value} onChange={edit('value')} error={errors.value} />
          <SelectField label="Unit" value={draft.unit} onChange={edit('unit')} error={errors.unit}>
            <option value="" disabled>Choose</option>
            {(Object.keys(DIMENSIONS) as Dimension[]).map((d) => (
              <optgroup key={d} label={DIMENSIONS[d]}>{allUnits.filter((u) => dimensionOf(u) === d).map((u) => <option key={u} value={u}>{unitLabel(u)}</option>)}</optgroup>
            ))}
          </SelectField>
          <TextField label="Source" value={draft.source} onChange={edit('source')} error={errors.source} />
          <Button type="submit" variant="primary" className="xl:mt-6">Add value</Button>
        </form>

        {scenario.data.length > 0 && (
          <div className="mt-5">
            <Table caption="Site data" columns={[{ label: 'Name' }, { label: 'Value', numeric: true }, { label: 'Unit' }, { label: 'Source' }, { label: 'Remove', hidden: true }]}>
              {scenario.data.map((d) => (
                <tr key={d.id}>
                  <RowHead>{d.name}</RowHead>
                  <Cell numeric className="pr-2">{d.value}</Cell>
                  <Cell className="type-unit">{unitLabel(d.unit)}</Cell>
                  <Cell className="type-source">{d.source}</Cell>
                  <Cell className="py-0 text-right">
                    <button type="button" aria-label={`Remove ${d.name}`} onClick={() => set({ data: scenario.data.filter((x) => x.id !== d.id) })} className="grid size-9 place-items-center rounded-control text-ink-2 hover:bg-crit/10 hover:text-crit"><Trash2 size={15} /></button>
                  </Cell>
                </tr>
              ))}
            </Table>
          </div>
        )}
      </section>

      <CaseData scenario={scenario} />

      <TextArea label="Notes" maxLength={LIMITS.notes} value={scenario.notes} onChange={(e) => set({ notes: e.target.value })} />
    </div>
  );
}

/** Saved on leaving the field, so a scenario can never be stored without a name. */
function ScenarioName({ name, onSave }: { name: string; onSave: (name: string) => void }) {
  const [text, setText] = useState(name);
  const save = () => {
    const next = text.trim();
    if (next && next !== name) onSave(next);
    else setText(name);
  };
  return <TextField label="Scenario name" maxLength={LIMITS.shortText} value={text} onChange={(e) => setText(e.target.value)} onBlur={save} />;
}
