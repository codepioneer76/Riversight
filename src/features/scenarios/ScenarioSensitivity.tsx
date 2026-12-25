'use client';
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import Button from '@/components/ui/Button';
import Pane from '@/components/ui/Pane';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import type { RiverScenario } from '@/data/scenarioStore';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { SHAPE_FIELDS } from '@/lib/simulation/record';
import { indicators } from './indicators';
import { oneAtATime } from './sensitivity';

const SHARES = [0.1, 0.25, 0.5] as const;
/** Moves one setting at a time, down and up by the same share of its range, and shows how far one figure moves. */
export default function ScenarioSensitivity({ stationId, stationName, scenario }: { stationId: string; stationName: string; scenario: RiverScenario }) {
  const [figure, setFigure] = useState('h'), [share, setShare] = useState<number>(0.25);
  const base = useMemo(() => indicators(stationId, scenario.shape), [stationId, scenario.shape]), one = base.find((x) => x.id === figure) ?? base[0];
  const rows = useMemo(() => oneAtATime(scenario.shape, share, (shape) => indicators(stationId, shape).find((x) => x.id === one.id)!.value), [scenario.shape, share, stationId, one.id]);
  const most = Math.max(...rows.flatMap((r) => [Math.abs(r.low.result - one.value), Math.abs(r.high.result - one.value)]), 1e-12);
  const show = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: one.decimals, maximumFractionDigits: one.decimals });
  const bar = (d: number) => <span aria-hidden className="relative block h-3 w-28"><span className="absolute inset-y-0 left-1/2 w-px bg-line-strong" /><span className="absolute inset-y-0 bg-series-1" style={d < 0 ? { right: '50%', width: `${(-d / most) * 50}%` } : { left: '50%', width: `${(d / most) * 50}%` }} /></span>;
  const PICK = 'type-td h-8 rounded-control border border-line-strong bg-canvas px-2 text-ink';
  return (
    <Pane title="Which setting matters most?" note={`${scenario.name}, ${stationName}`} pad={false} actions={<><select aria-label="Figure" value={one.id} onChange={(e) => setFigure(e.target.value)} className={PICK}>{base.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select><select aria-label="Size of the change" value={share} onChange={(e) => setShare(Number(e.target.value))} className={PICK}>{SHARES.map((s) => <option key={s} value={s}>{s * 100}% of the range</option>)}</select><Button className="h-8" onClick={() => downloadText('Scenario sensitivity.csv', toCsv(['setting', 'low_value', 'result_at_low', 'high_value', 'result_at_high', 'result_now', 'figure', 'unit'], rows.map((r) => [SHAPE_FIELDS[r.field].label, r.low.value, r.low.result, r.high.value, r.high.result, one.value, one.label, one.unit])), 'text/csv')}><Download size={14} aria-hidden />CSV</Button></>}>
      <Table inset caption="Effect of each setting" columns={[{ label: 'Setting' }, { label: 'When lowered' }, { label: 'When raised' }]}>
        {rows.map((r) => <tr key={r.field}><RowHead className="py-2">{SHAPE_FIELDS[r.field].label}</RowHead>{[r.low, r.high].map((e, i) => <Cell key={i} className="py-2"><span className="flex flex-wrap items-center gap-x-3 gap-y-0.5"><span className="w-16 text-ink-2">{String(Number(e.value.toFixed(2))).replace('-', '−')} {SHAPE_FIELDS[r.field].unit}</span><span className="w-20 font-medium text-ink">{show(e.result)}</span>{bar(e.result - one.value)}</span></Cell>)}</tr>)}
      </Table>
      <p className="type-caption border-t border-line px-4 py-2.5 text-ink-2">Now {show(one.value)} {one.unit}. One setting moves at a time and the others stay, so effects that need two together are not seen. This measures the drawing rule of the synthetic record, not the river.</p>
    </Pane>
  );
}
