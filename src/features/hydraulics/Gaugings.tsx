'use client';
import { useState } from 'react';
import { Download } from 'lucide-react';
import { CartesianGrid, ComposedChart, Line, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts';
import { LineKey } from '@/components/charts/LinesChart';
import { AXIS_LABEL, AXIS_LINE, AXIS_TICK, GRID, SERIES, TOOLTIP } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import { useDatasets } from '@/data/datasetStore';
import { toCsv } from '@/lib/datasets/csv';
import { NATURES } from '@/lib/datasets/dataset';
import { downloadText } from '@/lib/download';
import { exportTime } from '@/lib/formatters';
import { compareGaugings, gaugingColumns, summariseGaugings } from '@/lib/hydraulics/gaugings';
import { toNumber } from '@/lib/river-training';
import type { GroundPoint } from '@/lib/section/geometry';
import { thin } from '@/lib/simulation/record';

/** The calculated curve against discharges in the user's own data, at the same water level. */
export default function Gaugings({ name, points, rough, slope, curve }: { name: string; points: GroundPoint[]; rough: number; slope: number; curve: Array<{ x: number; q: number }> }) {
  const usable = useDatasets('time-series').filter((d) => gaugingColumns(d));
  const [id, setId] = useState(''), [zero, setZero] = useState('');
  const d = usable.find((x) => x.id === id), z = toNumber(zero);
  const r = d && !Number.isNaN(z) ? compareGaugings(d, points, rough, slope, z) : null, s = r && summariseGaugings(r.list);
  const left = r ? [[r.missing, 'with a missing value'], [r.below, 'below the bed'], [r.above, 'above the end of the survey']].filter(([n]) => n).map(([n, why]) => `${n} ${why}`) : [];
  return (
    <Pane title="Compare with your discharges" note="Same section, same water level" className="xl:col-span-2" actions={r && r.list.length > 0 && <Button className="h-8" onClick={() => downloadText('Rating comparison.csv', toCsv(['time', 'stage_m', 'your_discharge_m3_s', 'calculated_m3_s'], r.list.map((g) => [exportTime(g.t), g.stage, g.measured, g.calculated])), 'text/csv')}><Download size={14} aria-hidden />CSV</Button>}>
      {usable.length === 0 ? <p className="type-body text-ink-2">Import a time series with water level and discharge, and state both units, to set your own values against this curve.</p> : <>
        <div className="mb-3 grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2"><SelectField label="Dataset" value={id} onChange={(e) => setId(e.target.value)}><option value="" disabled>Choose</option>{usable.map((x) => <option key={x.id} value={x.id}>{x.name}, {NATURES[x.nature].toLowerCase()}</option>)}</SelectField><TextField label={`Elevation of the gauge zero in the height reference of ${name}, m`} inputMode="decimal" value={zero} onChange={(e) => setZero(e.target.value)} error={zero.trim() && Number.isNaN(z) ? 'Enter a number.' : undefined} /></div>
        {!r ? <p className="type-caption text-ink-2">The gauge zero ties the readings to the section. It is not assumed: enter 0 only if the water levels are already elevations in the same reference.</p> : r.list.length === 0 ? <p role="alert" className="type-body text-ink">No reading falls inside the surveyed section. Check the gauge zero. Left out: {left.join(', ')}.</p> : <>
          <LineKey series={[{ key: 'q', name: 'Calculated', color: SERIES[0] }, { key: 'o', name: 'Your discharges', color: SERIES[1], dashed: true }]} />
          <ResponsiveContainer width="100%" height={300}><ComposedChart margin={{ top: 10, right: 24, bottom: 20, left: 6 }}>
            <CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="x" type="number" domain={['dataMin', 'dataMax']} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} tickFormatter={(v: number) => v.toFixed(1)} label={{ value: 'Water level, m', position: 'insideBottom', offset: -12, ...AXIS_LABEL }} /><YAxis width={66} tick={AXIS_TICK} axisLine={false} tickLine={false} label={{ value: 'Discharge, m³/s', angle: -90, position: 'insideLeft', offset: 8, style: { textAnchor: 'middle' }, ...AXIS_LABEL }} />
            <Tooltip {...TOOLTIP} isAnimationActive={false} labelFormatter={(x) => `${Number(x).toFixed(2)} m`} formatter={(v) => `${Number(v).toFixed(1)} m³/s`} />
            <Line data={curve} dataKey="q" name="Calculated" stroke={SERIES[0]} strokeWidth={2} dot={false} isAnimationActive={false} /><Scatter data={thin(r.list, 500).map((g) => ({ x: g.stage, o: g.measured }))} dataKey="o" name="Yours" fill={SERIES[1]} fillOpacity={0.65} isAnimationActive={false} />
          </ComposedChart></ResponsiveContainer>
          <p className="type-meta mt-2 text-ink">{s!.count} readings compared. The calculation is {s!.bias >= 0 ? 'higher' : 'lower'} by {Math.abs(s!.bias).toFixed(1)} m³/s on average, with a mean absolute difference of {s!.mae.toFixed(1)} m³/s{Number.isFinite(s!.ratio) && `, or ${s!.ratio.toFixed(2)} times your value`}.</p>
          <p className="type-caption mt-1 text-ink-2">{left.length > 0 && `Left out: ${left.join(', ')}. `}Roughness and slope are the ones you typed. A close fit does not prove them, because different pairs give the same curve.</p></>}
      </>}
    </Pane>
  );
}
