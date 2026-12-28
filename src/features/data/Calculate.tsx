'use client';
import { useMemo, useState } from 'react';
import LinesChart, { LineKey } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { ProvenanceTag } from '@/components/ui/Provenance';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { addDataset, changeDataset } from '@/data/datasetStore';
import { newDataset, type Dataset, type Field } from '@/lib/datasets/dataset';
import { OPERATIONS, applyWhatIf, derive, describeWhatIf, symbolsFor, withColumn, type Operation, type WhatIf } from '@/lib/datasets/derive';
import { usualStep } from '@/lib/series/archive';
import { chartRows } from '@/lib/series/prepare';
import { DAY, isRecordTime } from '@/lib/simulation/record';
import { summarise } from '@/lib/stats';
import { axisLabel, axisTicks, formatMoment } from '@/lib/timeAxis';
import FieldPickers from './FieldPickers';

const show = (v: number) => (Number.isFinite(v) ? String(Number(v.toPrecision(6))) : '–');
const toNumber = (s: string) => (s.trim() === '' ? NaN : Number(s));

function Preview({ lines, unit, at }: { lines: Array<{ name: string; dashed?: boolean; points: Array<{ t: number; v: number }> }>; unit: string; at: number }) {
  const rows = useMemo(() => chartRows(Object.fromEntries(lines.map((l, i) => [String(i), l.points])), at, 500), [lines, at]);
  if (rows.length < 2) return null;
  const a = rows[0].x, b = rows[rows.length - 1].x, series = lines.map((l, i) => ({ key: String(i), name: l.name, color: SERIES[i], dashed: l.dashed }));
  return <div className="mt-3"><LineKey series={series} /><LinesChart rows={rows} series={series} unit={unit} decimals={3} breaks xFormat={formatMoment} tickFormat={(x) => axisLabel(x, a, b)} xTicks={axisTicks(a, b)} height={210} /></div>;
}
const points = (rows: number[][], value: (row: number[], i: number) => number) => rows.flatMap((r, i) => { const v = value(r, i); return Number.isFinite(v) ? [{ t: r[0], v }] : []; });

function useColumnLine(rows: number[][], values: number[] | null) { return useMemo(() => (values ? [{ name: 'New column', points: points(rows, (_, i) => values[i]) }] : []), [values, rows]); }
function useBothLines(rows: number[][], changed: number[][] | null, c: number) { return useMemo(() => (changed ? [{ name: 'Original', dashed: true, points: points(rows, (x) => x[c]) }, { name: 'What if', points: points(changed, (x) => x[c]) }] : []), [rows, changed, c]); }

/** New columns from old ones, and changed copies. The numbers that were imported are never altered. */
export default function Calculate({ d, onSaved }: { d: Dataset; onSaved: (id: string, message: string) => void }) {
  return <PaneGrid><Column key={`c${d.revision}`} d={d} onSaved={onSaved} /><Changed key={`w${d.revision}`} d={d} onSaved={onSaved} /></PaneGrid>;
}

