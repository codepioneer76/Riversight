'use client';
import { useState } from 'react';
import { Download } from 'lucide-react';
import LinesChart, { LineKey } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import Pane from '@/components/ui/Pane';
import { useDatasets } from '@/data/datasetStore';
import { useReachView } from '@/data/reachStore';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { reachChange } from '@/lib/reach/change';
import ChangeZones from './ChangeZones';
import { surveyReach } from '@/lib/reach/reach';

const LINES = [{ key: 'risen', name: 'Ground risen', color: SERIES[0] }, { key: 'lowered', name: 'Ground lowered', color: SERIES[1], dashed: true }];
const n = (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 });

/** What changed between an earlier survey and the one in use, along the whole reach. */
export default function SurveyChange({ onSection }: { onSection: (chainage: number) => void }) {
  const { reach } = useReachView(), surveys = useDatasets('reach-survey').filter((d) => d.id !== reach.id);
  const [id, setId] = useState('');
  const before = surveys.find((d) => d.id === id), c = before ? reachChange(surveyReach(before), reach) : null;
  if (reach.synthetic) return null;
  const same = before && before.datum.trim() && before.datum.trim().toLowerCase() === reach.datum.trim().toLowerCase();
  return (
    <>
    <Pane title="Change along the reach" note={before ? `From ${before.name} to ${reach.name}` : 'Between an earlier survey and this one'} className="xl:col-span-2" actions={<><select aria-label="Earlier survey" value={id} onChange={(e) => setId(e.target.value)} className="type-td h-8 max-w-64 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="">{surveys.length ? 'Choose the earlier survey' : 'No other survey yet'}</option>{surveys.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>{c && c.points.length > 0 && <Button className="h-8" onClick={() => downloadText('Survey change.csv', toCsv(['chainage_m', 'risen_m2', 'lowered_m2', 'net_m2', 'compared_from_m', 'compared_to_m'], c.points.map((p) => [p.chainage, p.risen, p.lowered, p.risen - p.lowered, p.from, p.to])), 'text/csv')}><Download size={14} aria-hidden />CSV</Button>}</>}>
      {!c ? <p className="type-body text-ink-2">Sections at the same chainage are compared, so both surveys need the same section lines.</p>
        : c.points.length === 0 ? <p role="alert" className="type-body text-ink">The two surveys share no section that can be compared.</p> : <>
          {!same && <p className="type-meta mb-3 text-warn">{before!.datum.trim() && reach.datum.trim() ? `The height references are written differently: “${before!.datum}” and “${reach.datum}”.` : 'At least one survey does not state its height reference.'} If they differ, the whole difference shows up as change.</p>}
          <LineKey series={LINES} />
          <LinesChart rows={c.points.map((p) => ({ x: p.chainage, risen: p.risen, lowered: p.lowered }))} series={LINES} unit="m²" decimals={1} dots={c.points.length < 40} xLabel="Distance downstream, m" yLabel="Area of change, m²" xFormat={(x) => `${x} m`} onPick={onSection} height={240} />
          <p className="type-meta mt-2 text-ink">Over the shared length: {n(c.risen)} m³ risen, {n(c.lowered)} m³ lowered, {n(c.risen - c.lowered)} m³ net.</p>
          <p className="type-caption mt-1 text-ink-2">{c.points.length} sections compared{c.unmatched > 0 && `, ${c.unmatched} without a partner at the same chainage left out`}{c.apart > 0 && `, ${c.apart} that do not overlap left out`}. Volumes join section areas with the trapezoidal rule, so change between sections is not seen. Survey error is not included.</p></>}
    </Pane>
    {c && c.points.length > 0 && <ChangeZones change={c} before={before!.name} reach={reach} onSection={onSection} />}
    </>
  );
}
