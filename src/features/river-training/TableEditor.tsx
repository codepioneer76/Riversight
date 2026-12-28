'use client';
import { useMemo, useState } from 'react';
import { ImageUp, Plus, Trash2 } from 'lucide-react';
import LinesChart, { LineKey } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import { cn } from '@/lib/cn';
import { DRAFT_LIMITS, emptyAxis, readPoints, type DraftAxis, type DraftProblem, type DraftTable } from '@/lib/river-training';
import ChartReader from './ChartReader';
import { UnitSelect, Problems } from './MethodEditor';

const small = cn(CONTROL, 'h-8 px-2');

/** Tables and charts copied from the reference. Each one can then be used in an equation like a function. */
export default function TableEditor({ tables, problems, onChange }: { tables: DraftTable[]; problems: (where: string) => DraftProblem[]; onChange: (t: DraftTable[]) => void }) {
  const add = (kind: DraftTable['kind']) => onChange([...tables, { key: crypto.randomUUID(), id: '', name: '', locator: '', kind, x: emptyAxis(), y: emptyAxis(), z: emptyAxis(), twoWay: false, points: '', uncertainty: '' }]);
  const full = tables.length >= DRAFT_LIMITS.tables;
  return (
    <Pane title="Tables and charts" note={String(tables.length)} pad={false} actions={<><Button className="h-8" disabled={full} onClick={() => add('table')}><Plus size={14} aria-hidden />Add table</Button><Button className="h-8" disabled={full} onClick={() => add('chart')}><Plus size={14} aria-hidden />Add chart</Button></>}>
      {tables.length === 0 && <p className="type-body p-4 text-ink-2">Add a printed table or chart that the method reads a value from. Equations can then use it like a function, for example K(x).</p>}
      <ul className="divide-y divide-line">{tables.map((t) => <TableRow key={t.key} t={t} problems={problems(`Table ${t.id || '?'}`)} onChange={(c) => onChange(tables.map((x) => (x.key === t.key ? { ...x, ...c } : x)))} onRemove={() => onChange(tables.filter((x) => x.key !== t.key))} />)}</ul>
      <p className="type-caption border-t border-line px-4 py-2.5 text-ink-2">Between two printed points the value is read on a straight line, or in logarithms on an axis marked so. Outside the printed points the calculation stops: nothing is extrapolated.</p>
    </Pane>
  );
}

