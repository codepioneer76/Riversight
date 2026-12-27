'use client';
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { ProvenanceNote } from '@/components/ui/Provenance';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { useReachView } from '@/data/reachStore';
import { MAX_SPURS, SPUR_LIMITS, setSpurs, spurCount, useSpurs } from '@/data/spurStore';
import DepthKey from '@/features/reach/DepthKey';
import PlanMap from '@/features/reach/PlanMap';
import { ReachSelect, WaterLevel } from '@/features/reach/ReachControls';
import SectionChart from '@/features/section/SectionChart';
import { spurGeometry, type Spur } from '@/lib/reach/spur';
import { levelAt, nearestStation } from '@/lib/reach/reach';

type Field = keyof typeof SPUR_LIMITS;
const FIELDS: Array<[Exclude<Field, 'chainage'>, string]> = [['length', 'Length (m)'], ['angle', 'Angle to downstream bank (°)'], ['crest', 'Crest elevation (m)'], ['crestWidth', 'Crest width (m)']];
const BLANK = { length: '', angle: '', crest: '', crestWidth: '' };

/** Draws walls the user describes on the reach in use. It measures shape only. */
export default function SpurSketch() {
  const { reach, stage, fall, station, setView } = useReachView(), levelBy = (chainage: number) => levelAt(reach.stations, reach.stations[nearestStation(reach.stations, chainage)], stage, fall);
  const spurs = useSpurs(reach.id);
  const [draft, setDraft] = useState(BLANK);
  const [bank, setBank] = useState<Spur['bank']>('left');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [active, setActive] = useState<string | null>(null);
  const selected = spurs.find((s) => s.id === active) ?? spurs[spurs.length - 1];
  const g = selected && spurGeometry(selected, levelBy(selected.chainage), reach.stations);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const bad: typeof errors = {};
    const v = Object.fromEntries(FIELDS.map(([f]) => { const [lo, hi] = f === 'crest' ? [Math.floor(reach.bed[0]), Math.ceil(reach.stage[1]) + 1] : SPUR_LIMITS[f], n = draft[f].trim() === '' ? NaN : Number(draft[f]); if (!(n >= lo && n <= hi)) bad[f] = `Enter a number from ${lo} to ${hi}.`; return [f, n]; })) as Record<keyof typeof BLANK, number>;
    const spur: Spur = { id: crypto.randomUUID(), reachId: reach.id, name: `Wall ${spurs.length + 1}`, bank, chainage: reach.stations[station].chainage, ...v };
    if (Object.keys(bad).length === 0 && !spurGeometry(spur, levelBy(spur.chainage), reach.stations)) bad.length = 'The wall does not fit: its crest must meet the bank and it must end inside the section.';
    if (Object.keys(bad).length === 0 && spurCount() >= MAX_SPURS) bad.length = `You can sketch up to ${MAX_SPURS} walls.`;
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSpurs((l) => [...l, spur]);
    setActive(spur.id);
  };
  return (
    <div className="space-y-5">
      <ProvenanceNote kind="unverified">This draws shapes you choose on {reach.synthetic ? 'synthetic terrain' : 'your survey'} and measures how much of the section they cover. It does not calculate scour, flow, stability or spacing, and it suggests no dimensions. Those need the methodology.</ProvenanceNote>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-3">
          <PlanMap reach={reach} stage={stage} fall={fall} station={station} onStation={(i) => setView({ station: i })} spurs={spurs} />
          <DepthKey />
          <ReachSelect />
          <div className="max-w-md space-y-3"><WaterLevel /></div>
        </div>
        <form onSubmit={add} noValidate className="space-y-3">
          <p className="type-body text-ink">New wall at <strong className="font-semibold">{reach.stations[station].chainage} m</strong>. Move the orange line on the plan to change this.</p>
          <SelectField label="Bank, looking downstream" value={bank} onChange={(e) => setBank(e.target.value as Spur['bank'])}><option value="left">Left</option><option value="right">Right</option></SelectField>
          <div className="grid grid-cols-2 items-start gap-3">{FIELDS.map(([f, label]) => <TextField key={f} label={label} inputMode="decimal" value={draft[f]} onChange={(e) => setDraft({ ...draft, [f]: e.target.value })} error={errors[f]} />)}</div>
          <Button type="submit" variant="primary"><Plus size={15} aria-hidden />Add wall</Button>
        </form>
      </div>
      {selected && g && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div><h3 className="type-panel text-ink">{selected.name} seen along the channel</h3><SectionChart name={selected.name} points={g.station.section} waterLevel={stage} wall={{ from: Math.min(g.root, g.tip), to: Math.max(g.root, g.tip), crest: selected.crest }} height={260} /></div>
          <Table caption="Sketched walls" columns={[{ label: 'Wall' }, { label: 'At (m)', numeric: true }, { label: 'Reach across (m)', numeric: true }, { label: 'Section covered', numeric: true }, { label: 'Water over crest (m)', numeric: true }, { label: 'Remove', hidden: true }]}>
            {spurs.map((s) => { const x = spurGeometry(s, levelBy(s.chainage), reach.stations); return (
              <tr key={s.id} className={s.id === selected.id ? 'bg-interactive/50' : undefined}>
                <RowHead><button type="button" className="text-accent underline-offset-2 hover:underline" onClick={() => { setActive(s.id); setView({ station: nearestStation(reach.stations, s.chainage) }); }}>{s.name}</button><span className="type-caption block font-normal text-ink-2">{s.bank} bank, {s.length} m at {s.angle}°</span></RowHead>
                <Cell numeric>{s.chainage}</Cell><Cell numeric>{x?.projection.toFixed(1) ?? 'n/a'}</Cell><Cell numeric>{x && x.areaOpen + x.areaCovered > 0 ? `${((100 * x.areaCovered) / (x.areaOpen + x.areaCovered)).toFixed(1)}%` : 'Dry'}</Cell><Cell numeric>{x ? (x.overCrest > 0 ? x.overCrest.toFixed(2) : 'None') : 'n/a'}</Cell>
                <Cell className="py-0 text-right"><button type="button" aria-label={`Remove ${s.name}`} onClick={() => setSpurs((l) => l.filter((y) => y.id !== s.id))} className="grid size-9 place-items-center rounded-control text-ink-2 hover:bg-crit/10 hover:text-crit"><Trash2 size={15} /></button></Cell>
              </tr>); })}
          </Table>
          <p className="type-caption text-ink-2 xl:col-span-2">Area covered uses the ground at the section where the wall meets the bank, so it is approximate for walls that are not square to the bank. <Link href="/reach" className="text-accent underline underline-offset-2">See the walls in 3D</Link></p>
        </div>
      )}
    </div>
  );
}
