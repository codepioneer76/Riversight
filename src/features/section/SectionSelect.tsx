import { SelectField } from '@/components/ui/Field';
import { SOURCE_GROUPS, type SectionSource } from './sectionSources';

export default function SectionSelect({ label, sources, value, onChange, none, className }: { label: string; sources: SectionSource[]; value: string; onChange: (id: string) => void; none?: string; className?: string }) {
  return (
    <SelectField label={label} value={value} onChange={(e) => onChange(e.target.value)} className={className}>
      {none && <option value="">{none}</option>}
      {SOURCE_GROUPS.map((g) => { const list = sources.filter((s) => s.group === g); return list.length > 0 && <optgroup key={g} label={g}>{list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>; })}
    </SelectField>
  );
}
