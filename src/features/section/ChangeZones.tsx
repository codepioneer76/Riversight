'use client';
import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Download, MapPinned } from 'lucide-react';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { addFeatures } from '@/data/layerStore';
import { zoneRuleStore } from '@/data/zoneRuleStore';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import type { ReachChange } from '@/lib/reach/change';
import { zoneShapes } from '@/lib/reach/onMap';
import type { Reach } from '@/lib/reach/reach';
import { MEASURES, describeRule, findZones, readRule, type Measure, type RuleText } from '@/lib/reach/zones';

const n = (v: number, d = 0) => v.toLocaleString('en-IN', { maximumFractionDigits: d });
/** Zones where the bed rose or fell by more than a limit that the user writes, with its source. */
export default function ChangeZones({ change, before, reach, onSection }: { change: ReachChange; before: string; reach: Reach; onSection: (chainage: number) => void }) {
  const t = useSyncExternalStore(zoneRuleStore.subscribe, zoneRuleStore.getSnapshot, zoneRuleStore.getServerSnapshot), r = readRule(t), zones = r.ok ? findZones(change, r.rule) : [];
  const [put, setPut] = useState<{ id: string } | { error: string } | null>(null);
  const set = (c: Partial<RuleText>) => { zoneRuleStore.set({ ...t, ...c }); setPut(null); };
  const m = MEASURES[t.measure];
  const toMap = async () => {
    if (!r.ok) return;
    const made = await addFeatures(zoneShapes(reach, zones), `${t.change === 'risen' ? 'Deposition' : 'Erosion'} zones, ${reach.name}`, undefined, { source: `Calculated from ${before} and ${reach.name}`, notes: `${describeRule(r.rule)}. Limit from: ${r.rule.basis}. Preliminary, not reviewed.` });
    setPut(made.ok ? { id: made.layer.id } : { error: made.error });
  };
  return (
    <Pane title="Zones of change by your own limit" note="RIVERSIGHT suggests no limit" className="xl:col-span-2" actions={zones.length > 0 && <><Button className="h-8" onClick={() => downloadText('Zones of change.csv', toCsv(['zone', 'from_m', 'to_m', 'sections', 'volume_m3', `greatest_${t.measure}_${m.unit === 'm' ? 'm' : 'm2'}`, 'greatest_at_m', 'rule', 'limit_from'], zones.map((z, i) => [i + 1, z.from, z.to, z.sections, z.volume, z.worst, z.worstAt, r.ok ? describeRule(r.rule) : '', t.basis])), 'text/csv')}><Download size={14} aria-hidden />CSV</Button>{reach.placed && <Button className="h-8" onClick={() => void toMap()}><MapPinned size={14} aria-hidden />Put on the map</Button>}</>}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SelectField label="Find where the bed has" value={t.change} onChange={(e) => set({ change: e.target.value as RuleText['change'] })}><option value="risen">Risen (deposition)</option><option value="lowered">Fallen (erosion)</option></SelectField>
        <SelectField label="Measured by" value={t.measure} onChange={(e) => set({ measure: e.target.value as Measure })}>{Object.entries(MEASURES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</SelectField>
        <TextField label={`By at least, ${m.unit}`} inputMode="decimal" value={t.limit} onChange={(e) => set({ limit: e.target.value })} />
        <TextField label="Over a length of at least, m" inputMode="decimal" value={t.least} onChange={(e) => set({ least: e.target.value })} />
        <TextField label="Where this limit comes from" maxLength={300} value={t.basis} onChange={(e) => set({ basis: e.target.value })} />
      </div>
      <div className="mt-3">
        {!r.ok ? <p className="type-body text-ink-2">Enter {r.missing} to find zones.</p> : zones.length === 0 ? <p role="status" className="type-body text-ink">No stretch meets this rule.</p> : <>
          <Table caption="Zones of change" columns={[{ label: 'Zone' }, { label: 'From', numeric: true }, { label: 'To', numeric: true }, { label: 'Sections', numeric: true }, { label: t.change === 'risen' ? 'Gained, m³' : 'Lost, m³', numeric: true }, { label: `Greatest, ${m.unit}`, numeric: true }, { label: 'At', numeric: true }]}>{zones.map((z, i) => <tr key={i}><RowHead className="py-1.5">{i + 1}</RowHead><Cell numeric className="py-1.5">{z.from} m</Cell><Cell numeric className="py-1.5">{z.to} m</Cell><Cell numeric className="py-1.5">{z.sections}</Cell><Cell numeric className="py-1.5">{n(z.volume)}</Cell><Cell numeric className="py-1.5">{n(z.worst, 2)}</Cell><Cell numeric className="py-1.5"><button type="button" onClick={() => onSection(z.worstAt)} className="text-accent underline underline-offset-2">{z.worstAt} m</button></Cell></tr>)}</Table>
          <p className="type-caption mt-2 text-ink-2">Preliminary. A zone runs from the first to the last neighbouring section that meets the rule; a zone of one section has no length, so no volume. Survey error is not included, so a limit near the error of the surveys finds noise.{!reach.placed && ' The survey has no positions, so the zones cannot be put on the map.'}</p></>}
        {put && ('error' in put ? <p role="alert" className="type-body mt-2 text-crit">{put.error}</p> : <p role="status" className="type-body mt-2 text-ink">Added as a map layer. <Link href={`/gis?layer=${put.id}`} className="text-accent underline underline-offset-2">Open it in the GIS studio</Link></p>)}
      </div>
    </Pane>
  );
}
