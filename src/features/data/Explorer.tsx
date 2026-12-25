'use client';
import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Plus, Save, X } from 'lucide-react';
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import LinesChart from '@/components/charts/LinesChart';
import { AXIS_LABEL, AXIS_LINE, AXIS_TICK, GRID, SERIES, TOOLTIP } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { Cell, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { addDataset } from '@/data/datasetStore';
import SectionChart from '@/features/section/SectionChart';
import { cn } from '@/lib/cn';
import { toCsv } from '@/lib/datasets/csv';
import { checkRows, type Dataset } from '@/lib/datasets/dataset';
import { OPERATORS, filterRows, sortRows, type Filter, type Operator, type Sort } from '@/lib/datasets/query';
import { downloadText, fileName } from '@/lib/download';
import { exportTime, formatDayTime } from '@/lib/formatters';
import { thin } from '@/lib/simulation/record';
import { correlation, summarise } from '@/lib/stats';

const PAGE = 50;
const SELECT = 'type-td h-8 rounded-control border border-line-strong bg-canvas px-2 text-ink';
const num = (v: number) => String(Number(v.toPrecision(7)));
type View = 'charts' | 'relation' | 'table' | 'profile';

/** Filter once, then look at the same rows as charts, a relation, a table or a profile. */
export default function Explorer({ d, onSaved }: { d: Dataset; onSaved: (id: string, message: string) => void }) {
  const time = d.kind === 'time-series';
  const numeric = d.columns.map((c, i) => ({ c, i })).filter(({ i }) => !(time && i === 0));
  const [view, setView] = useState<View>('charts');
  const [filters, setFilters] = useState<Filter[]>([]);
  const [draft, setDraft] = useState({ column: numeric[0].i, operator: 'atLeast' as Operator, value: '' });
  const [sort, setSort] = useState<Sort | null>(null);
  const [page, setPage] = useState(0);
  const [shown, setShown] = useState(numeric.slice(0, 3).map(({ i }) => i));
  const [pair, setPair] = useState<[number, number]>([numeric[0].i, (numeric[1] ?? numeric[0]).i]);
  const [problem, setProblem] = useState('');
  const rows = useMemo(() => filterRows(d.rows, filters), [d.rows, filters]);
  const sorted = useMemo(() => sortRows(rows, sort), [rows, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE)), at = Math.min(page, pages - 1);
  const text = (v: number, i: number) => (time && i === 0 ? formatDayTime(v) : num(v));

  const add = (e: React.FormEvent) => { e.preventDefault(); const value = draft.value.trim() === '' ? NaN : Number(draft.value); if (!Number.isFinite(value)) return setProblem('Enter a number for the filter.'); setProblem(''); setFilters([...filters, { column: draft.column, operator: draft.operator, value }]); setDraft({ ...draft, value: '' }); setPage(0); };
  const save = () => {
    const bad = checkRows(d.kind, rows);
    if (bad) return setProblem(`These rows cannot be saved as a ${d.kind.replace('-', ' ')}. ${bad}`);
    const id = crypto.randomUUID(), said = filters.map((f) => `${d.columns[f.column]} ${OPERATORS[f.operator]} ${f.value}`).join(' and ');
    const failed = addDataset({ ...d, id, name: `${d.name}, filtered`.slice(0, 100), source: `${d.source}. Kept where ${said}`.slice(0, 300), rows, importedAt: new Date().toISOString() });
    if (failed?.startsWith('You can keep')) return setProblem(failed);
    onSaved(id, failed ?? `Saved ${rows.length} rows as a new dataset. The original is unchanged.`);
  };
  const r = view === 'relation' ? correlation(rows.map((x) => x[pair[0]]), rows.map((x) => x[pair[1]])) : null;

  return (
    <PaneGrid>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 bg-surface px-4 py-2.5">
        <ToggleGroup label="View" options={[{ value: 'charts', label: 'Charts' }, ...(numeric.length > 1 ? [{ value: 'relation' as const, label: 'Relation' }] : []), { value: 'table', label: 'Table' }, { value: 'profile', label: 'Profile' }]} selected={[view]} onToggle={setView} />
        <form onSubmit={add} noValidate className="flex flex-wrap items-center gap-1.5"><span className="type-metric text-ink-2">Keep rows where</span>
          <select aria-label="Column to filter" value={draft.column} onChange={(e) => setDraft({ ...draft, column: Number(e.target.value) })} className={SELECT}>{numeric.map(({ c, i }) => <option key={i} value={i}>{c}</option>)}</select>
          <select aria-label="Condition" value={draft.operator} onChange={(e) => setDraft({ ...draft, operator: e.target.value as Operator })} className={SELECT}>{Object.entries(OPERATORS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <input aria-label="Filter value" inputMode="decimal" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} className={cn(SELECT, 'w-24')} />
          <Button type="submit" className="h-8 px-2.5" disabled={filters.length >= 8}><Plus size={14} aria-hidden />Add filter</Button></form>
        {filters.map((f, i) => <span key={i} className="type-meta flex items-center gap-1 rounded-control border border-accent/50 bg-interactive pl-2.5 text-ink">{d.columns[f.column]} {OPERATORS[f.operator]} {num(f.value)}<button type="button" aria-label={`Remove filter on ${d.columns[f.column]}`} onClick={() => setFilters(filters.filter((_, k) => k !== i))} className="grid size-7 place-items-center text-ink-2 hover:text-crit"><X size={13} /></button></span>)}
        <span role="status" className="type-meta text-ink-2">{rows.length === d.rows.length ? `${rows.length} rows` : `${rows.length} of ${d.rows.length} rows`}</span>
        <span className="ml-auto flex gap-2">{filters.length > 0 && <Button className="h-8" disabled={rows.length === 0} onClick={save}><Save size={14} aria-hidden />Save as new dataset</Button>}<Button className="h-8" disabled={rows.length === 0} onClick={() => downloadText(fileName(d.name, 'csv'), toCsv(d.columns, sorted.map((x) => (time ? [exportTime(x[0]), ...x.slice(1)] : x))), 'text/csv')}><Download size={14} aria-hidden />Export rows</Button></span>
        {problem && <p role="alert" className="type-meta w-full text-crit">{problem}</p>}
      </div>
      {rows.length === 0 ? <p className="type-body bg-surface p-5 text-ink-2">No row passes every filter. Remove one to see data again.</p>
        : view === 'table' ? (
          <Pane title="Rows" note="Choose a heading to sort" pad={false} actions={pages > 1 && <span className="type-meta flex items-center gap-2 text-ink-2">Page {at + 1} of {pages}<Button className="h-8" disabled={at === 0} onClick={() => setPage(at - 1)}>Previous</Button><Button className="h-8" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next</Button></span>}>
            <Table inset caption={d.name} columns={d.columns.map((c, i) => ({ numeric: !(time && i === 0), label: <button key={c} type="button" onClick={() => setSort(sort?.column !== i ? { column: i, descending: false } : sort.descending ? null : { column: i, descending: true })} className={cn('inline-flex items-center gap-1 hover:text-ink', sort?.column === i && 'text-ink')}>{c}{sort?.column === i && (sort.descending ? <ArrowDown size={12} aria-label="descending" /> : <ArrowUp size={12} aria-label="ascending" />)}</button> }))}>
              {sorted.slice(at * PAGE, (at + 1) * PAGE).map((x, k) => <tr key={k}>{x.map((v, i) => <Cell key={i} numeric={!(time && i === 0)} className="whitespace-nowrap py-1.5">{text(v, i)}</Cell>)}</tr>)}
            </Table>
          </Pane>
        ) : view === 'relation' ? (
          <Pane title={`${d.columns[pair[1]]} against ${d.columns[pair[0]]}`} note={r === null ? 'Correlation not defined' : `Pearson r = ${r.toFixed(3)}, ${rows.length} rows`} actions={<>{([0, 1] as const).map((k) => <label key={k} className="type-metric flex items-center gap-1.5 text-ink-2">{k ? 'Up' : 'Across'}<select value={pair[k]} onChange={(e) => setPair(k ? [pair[0], Number(e.target.value)] : [Number(e.target.value), pair[1]])} className={SELECT}>{numeric.map(({ c, i }) => <option key={i} value={i}>{c}</option>)}</select></label>)}</>}>
            <ResponsiveContainer width="100%" height={420}><ScatterChart margin={{ top: 10, right: 24, bottom: 22, left: 6 }}><CartesianGrid stroke={GRID} />
              <XAxis dataKey="0" type="number" name={d.columns[pair[0]]} domain={['auto', 'auto']} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} tickFormatter={num} label={{ value: d.columns[pair[0]], position: 'insideBottom', offset: -14, ...AXIS_LABEL }} /><YAxis dataKey="1" type="number" name={d.columns[pair[1]]} domain={['auto', 'auto']} width={62} tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={num} />
              <Tooltip {...TOOLTIP} cursor={{ stroke: GRID }} isAnimationActive={false} /><Scatter data={thin(rows, 1200).map((x) => [x[pair[0]], x[pair[1]]])} fill={SERIES[0]} fillOpacity={0.6} isAnimationActive={false} />
            </ScatterChart></ResponsiveContainer>
            <p className="type-caption mt-2 text-ink-2">A relation in the numbers does not show that one causes the other.{rows.length > 1200 && ' About 1,200 points are drawn. The correlation uses every row.'}</p>
          </Pane>
        ) : view === 'profile' ? (
          <Pane title="Profile of each column" pad={false}>
            <Table inset caption="Profile of each column" columns={[{ label: 'Column' }, ...['Different values', 'Zeros', 'Lowest', '10th percentile', 'Median', 'Mean', '90th percentile', 'Highest', 'Std. deviation'].map((label) => ({ label, numeric: true }))]}>
              {numeric.map(({ c, i }) => { const v = rows.map((x) => x[i]), s = summarise(v)!; return <tr key={i}><th scope="row" className="type-td px-4 py-2 text-left font-medium text-ink">{c}</th>{[new Set(v).size, v.filter((x) => x === 0).length, s.min, s.p10, s.median, s.mean, s.p90, s.max, s.sd].map((x, k) => <Cell key={k} numeric className="py-2">{Number(x.toPrecision(5))}</Cell>)}</tr>; })}
            </Table>
            {time && <p className="type-caption border-t border-line px-4 py-2.5 text-ink-2">From {formatDayTime(rows[0][0])} to {formatDayTime(rows[rows.length - 1][0])}.</p>}
          </Pane>
        ) : <Charts d={d} rows={rows} numeric={numeric} shown={shown} setShown={setShown} />}
    </PaneGrid>
  );
}

function Charts({ d, rows, numeric, shown, setShown }: { d: Dataset; rows: number[][]; numeric: Array<{ c: string; i: number }>; shown: number[]; setShown: (l: number[]) => void }) {
  const chainages = useMemo(() => (d.kind === 'reach-survey' ? [...new Set(rows.map((r) => r[0]))].sort((a, b) => a - b) : []), [d.kind, rows]);
  const [k, setK] = useState(0);
  if (d.kind === 'cross-section' || d.kind === 'reach-survey') {
    const chainage = chainages[Math.min(k, chainages.length - 1)];
    const points = d.kind === 'cross-section' ? rows.map(([distance, elevation]) => ({ distance, elevation })) : rows.filter((r) => r[0] === chainage).map(([, distance, elevation]) => ({ distance, elevation }));
    return <Pane title={d.kind === 'reach-survey' ? `Section at ${chainage} m` : 'Section'} note={`${points.length} points`} actions={chainages.length > 1 && <span className="type-meta flex items-center gap-2 text-ink-2">{Math.min(k, chainages.length - 1) + 1} of {chainages.length}<Button className="h-8" disabled={k <= 0} onClick={() => setK(k - 1)}>Upstream</Button><Button className="h-8" disabled={k >= chainages.length - 1} onClick={() => setK(k + 1)}>Downstream</Button></span>}>
      {checkRows('cross-section', points.map((p) => [p.distance, p.elevation])) ? <p className="type-body text-ink-2">Too few points of this section pass the filters to draw it.</p> : <SectionChart name={d.name} points={points} waterLevel={Math.min(points[0].elevation, points[points.length - 1].elevation)} height={380} />}
    </Pane>;
  }
  if (d.kind === 'gradation') return <Pane title="Grain size curve"><LinesChart rows={rows.map((r) => ({ x: r[0], v: r[1] }))} series={[{ key: 'v', name: 'Finer by mass', color: SERIES[0] }]} unit="%" dots xScale="log" xDomain={[0.01, 100]} xTicks={[0.01, 0.1, 1, 10, 100]} xFormat={(x) => `${x} mm`} height={380} /></Pane>;
  const list = numeric.filter(({ i }) => shown.includes(i)), drawn = thin(rows, 700);
  return (
    <>
      {numeric.length > 1 && <div className="bg-surface px-4 py-2.5"><ToggleGroup label="Columns" options={numeric.map(({ c, i }) => ({ value: String(i), label: c }))} selected={shown.map(String)} onToggle={(v) => { const i = Number(v); setShown(shown.includes(i) ? shown.filter((x) => x !== i) : [...shown, i]); }} /></div>}
      {list.length === 0 && <p className="type-body bg-surface p-5 text-ink-2">Choose a column to draw.</p>}
      {list.map(({ c, i }) => <Pane key={i} title={c}><LinesChart rows={drawn.map((r) => ({ x: r[0], v: r[i] }))} series={[{ key: 'v', name: c, color: SERIES[0] }]} unit="" dots={rows.length <= 60} xFormat={formatDayTime} height={list.length > 2 ? 170 : 240} /></Pane>)}
    </>
  );
}
