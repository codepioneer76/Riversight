'use client';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { changeDataset, linkDataset, returnTo } from '@/data/datasetStore';
import { VERSION_LIMITS, useVersions } from '@/data/versionStore';
import { findStation, useAllStations } from '@/data/stationStore';
import { NATURES, type Dataset, type Field, type Nature } from '@/lib/datasets/dataset';
import { linkProblem } from '@/lib/series/archive';
import FieldPickers from './FieldPickers';
import WhatIfLinks from './WhatIfLinks';

const same = (a: Field[], b: Field[]) => a.length === b.length && a.every((f, i) => f.metric === b[i].metric && f.unit === b[i].unit);

/** Contents as they were before a change. Going back makes a new version, so nothing is lost by trying. */
function Versions({ d, onSaid }: { d: Dataset; onSaid: (text: string, ok: boolean) => void }) {
  const versions = useVersions(d.id), [asking, setAsking] = useState<string | null>(null);
  if (versions.length === 0) return null;
  return (
    <Pane title="Earlier versions" note={`The last ${VERSION_LIMITS.each} whose contents changed`} pad={false}>
      <Table inset caption="Earlier versions" columns={[{ label: 'Version' }, { label: 'Replaced' }, { label: 'By this change' }, { label: 'Rows', numeric: true }, { label: 'Return to it', hidden: true }]}>
        {versions.map((v) => <tr key={v.id}><RowHead className="py-1.5">{v.revision}</RowHead><Cell className="whitespace-nowrap py-1.5">{new Date(v.replacedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</Cell><Cell className="py-1.5">{v.replacedBy}</Cell><Cell numeric className="py-1.5">{v.dataset.rows.length}</Cell>
          <Cell className="py-1.5"><div className="flex justify-end gap-1.5">{asking === v.id ? <><Button className="h-8" onClick={async () => { const failed = await returnTo(v); setAsking(null); onSaid(failed ?? `The contents are those of version ${v.revision} again.`, !failed); }}>Return to version {v.revision}</Button><Button className="h-8" onClick={() => setAsking(null)}>Stay here</Button></> : <Button className="h-8" onClick={() => setAsking(v.id)}>Return to it<span className="sr-only">, version {v.revision}</span></Button>}</div></Cell></tr>)}
      </Table>
    </Pane>
  );
}

/** What is known about a dataset: name, source, meaning of each column, its station, and every change made to it. */
export default function DatasetDetails({ d }: { d: Dataset }) {
  const stations = useAllStations();
  const [about, setAbout] = useState({ name: d.name, source: d.source, nature: d.nature, datum: d.datum });
  const [columns, setColumns] = useState(d.kind === 'time-series' ? d.columns.slice(1) : d.columns);
  const [fields, setFields] = useState(d.fields);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const series = d.kind === 'time-series';
  const aboutChanged = about.name !== d.name || about.source !== d.source || about.nature !== d.nature || about.datum !== d.datum;
  const oldNames = series ? d.columns.slice(1) : d.columns, namesChanged = columns.some((c, i) => c !== oldNames[i]), fieldsChanged = !same(fields, d.fields);
  const lower = columns.map((c) => c.trim().toLowerCase()), badNames = lower.some((c, i) => !c || lower.indexOf(c) !== i || (series && c === d.columns[0].toLowerCase()));
  const report = (failed: string | null, text: string) => setSaid({ ok: !failed, text: failed ?? text });

  const saveAbout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!about.name.trim() || !about.source.trim()) return;
    const next = { name: about.name.trim(), source: about.source.trim(), nature: about.nature, datum: about.datum.trim() };
    const what = [next.name !== d.name && `Renamed from “${d.name}”`, next.source !== d.source && `Source changed from “${d.source}”`, next.nature !== d.nature && `Marked as ${NATURES[next.nature].toLowerCase()}`, next.datum !== d.datum && `Height reference changed from “${d.datum || 'none'}”`].filter(Boolean).join('. ');
    report(await changeDataset(d.id, next, what), 'Saved.');
  };
  const saveFields = async () => {
    const twice = fields.map((f) => f.metric).filter((m, i, l) => m && l.indexOf(m) !== i);
    if (d.stationId && twice.length) return setSaid({ ok: false, text: 'Two columns have the same measure. A linked dataset can have each measure once.' });
    if (d.stationId && linkProblem({ ...d, fields })) return setSaid({ ok: false, text: 'Its station needs at least one column with a measure and a unit. Unlink it first.' });
    const what = columns.flatMap((c, i) => { const f = fields[i], g = d.fields[i], out = []; if (c !== oldNames[i]) out.push(`Column “${oldNames[i]}” renamed to “${c.trim()}”`); if (series && (f.metric !== g.metric || f.unit !== g.unit)) out.push(`“${c.trim()}” set to ${f.metric ?? 'no measure'}${f.unit ? `, ${f.unit}` : ''}`); return out; }).join('. ');
    report(await changeDataset(d.id, { columns: series ? [d.columns[0], ...columns.map((c) => c.trim())] : columns.map((c) => c.trim()), fields }, what), 'Saved. The stored numbers are unchanged; units are applied when they are read.');
  };
  const link = async (stationId: string) => { const s = stations.find((x) => x.id === stationId); report(await linkDataset(d.id, s?.id ?? null, s?.name), s ? `Linked to ${s.name}. Choose “Your data” in the top bar to see it in every workspace.` : 'Unlinked.'); };
  const problem = series ? linkProblem(d) : null;

  return (
    <>
      {said && <p role={said.ok ? 'status' : 'alert'} className={`type-meta px-4 py-2 ${said.ok ? 'bg-interactive text-ink' : 'bg-surface text-crit'}`}>{said.text}</p>}
      {d.whatIf && <Pane title="What-if copy"><WhatIfLinks d={d} onSaid={(text, ok) => setSaid({ ok, text })} /></Pane>}
      <Pane title="About">
        <form onSubmit={saveAbout} className="grid max-w-5xl grid-cols-1 gap-3 md:grid-cols-2">
          <TextField label="Name" maxLength={100} value={about.name} onChange={(e) => setAbout({ ...about, name: e.target.value })} error={about.name.trim() ? undefined : 'Enter a name.'} />
          <TextField label="Source" maxLength={300} value={about.source} onChange={(e) => setAbout({ ...about, source: e.target.value })} error={about.source.trim() ? undefined : 'Enter where the data comes from.'} />
          {series && <SelectField label="The values are" disabled={d.whatIf !== undefined} value={about.nature} onChange={(e) => setAbout({ ...about, nature: e.target.value as Nature })}>{Object.entries(NATURES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>}
          {d.kind !== 'gradation' && <TextField label="Height reference" maxLength={300} placeholder="Not stated" value={about.datum} onChange={(e) => setAbout({ ...about, datum: e.target.value })} />}
          <div className="md:col-span-2"><Button type="submit" disabled={!aboutChanged}>Save details</Button></div>
        </form>
      </Pane>
      {series && <Pane title="Station" note={d.stationId ? undefined : 'Link it to use it in Telemetry, history, forecasts, alerts and reports'}>
        <div className="flex flex-wrap items-end gap-4"><SelectField className="w-80 max-w-full" label="These are the readings of" value={d.stationId ?? ''} disabled={!d.stationId && problem !== null} onChange={(e) => void link(e.target.value)}><option value="">No station</option>{d.stationId && !stations.some((s) => s.id === d.stationId) && <option value={d.stationId}>{findStation(d.stationId)?.name ?? 'A deleted station'}</option>}{stations.map((s) => <option key={s.id} value={s.id}>{s.name}{s.own ? '' : ' (demonstration)'}</option>)}</SelectField>{problem && <p className="type-meta pb-2 text-ink-2">{problem}</p>}</div>
        {d.timeNote && <p className="type-caption mt-3 text-ink-2">Times: {d.timeNote.replace(/^./, (c) => c.toLowerCase())}.</p>}
      </Pane>}
      <Pane title="Columns" note={series ? 'What each column measures, and its unit' : undefined} pad={false}>
        <Table inset caption="Columns" columns={[{ label: 'Name' }, ...(series ? [{ label: 'Measure and unit' }] : []), { label: 'Values', numeric: true }, { label: 'Missing', numeric: true }]}>
          {columns.map((c, i) => { const k = series ? i + 1 : i, missing = d.rows.filter((r) => Number.isNaN(r[k])).length; return (
            <tr key={i}><RowHead className="py-1.5"><input aria-label={`Name of column ${i + 1}`} maxLength={100} value={c} onChange={(e) => setColumns(columns.map((x, j) => (j === i ? e.target.value : x)))} className="type-td h-8 w-full min-w-40 max-w-72 rounded-control border border-line-strong bg-canvas px-2 text-ink" /></RowHead>
              {series && <Cell className="py-1.5"><FieldPickers column={c} field={fields[i]} onChange={(f) => setFields(fields.map((x, j) => (j === i ? { ...f, ...(x.how && { how: x.how }) } : x)))} />{d.fields[i].how && <span className="type-caption mt-1 block text-ink-2">Calculated: {d.fields[i].how}</span>}</Cell>}
              <Cell numeric className="py-1.5">{d.rows.length - missing}</Cell><Cell numeric className="py-1.5">{missing || <Status tone="ok">None</Status>}</Cell></tr>); })}
        </Table>
        <div className="border-t border-line px-4 py-3"><Button disabled={badNames || !(namesChanged || fieldsChanged)} onClick={() => void saveFields()}>Save columns</Button>{badNames && <span className="type-meta ml-3 text-crit">Every column needs its own name.</span>}</div>
      </Pane>
      <Versions d={d} onSaid={(text, ok) => setSaid({ ok, text })} />
      <Pane title="History" note={`Version ${d.revision}`} pad={false}>
        <ol className="divide-y divide-line">{d.history.toReversed().map((h, i) => <li key={i} className="grid grid-cols-[11rem_minmax(0,1fr)] gap-4 px-4 py-2 max-sm:grid-cols-1 max-sm:gap-0"><time dateTime={h.at} className="type-meta text-ink-2">{new Date(h.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</time><span className="type-meta text-ink">{h.what}</span></li>)}</ol>
      </Pane>
    </>
  );
}
