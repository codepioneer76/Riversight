'use client';
import { SelectField } from '@/components/ui/Field';
import { LNGLAT, crsId, crsName } from '@/lib/geo/project';

const ZONES = Array.from({ length: 60 }, (_, i) => i + 1), INDIA = [42, 43, 44, 45, 46, 47];
/** Asks which coordinate system numbers are in. It suggests nothing, because a wrong zone looks right until it is seen on a map. */
export default function CrsField({ label, value, onChange, error, none }: { label: string; value: string; onChange: (id: string) => void; error?: string; none?: string }) {
  const zone = (z: number, south: boolean) => { const c = { kind: 'utm' as const, zone: z, south }; return <option key={crsId(c)} value={crsId(c)}>{`UTM zone ${z} ${south ? 'S' : 'N'}, ${Math.abs(6 * z - 186)} to ${Math.abs(6 * z - 180)}° ${z > 30 ? 'E' : 'W'} (EPSG:${crsId(c)})`}</option>; };
  return (
    <SelectField label={label} value={value} onChange={(e) => onChange(e.target.value)} error={error}>
      <option value="">Choose</option>{none && <option value="none">{none}</option>}<option value={crsId(LNGLAT)}>{crsName(LNGLAT)}</option>
      <optgroup label="UTM on WGS 84, India">{INDIA.map((z) => zone(z, false))}</optgroup><optgroup label="UTM on WGS 84, north">{ZONES.filter((z) => !INDIA.includes(z)).map((z) => zone(z, false))}</optgroup><optgroup label="UTM on WGS 84, south">{ZONES.map((z) => zone(z, true))}</optgroup>
    </SelectField>
  );
}
