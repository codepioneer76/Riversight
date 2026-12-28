'use client';
import { useMemo, useState } from 'react';
import { Eraser, PencilLine } from 'lucide-react';
import LinesChart, { LineKey } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { changeDataset } from '@/data/datasetStore';
import { CORRECTION_LIMITS, correct, flagsOf, pickRows } from '@/lib/datasets/correct';
import type { Dataset } from '@/lib/datasets/dataset';
import { usualStep } from '@/lib/series/archive';
import { chartRows } from '@/lib/series/prepare';
import { axisLabel, axisTicks, formatMoment } from '@/lib/timeAxis';

const local = (t: number) => new Date(t - new Date(t).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
const number = (s: string): number | null | undefined => (s.trim() === '' ? null : Number.isFinite(Number(s)) ? Number(s) : undefined);
const show = (v: number | null) => (v === null ? 'missing' : String(Number(v.toPrecision(8))));
const SHOWN = 100;

/** Leaves out or replaces chosen readings of a time series, with a reason. The version before is kept. */
export default function Correct({ d }: { d: Dataset }) {
  const first = d.rows[0][0], last = d.rows[d.rows.length - 1][0], end = last + 60_000;
  const [column, setColumn] = useState(1), [period, setPeriod] = useState({ from: local(first), to: local(end) }), [only, setOnly] = useState({ above: '', below: '' });
  const [reason, setReason] = useState(''), [value, setValue] = useState(''), [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null), [busy, setBusy] = useState(false);
  const from = new Date(period.from).getTime(), to = new Date(period.to).getTime(), above = number(only.above), below = number(only.below), asked = above != null || below != null || period.from !== local(first) || period.to !== local(end);
  const chosen = useMemo(() => (!asked || above === undefined || below === undefined || !(from <= to) ? [] : pickRows(d, column, { from, to, above, below })), [d, column, from, to, above, below, asked]);
  const flags = useMemo(() => flagsOf(d, column), [d, column]);
  const step = usualStep(d.rows.map((r) => r[0])), inside = new Set(chosen);
  const rows = useMemo(() => chartRows({ v: d.rows.flatMap((r) => (Number.isFinite(r[column]) ? [{ t: r[0], v: r[column] }] : [])) }, step, 600), [d.rows, column, step]);
  const replacement = number(value), calculated = d.fields.filter((f) => f.how).length;
  const apply = async (now: number | null) => {
    const r = correct(d, column, chosen, now, reason.trim(), new Date().toISOString());
    if (r.count === 0) return setSaid({ ok: false, text: 'Those readings already have that value.' });
    setBusy(true);
    const failed = await changeDataset(d.id, { rows: r.rows, corrections: r.corrections }, r.what);
    setBusy(false); setReason(''); setValue(''); setOnly({ above: '', below: '' }); setPeriod({ from: local(first), to: local(end) });
    setSaid({ ok: !failed, text: failed ?? `${r.what}. The version before is kept under Details.` });
  };
  const list = d.corrections ?? [];
  return (
    <>
      {said && <p role={said.ok ? 'status' : 'alert'} className={`type-meta px-4 py-2 ${said.ok ? 'bg-interactive text-ink' : 'bg-surface text-crit'}`}>{said.text}</p>}
      <Pane title="Choose the readings" note="Nothing is chosen until you name a period or a value">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <SelectField label="Column" value={column} onChange={(e) => setColumn(Number(e.target.value))}>{d.columns.slice(1).map((c, i) => <option key={c} value={i + 1}>{c}</option>)}</SelectField>
          <TextField label="From" type="datetime-local" value={period.from} onChange={(e) => setPeriod({ ...period, from: e.target.value })} /><TextField label="To" type="datetime-local" value={period.to} onChange={(e) => setPeriod({ ...period, to: e.target.value })} error={from > to ? 'Must be after From.' : undefined} />
          <TextField label="Only values above" inputMode="decimal" value={only.above} onChange={(e) => setOnly({ ...only, above: e.target.value })} error={above === undefined ? 'Enter a number.' : undefined} /><TextField label="Only values below" inputMode="decimal" value={only.below} onChange={(e) => setOnly({ ...only, below: e.target.value })} error={below === undefined ? 'Enter a number.' : undefined} />
        </div>
        <div className="mt-4"><LineKey series={[{ key: 'v', name: d.columns[column], color: SERIES[0] }]} /><LinesChart rows={rows} series={[{ key: 'v', name: d.columns[column], color: SERIES[0] }]} unit={d.fields[column - 1]?.unit ?? ''} breaks dots={d.rows.length <= 60} xFormat={formatMoment} tickFormat={(x) => axisLabel(x, first, last)} xTicks={axisTicks(first, last)} bands={asked && from <= to ? [{ from: Math.max(first, from), to: Math.min(last, to) }] : []} height={220} /></div>
        {flags.length > 0 && <div className="mt-3"><p className="type-metric text-ink-2">Worth a look. These checks suggest and never decide</p><ul className="mt-1 flex flex-wrap gap-1.5">{flags.slice(0, 24).map((f, i) => <li key={i}><button type="button" onClick={() => { setPeriod({ from: local(f.from), to: local(f.to + 60_000) }); setOnly({ above: '', below: '' }); }} className="type-caption rounded-control border border-line-strong px-2 py-1 text-left text-ink hover:bg-interactive">{formatMoment(f.from)}: {f.detail}</button></li>)}</ul>{flags.length > 24 && <p className="type-caption mt-1 text-ink-2">And {flags.length - 24} more.</p>}</div>}
      </Pane>
      <Pane title="Correct them" note={asked ? `${chosen.length} ${chosen.length === 1 ? 'reading' : 'readings'} chosen` : undefined}>
        {chosen.length === 0 ? <p className="type-body text-ink-2">{asked ? 'No reading of this column lies there.' : 'Choose readings above.'}</p> : <div className="space-y-4">
          <div className="max-h-60 max-w-xl overflow-y-auto" tabIndex={0} role="region" aria-label="Chosen readings"><Table caption="Chosen readings" columns={[{ label: 'Time' }, { label: d.columns[column], numeric: true }]}>{chosen.slice(0, SHOWN).map((i) => <tr key={i}><RowHead className="py-1.5 font-normal">{formatMoment(d.rows[i][0])}</RowHead><Cell numeric className="py-1.5">{show(d.rows[i][column])}</Cell></tr>)}</Table>{inside.size > SHOWN && <p className="type-caption text-ink-2">The first {SHOWN} of {inside.size}.</p>}</div>
          <TextField className="max-w-xl" label="Reason, for example “sensor out of the water, field note of 3 July”" maxLength={CORRECTION_LIMITS.reason} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex flex-wrap items-end gap-3"><Button disabled={busy || !reason.trim()} onClick={() => void apply(null)}><Eraser size={15} aria-hidden />Leave out</Button><span className="type-body pb-2 text-ink-2">or</span><TextField label="Replace with" inputMode="decimal" className="w-32" value={value} onChange={(e) => setValue(e.target.value)} error={replacement === undefined ? 'Enter a number.' : undefined} /><Button disabled={busy || !reason.trim() || replacement == null} onClick={() => void apply(replacement!)}><PencilLine size={15} aria-hidden />Replace</Button></div>
          {!reason.trim() && <p className="type-caption text-ink-2">A correction needs a reason.</p>}
          {calculated > 0 && <p className="type-caption text-warn">Calculated columns keep the values they have. Calculate them again if they use this one.</p>}
        </div>}
      </Pane>
      {list.length > 0 && <Pane title="Corrections so far" note={String(list.length)} pad={false}><Table inset caption="Corrections so far" columns={[{ label: 'Reading of' }, { label: 'Column' }, { label: 'Was', numeric: true }, { label: 'Now', numeric: true }, { label: 'Reason' }, { label: 'Corrected' }]}>{list.toReversed().slice(0, SHOWN).map((c, i) => <tr key={i}><RowHead className="py-1.5 font-normal">{formatMoment(c.time)}</RowHead><Cell className="py-1.5">{c.column}</Cell><Cell numeric className="py-1.5">{show(c.was)}</Cell><Cell numeric className="py-1.5">{show(c.now)}</Cell><Cell className="py-1.5">{c.reason}</Cell><Cell className="whitespace-nowrap py-1.5">{c.at.slice(0, 10)}</Cell></tr>)}</Table>{list.length > SHOWN && <p className="type-caption border-t border-line px-4 py-2 text-ink-2">The newest {SHOWN} are shown. “JSON with history” holds all of them.</p>}</Pane>}
    </>
  );
}
