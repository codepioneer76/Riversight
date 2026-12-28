'use client';
import { useMemo, useState } from 'react';
import { Download, X } from 'lucide-react';
import LinesChart, { LineKey } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { useDatasets } from '@/data/datasetStore';
import { toCsv } from '@/lib/datasets/csv';
import type { Dataset } from '@/lib/datasets/dataset';
import { downloadText } from '@/lib/download';
import { exportTime, formatDuration } from '@/lib/formatters';
import { agreement, columnSeries } from '@/lib/series/compare';
import { chartRows } from '@/lib/series/prepare';
import { isRecordTime } from '@/lib/simulation/record';
import { summarise } from '@/lib/stats';
import { axisLabel, axisTicks, formatMoment, formatSpan } from '@/lib/timeAxis';

const MOST = 4;
const n = (v: number) => (Number.isFinite(v) ? String(Number(v.toPrecision(5))) : '–');

const find = (chosen: string[], all: Dataset[]) => chosen.flatMap((id) => { const cut = id.lastIndexOf(':'), d = all.find((x) => x.id === id.slice(0, cut)); return d ? [columnSeries(d, Number(id.slice(cut + 1)))] : []; });

function useSeries(chosen: string[], all: Dataset[]) { return useMemo(() => find(chosen, all), [chosen, all]); }

/** Columns of several datasets on one time axis, and how closely they agree at the same times. */
export default function CompareDatasets() {
  const all = useDatasets('time-series');
  const [chosen, setChosen] = useState<string[]>([]);
  const options = all.flatMap((d) => d.columns.slice(1).map((c, i) => ({ id: `${d.id}:${i + 1}`, label: `${d.name}, ${c}` })));
  const series = useSeries(chosen, all);
  const groups = useMemo(() => [...Map.groupBy(series, (s) => s.unit)], [series]);
  const first = series[0];
  const calendar = series.some((s) => s.points.length && !isRecordTime(s.points[0].t)), days = series.some((s) => s.points.length && isRecordTime(s.points[0].t));
  const colour = (id: string) => SERIES[series.findIndex((s) => s.id === id) % SERIES.length];
  const exportPairs = (k: number) => { const s = series[k], a = agreement(first, s); if (a) downloadText('Comparison.csv', toCsv(['time', first.name, s.name, 'difference', 'unit'], a.pairs.map((p) => [exportTime(p.t), p.a, p.b, p.b - p.a, s.unit])), 'text/csv'); };

  if (all.length === 0) return <Pane title="Compare datasets"><p className="type-body text-ink-2">Import two or more time series to compare them here.</p></Pane>;
  return (
    <PaneGrid>
      <Pane title="Compare datasets" note={`Up to ${MOST} columns, on one time axis`}>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Add a column" value="" disabled={series.length >= MOST} onChange={(e) => setChosen([...chosen, e.target.value])} className="type-td h-9 max-w-80 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="" disabled>{series.length >= MOST ? 'Four is the most' : 'Add a column'}</option>{options.filter((o) => !chosen.includes(o.id)).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
          {series.map((s) => <span key={s.id} className="type-meta flex items-center gap-2 rounded-control border border-line-strong pl-2.5 text-ink"><span aria-hidden className="w-3.5 border-t-2" style={{ borderColor: colour(s.id) }} />{s.name}<button type="button" aria-label={`Remove ${s.name}`} onClick={() => setChosen(chosen.filter((x) => x !== s.id))} className="grid size-7 place-items-center text-ink-2 hover:text-crit"><X size={13} /></button></span>)}
        </div>
        {series.length === 0 && <p className="type-body mt-3 text-ink-2">Choose a first column. The others are compared with it.</p>}
        {calendar && days && <p role="alert" className="type-meta mt-3 text-warn">One of these has day numbers of the synthetic record and another has real dates, so they never overlap.</p>}
      </Pane>
      {groups.map(([unit, list]) => { const step = Math.max(...list.map((s) => s.step)), rows = chartRows(Object.fromEntries(list.map((s) => [s.id, s.points])), step, 500); const a = rows[0]?.x ?? 0, b = rows[rows.length - 1]?.x ?? 1; return (
        <Pane key={unit} title={unit || 'Unit not stated'} note={rows.length ? formatSpan(a, b) : undefined}>
          <LineKey series={list.map((s) => ({ key: s.id, name: s.name, color: colour(s.id) }))} />
          <LinesChart rows={rows} series={list.map((s) => ({ key: s.id, name: s.name, color: colour(s.id) }))} unit={unit} decimals={3} breaks xFormat={formatMoment} tickFormat={(x) => axisLabel(x, a, b)} xTicks={axisTicks(a, b)} syncId="compare" height={250} />
        </Pane>); })}
      {series.length > 0 && <Pane title="Statistics" note="Of every value, not only those drawn" pad={false}>
        <Table inset caption="Statistics of each column" columns={[{ label: 'Column' }, { label: 'Unit' }, ...['Values', 'Lowest', 'Median', 'Mean', 'Highest', 'Std. deviation'].map((label) => ({ label, numeric: true })), { label: 'Usual step' }]}>
          {series.map((s) => { const x = summarise(s.points.map((p) => p.v)); return <tr key={s.id}><RowHead className="py-2">{s.name}</RowHead><Cell className="py-2">{s.unit || 'Not stated'}</Cell>{(x ? [x.count, x.min, x.median, x.mean, x.max, x.sd] : [0, NaN, NaN, NaN, NaN, NaN]).map((v, i) => <Cell key={i} numeric className="py-2">{n(v)}</Cell>)}<Cell className="py-2">{formatDuration(s.step)}</Cell></tr>; })}
        </Table></Pane>}
      {series.length > 1 && <Pane title={`Agreement with ${first.name}`} pad={false}>
        <Table inset caption="Agreement" columns={[{ label: 'Column' }, ...['Times compared', 'Mean difference', 'Mean absolute difference', 'RMS difference', 'Correlation'].map((label) => ({ label, numeric: true })), { label: 'Export', hidden: true }]}>
          {series.slice(1).map((s, i) => { const a = agreement(first, s), like = s.unit === first.unit; return <tr key={s.id}><RowHead className="py-2">{s.name}</RowHead>{a ? <><Cell numeric className="py-2">{a.pairs.length}</Cell>{[a.bias, a.mae, a.rmse].map((v, k) => <Cell key={k} numeric className="py-2">{like ? `${n(v)} ${s.unit}` : 'Different units'}</Cell>)}<Cell numeric className="py-2">{a.r === null ? 'Not defined' : a.r.toFixed(3)}</Cell><Cell className="py-1 text-right">{like && <Button className="h-8" onClick={() => exportPairs(i + 1)}><Download size={14} aria-hidden />CSV</Button>}</Cell></> : <Cell colSpan={6} className="py-2">Fewer than three readings at the same times.</Cell>}</tr>; })}
        </Table>
        <p className="type-caption border-t border-line px-4 py-2.5 text-ink-2">Readings are paired only when they lie within half a step of each other. None is interpolated. A difference is the column minus the first one. Agreement does not show which of them is right.</p>
      </Pane>}
    </PaneGrid>
  );
}