function TableRow({ t, problems, onChange, onRemove }: { t: DraftTable; problems: DraftProblem[]; onChange: (c: Partial<DraftTable>) => void; onRemove: () => void }) {
  const [reading, setReading] = useState(false);
  const { points } = useMemo(() => readPoints(t.points, t.twoWay), [t.points, t.twoWay]);
  const curves = useMemo(() => [...Map.groupBy(points, (p) => p.z)].slice(0, 3), [points]);
  const rows = useMemo(() => [...new Set(points.map((p) => p.x))].sort((a, b) => a - b).map((x) => ({ x, ...Object.fromEntries(curves.map(([z, l]) => [`c${z}`, l.find((p) => p.x === x)?.y ?? null])) }) as { x: number } & Record<string, number | null>), [points, curves]);
  const drawable = rows.length > 1 && !(t.x.log && rows[0].x <= 0);
  const axis = (key: 'x' | 'y' | 'z', label: string) => { const a: DraftAxis = t[key]; return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_6.5rem_auto] items-center gap-2"><span className="type-caption text-ink-2">{label}</span>
      <input aria-label={`${label}: name`} placeholder="Name" maxLength={300} value={a.name} onChange={(e) => onChange({ [key]: { ...a, name: e.target.value } })} className={small} />
      <UnitSelect label={`${label}: unit`} value={a.unit} onChange={(unit) => onChange({ [key]: { ...a, unit } })} />
      <label className="type-caption flex items-center gap-1.5 text-ink-2"><input type="checkbox" checked={a.log} onChange={(e) => onChange({ [key]: { ...a, log: e.target.checked } })} className="size-4 accent-(--rs-accent)" />log</label></div>); };
  return (
    <li id={`symbol-${t.id}`} className="space-y-3 px-4 py-3.5">
      <div className="grid grid-cols-2 items-end gap-2 md:grid-cols-[6rem_minmax(0,2fr)_minmax(0,1fr)_7rem_2rem]">
        {([['id', 'Name in equations', 32], ['name', t.kind === 'chart' ? 'What the chart gives' : 'What the table gives', 300], ['locator', 'Number and page', 300]] as const).map(([k, text, max]) => <label key={k} className="type-caption block min-w-0 text-ink-2">{text}<input maxLength={max} value={t[k]} placeholder={k === 'locator' ? 'Fig. 4, p. 31' : undefined} onChange={(e) => onChange({ [k]: k === 'id' ? e.target.value.trim() : e.target.value })} className={cn(small, 'mt-0.5', k === 'id' && 'font-semibold')} /></label>)}
        <label className="type-caption block text-ink-2">Kind<select value={t.kind} onChange={(e) => onChange({ kind: e.target.value as DraftTable['kind'] })} className={cn(small, 'mt-0.5')}><option value="table">Table</option><option value="chart">Chart</option></select></label>
        <button type="button" aria-label={`Remove table ${t.id}`} title="Remove" onClick={onRemove} className="grid size-8 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-crit"><Trash2 size={15} /></button>
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-2">
          {t.twoWay && axis('z', 'Curve')}{axis('x', 'Across')}{axis('y', 'Gives')}
          <label className="type-caption flex items-center gap-2 text-ink-2"><input type="checkbox" checked={t.twoWay} onChange={(e) => onChange({ twoWay: e.target.checked })} className="size-4 accent-(--rs-accent)" />Has a second entry, such as one curve for each value of something</label>
          {t.kind === 'chart' && <label className="type-caption block text-ink-2">How far a reading may be off<input maxLength={300} placeholder="For example ±0.02, half of the smallest division" value={t.uncertainty} onChange={(e) => onChange({ uncertainty: e.target.value })} className={cn(small, 'mt-0.5')} /></label>}
          {t.kind === 'chart' && <label className="type-caption block text-ink-2">The same as a number{t.y.unit === '1' ? '' : `, ${t.y.unit}`}. Optional: with it, the Calculate stage shows what it does to the results<input inputMode="decimal" maxLength={40} placeholder="0.02" value={t.error ?? ''} onChange={(e) => onChange({ error: e.target.value })} className={cn(small, 'mt-0.5 max-w-40')} /></label>}
          <label className="type-caption block text-ink-2">Points, one on each line: {t.twoWay ? 'curve, across, value' : 'across, value'}<textarea rows={7} spellCheck={false} maxLength={DRAFT_LIMITS.points} value={t.points} onChange={(e) => onChange({ points: e.target.value })} className={cn(CONTROL, 'mt-0.5 px-2 py-1.5')} /></label>
          <Button className="h-8" aria-expanded={reading} onClick={() => setReading(!reading)}><ImageUp size={14} aria-hidden />{reading ? 'Close the picture' : 'Read points from a picture'}</Button>
        </div>
        <div className="min-w-0">{drawable ? <><LineKey series={curves.map(([z], i) => ({ key: `c${z}`, name: `${t.z.name || 'Curve'} ${z ?? ''}`, color: SERIES[i] }))} /><LinesChart rows={rows} series={curves.map(([z], i) => ({ key: `c${z}`, name: z === null ? t.y.name || 'Value' : `${t.z.name || 'Curve'} ${z}`, color: SERIES[i] }))} unit={t.y.unit === '1' ? '' : t.y.unit} decimals={4} dots={points.length <= 60} xScale={t.x.log ? 'log' : 'linear'} xDomain={[rows[0].x, rows[rows.length - 1].x]} xLabel={`${t.x.name || 'Across'}${t.x.unit === '1' ? '' : `, ${t.x.unit}`}`} yLabel={t.y.name || 'Value'} height={260} />{Map.groupBy(points, (p) => p.z).size > 3 && <p className="type-caption text-ink-2">The first three curves are drawn. All are used.</p>}</> : <p className="type-body text-ink-2">The points are drawn here, so that you can compare them with the printed page.</p>}</div>
      </div>
      {reading && <ChartReader table={t} onAdd={(l, uncertainty) => onChange({ kind: 'chart', ...(!t.uncertainty.trim() && { uncertainty }), points: `${t.points.trimEnd()}${t.points.trim() ? '\n' : ''}${l.map((p) => (t.twoWay ? `${p.z}, ${p.x}, ${p.y}` : `${p.x}, ${p.y}`)).join('\n')}\n` })} />}
      <Problems list={problems} />
    </li>
  );
}