function Column({ d, onSaved }: { d: Dataset; onSaved: (id: string, message: string) => void }) {
  const names = d.columns.slice(1), symbols = symbolsFor(names), step = useMemo(() => usualStep(d.rows.map((r) => r[0])), [d.rows]);
  const [operation, setOperation] = useState<Operation>('formula'), [formula, setFormula] = useState(''), [column, setColumn] = useState(0), [hours, setHours] = useState('24'), [name, setName] = useState(''), [field, setField] = useState<Field>({ metric: null, unit: '' }), [problem, setProblem] = useState('');
  const ready = operation !== 'formula' || formula.trim() !== '';
  const result = useMemo(() => (ready ? derive(d, { operation, formula, column, hours: toNumber(hours) }) : null), [ready, d, operation, formula, column, hours]);
  const values = result?.ok ? result.values : null, stats = values && summarise(values.filter(Number.isFinite)), lines = useColumnLine(d.rows, values);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result) return;
    const r = withColumn(d, name, field, result);
    if (!r.ok) return setProblem(r.error);
    const failed = await changeDataset(d.id, r.change, `Column “${name.trim()}” calculated: ${result.ok ? result.how : ''}`.slice(0, 500));
    if (failed) setProblem(failed); else onSaved(d.id, `Column ${name.trim()} added.`);
  };
  return (
    <Pane title="Calculate a column" note="Kept with a note of how it was made">
      <form onSubmit={save} noValidate>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <SelectField label="How" value={operation} onChange={(e) => setOperation(e.target.value as Operation)}>{Object.entries(OPERATIONS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</SelectField>
          {operation === 'formula' ? <TextField label="Formula" className="md:col-span-2" spellCheck={false} maxLength={500} placeholder={`${symbols[0]} * 2`} value={formula} onChange={(e) => { setFormula(e.target.value); setProblem(''); }} />
            : <SelectField label="Of column" value={column} onChange={(e) => setColumn(Number(e.target.value))}>{names.map((c, i) => <option key={i} value={i}>{c}</option>)}</SelectField>}
          {operation === 'mean' && <TextField label="Period, hours" inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} />}
        </div>
        {operation === 'formula' ? <p className="type-caption mt-2 text-ink-2">Columns: {symbols.map((s, i) => <span key={s}>{i > 0 && ', '}<button type="button" title={`Add ${names[i]}`} onClick={() => setFormula((f) => `${f}${f && !/[\s(]$/.test(f) ? ' ' : ''}${s}`)} className="text-accent underline underline-offset-2">{s}</button>{s !== names[i] && ` (${names[i]})`}</span>)}. You can use + − * / ^, sqrt, ln, min, max and if. Units are not checked.</p>
          : <p className="type-caption mt-2 text-ink-2">{OPERATIONS[operation].detail}. {operation === 'mean' && 'It starts once a whole period has passed. '}A missing reading leaves a gap.</p>}
        {result && !result.ok && <p role="alert" className="type-body mt-2 text-crit">{result.error}</p>}
        {result?.ok && stats && <>
          <Preview lines={lines} unit={field.unit} at={step} />
          <p className="type-body mt-2 text-ink-2">{stats.count} values from {show(stats.min)} to {show(stats.max)}, mean {show(stats.mean)}. {d.rows.length - stats.count > 0 && `${d.rows.length - stats.count} rows have a gap`}{result.undefinedRows > 0 && `, ${result.undefinedRows} of them because the formula gave no number`}{d.rows.length - stats.count > 0 && '.'}</p>
          <div className="mt-3 flex flex-wrap items-end gap-3"><TextField label="Name of the new column" className="w-64" maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setProblem(''); }} /><div><p className="type-metric mb-1 text-ink-2">Measure and unit</p><div className="flex h-9 items-center"><FieldPickers column="the new column" field={field} onChange={setField} /></div></div><Button type="submit" variant="primary">Add column</Button></div></>}
        {result?.ok && !stats && <p role="alert" className="type-body mt-2 text-crit">No row gives a value.</p>}
        {problem && <p role="alert" className="type-body mt-2 text-crit">{problem}</p>}
      </form>
    </Pane>
  );
}

/** Extracts of the synthetic record count days from zero, so their period is typed as a day number. */
const moment = (text: string, record: boolean, otherwise: number) => (text === '' ? otherwise : record ? toNumber(text) * DAY : new Date(text).getTime());
const day = (t: number) => { const x = new Date(t), p = (n: number) => String(n).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`; };

function Changed({ d, onSaved }: { d: Dataset; onSaved: (id: string, message: string) => void }) {
  const names = d.columns.slice(1), first = d.rows[0][0], last = d.rows[d.rows.length - 1][0], record = isRecordTime(first), when = record ? { inputMode: 'decimal' as const } : { type: 'datetime-local', min: day(first), max: day(last) }, step = useMemo(() => usualStep(d.rows.map((r) => r[0])), [d.rows]);
  const [factors, setFactors] = useState(() => names.map(() => '1')), [offsets, setOffsets] = useState(() => names.map(() => '0')), [shift, setShift] = useState('0'), [from, setFrom] = useState(''), [to, setTo] = useState(''), [name, setName] = useState(''), [problem, setProblem] = useState(''), [seen, setSeen] = useState(0);
  const w = useMemo((): WhatIf => ({ adjustments: factors.map((f, i) => ({ column: i, factor: toNumber(f), offset: toNumber(offsets[i]) })), shiftHours: toNumber(shift), from: moment(from, record, first), to: moment(to, record, last) }), [factors, offsets, shift, from, to, first, last, record]);
  const r = useMemo(() => applyWhatIf(d, w), [d, w]), idle = !r.ok && r.error.startsWith('Nothing'), said = r.ok ? describeWhatIf(d, w) : '';
  const lines = useBothLines(d.rows, r.ok ? r.rows : null, seen + 1);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!r.ok) return;
    const id = crypto.randomUUID(), title = name.trim() || `${d.name}, what if`.slice(0, 100), changes = `${said}${from || to ? `, from ${formatMoment(w.from)} to ${formatMoment(w.to)}` : ''}`.slice(0, 1000);
    const failed = await addDataset(newDataset({ id, name: title, kind: 'time-series', source: `What-if copy of “${d.name}”, version ${d.revision}. Not observations.`.slice(0, 300), columns: d.columns, rows: r.rows, fields: d.fields, nature: 'simulated', timeNote: d.timeNote, datum: d.datum, whatIf: { baseId: d.id, baseName: d.name, baseRevision: d.revision, changes }, history: [...d.history, { at: new Date().toISOString(), what: `Copied from “${d.name}”, version ${d.revision}, and changed: ${changes}`.slice(0, 500) }].slice(-100) }));
    if (failed?.startsWith('You can keep')) return setProblem(failed);
    onSaved(id, failed ?? `${title} saved as a what-if copy. The original is unchanged.`);
  };
  const input = 'type-td h-8 w-24 rounded-control border border-line-strong bg-canvas px-2 text-right text-ink';
  return (
    <Pane title="What if" note="A changed copy, always marked as simulated" pad={false}>
      <form onSubmit={save} noValidate>
        <Table inset caption="Changes to each column" columns={[{ label: 'Column' }, { label: 'Multiply by', numeric: true }, { label: 'Then add', numeric: true }, { label: 'Unit' }]}>
          {names.map((c, i) => <tr key={i}><RowHead className="py-1.5">{c}</RowHead><Cell numeric className="py-1.5"><input aria-label={`Multiply ${c} by`} inputMode="decimal" value={factors[i]} onChange={(e) => { setFactors(factors.map((f, k) => (k === i ? e.target.value : f))); setSeen(i); }} className={input} /></Cell><Cell numeric className="py-1.5"><input aria-label={`Add to ${c}`} inputMode="decimal" value={offsets[i]} onChange={(e) => { setOffsets(offsets.map((f, k) => (k === i ? e.target.value : f))); setSeen(i); }} className={input} /></Cell><Cell className="py-1.5">{d.fields[i].unit || 'Not stated'}</Cell></tr>)}
        </Table>
        <div className="space-y-3 border-t border-line p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <TextField label="Move times, hours" inputMode="decimal" value={shift} onChange={(e) => setShift(e.target.value)} />
            <TextField label={`Change from${record ? ' day' : ''}`} {...when} value={from} onChange={(e) => setFrom(e.target.value)} />
            <TextField label={`Until${record ? ' day' : ''}`} {...when} value={to} onChange={(e) => setTo(e.target.value)} />
            <TextField label="Name of the copy" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          {r.ok ? <><p className="type-body text-ink"><ProvenanceTag kind="simulated" /> {said}</p><Preview lines={lines} unit={d.fields[seen].unit} at={step} />{r.below > 0 && <p role="alert" className="type-body text-warn">{r.below} value{r.below === 1 ? '' : 's'} became negative although the original was not. Check that this is possible.</p>}</> : !idle && <p role="alert" className="type-body text-crit">{r.error}</p>}
          <Button type="submit" variant="primary" disabled={!r.ok}>Save as a what-if copy</Button>
          {problem && <p role="alert" className="type-body text-crit">{problem}</p>}
          <p className="type-caption max-w-[80ch] text-ink-2">This changes numbers, not river physics: raising the discharge does not raise the level with it. The copy can stand in for the original in every workspace, and a design case can take values from it.</p>
        </div>
      </form>
    </Pane>
  );
}
