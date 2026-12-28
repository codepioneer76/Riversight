'use client';
import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { addDataset, linkDataset, supplierOf } from '@/data/datasetStore';
import type { About } from '@/data/examples';
import { mappingFor, optionsFrom, removeMapping, saveMapping, useMappings } from '@/data/mappingStore';
import { useAllStations } from '@/data/stationStore';
import type { CsvTable } from '@/lib/datasets/csv';
import { NATURES, newDataset, type Field, type Nature } from '@/lib/datasets/dataset';
import { OFFSETS, TIME_FORMATS, ambiguousDates, buildSeries, guessOptions, isText, offsetLabel, type SeriesOptions, type TimeFormat } from '@/lib/datasets/timeSeries';
import { guessField, toMetric } from '@/lib/series/metricUnits';
import { formatMoment } from '@/lib/timeAxis';
import FieldPickers from './FieldPickers';

/** Says what each column of a table means, shows what will happen to it, and only then imports it. */
export default function SeriesImport({ table, fileName, about: known, onDone }: { table: CsvTable; fileName: string; about?: About; onDone: (id: string, message: string) => void }) {
  const mappings = useMappings(), stations = useAllStations();
  const { header } = table;
  const [used, setUsed] = useState(() => mappingFor(header, mappings)?.id ?? null);
  const start = mappings.find((m) => m.id === used);
  const [o, setO] = useState<SeriesOptions>(() => (start ? optionsFrom(start, header) : { ...(guessOptions(table) ?? { time: 0, use: header.map((_, i) => i).slice(1), format: 'iso', offset: null, missing: [], duplicates: 'refuse', malformed: 'refuse', sort: false }), ...(known?.offset !== undefined && { offset: known.offset }) }));
  const [fields, setFields] = useState<Record<string, Field>>(() => Object.fromEntries(header.map((h) => [h, start?.fields[h] ?? guessField(h)])));
  const [about, setAbout] = useState<{ name: string; source: string; nature: Nature; datum: string; stationId: string }>({ name: fileName, source: known?.source ?? '', nature: known?.nature ?? 'unstated', datum: known?.datum ?? '', stationId: '' });
  const [missing, setMissing] = useState(start?.missing.join(', ') ?? '');
  const [tried, setTried] = useState(false);
  const [saveAs, setSaveAs] = useState('');
  const [error, setError] = useState('');

  const built = useMemo(() => buildSeries(table, o), [table, o]);
  const set = (c: Partial<SeriesOptions>) => { setO({ ...o, ...c }); setError(''); };
  const guessed = guessOptions(table) !== null, ambiguous = ambiguousDates(table, o);
  const taken = about.stationId ? o.use.flatMap((i) => { const f = fields[header[i]], d = f.metric && supplierOf(about.stationId, f.metric); return d ? [`${header[i]}: already supplied by “${d.name}”`] : []; }) : [];
  const readable = o.use.some((i) => { const f = fields[header[i]]; return f.metric && toMetric(f.metric, f.unit) !== null; });
  const twice = o.use.map((i) => fields[header[i]].metric).filter((m, i, l) => m && l.indexOf(m) !== i);
  const wants = about.stationId !== '';
  const blocked = built.problems.length > 0 || (wants && (taken.length > 0 || !readable || twice.length > 0));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (blocked || !about.name.trim() || !about.source.trim()) return;
    const id = crypto.randomUUID(), at = new Date().toISOString(), times = table.rows.some((r) => /Z|[+-]\d{2}:?\d{2}$/.test(r[o.time] ?? ''));
    const timeNote = o.format.startsWith('epoch') ? 'Counted from 1970, UTC' : `${times ? 'As stated in the file, otherwise ' : 'Read as '}${offsetLabel(o.offset)}`;
    const d = newDataset({ id, name: about.name.trim(), kind: 'time-series', source: about.source.trim(), columns: built.columns, rows: built.rows, fields: o.use.map((i) => fields[header[i]]), nature: about.nature, datum: about.datum.trim(), timeNote, history: [{ at, what: `Imported ${built.rows.length} of ${table.rows.length} rows` }, ...built.notes.map((what) => ({ at, what }))] });
    const failed = await addDataset(d);
    if (failed?.startsWith('You can keep')) return setError(failed);
    const station = stations.find((s) => s.id === about.stationId), link = station ? await linkDataset(id, station.id, station.name) : null;
    onDone(id, [failed, link, `${d.name} imported: ${d.rows.length} rows.`, station && !link ? `Linked to ${station.name}. Choose “Your data” in the top bar to see it everywhere.` : ''].filter(Boolean).join(' '));
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <fieldset className="space-y-3"><legend className="type-panel mb-2 text-ink">1. Time</legend>
        {!guessed && <p className="type-meta text-warn">No column is named time, timestamp or date. Choose the one that holds the time.</p>}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <SelectField label="Time column" value={o.time} onChange={(e) => { const time = Number(e.target.value); set({ time, use: header.map((_, i) => i).filter((i) => i !== time) }); }}>{header.map((h, i) => <option key={h} value={i}>{h}</option>)}</SelectField>
          <SelectField label="Written as" value={o.format} onChange={(e) => set({ format: e.target.value as TimeFormat })}>{Object.entries(TIME_FORMATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
          <SelectField label="Time zone, where a time states none" value={o.offset ?? 'local'} disabled={o.format.startsWith('epoch')} onChange={(e) => set({ offset: e.target.value === 'local' ? null : Number(e.target.value) })}><option value="local">{offsetLabel(null).replace(/^t/, 'T')}</option>{OFFSETS.map((m) => <option key={m} value={m}>{offsetLabel(m)}{m === 330 ? ', India' : ''}</option>)}</SelectField>
        </div>
        {ambiguous && <p className="type-meta text-warn">Every date here could be read day first or month first. Check that “{TIME_FORMATS[o.format]}” is right.</p>}
        {built.rows.length > 0 && <p className="type-meta text-ink-2">First {formatMoment(built.rows[0][0])}, last {formatMoment(built.rows[built.rows.length - 1][0])}.</p>}
      </fieldset>

      <fieldset><legend className="type-panel mb-2 text-ink">2. Columns</legend>
        <Table caption="Columns of the file" columns={[{ label: 'Keep' }, { label: 'Column' }, { label: 'First values' }, { label: 'What it measures, and its unit' }, { label: 'Missing', numeric: true }]}>
          {header.map((h, i) => { if (i === o.time) return null; const k = o.use.indexOf(i), on = k >= 0; return (
            <tr key={h}>
              <Cell className="py-2"><input type="checkbox" aria-label={`Keep ${h}`} checked={on} onChange={() => set({ use: on ? o.use.filter((x) => x !== i) : [...o.use, i].sort((a, b) => a - b) })} className="size-4 accent-(--rs-accent)" /></Cell>
              <RowHead className="py-2">{h}</RowHead><Cell className="type-caption py-2 text-ink-2">{table.rows.slice(0, 3).map((r) => r[i] || 'blank').join(', ')}</Cell>
              <Cell className="py-1.5">{on && <FieldPickers column={h} field={fields[h]} onChange={(f) => setFields({ ...fields, [h]: f })} />}{!on && isText(table, i) && <span className="type-caption text-ink-2">Text, so it is left out. A time series holds numbers only.</span>}</Cell>
              <Cell numeric className="py-2">{on ? built.blanks[k] : ''}</Cell>
            </tr>); })}
        </Table>
      </fieldset>

      <fieldset className="space-y-3"><legend className="type-panel mb-2 text-ink">3. Faults in the file</legend>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4">
          <TextField label="Texts that mean no reading" placeholder="For example NA, -999" value={missing} onChange={(e) => { setMissing(e.target.value); set({ missing: e.target.value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10) }); }} />
          <SelectField label="Malformed rows" value={o.malformed} onChange={(e) => set({ malformed: e.target.value as SeriesOptions['malformed'] })}><option value="refuse">Stop and list them</option><option value="skip">Leave them out, and say so</option></SelectField>
          <SelectField label="Repeated times" value={o.duplicates} onChange={(e) => set({ duplicates: e.target.value as SeriesOptions['duplicates'] })}><option value="refuse">Stop and say so</option><option value="first">Keep the first</option><option value="last">Keep the last</option><option value="mean">Use their mean</option></SelectField>
          <SelectField label="Rows out of order" value={o.sort ? 'sort' : 'refuse'} onChange={(e) => set({ sort: e.target.value === 'sort' })}><option value="refuse">Stop and say so</option><option value="sort">Sort by time</option></SelectField>
        </div>
        <div className="border-l-2 border-line-strong pl-3">
          <p className="type-meta flex flex-wrap gap-x-5 gap-y-1 text-ink">{built.problems.length ? <Status tone="crit">Cannot be imported as it is</Status> : <Status tone="ok">{built.rows.length} of {table.rows.length} rows ready</Status>}<span className="text-ink-2">{built.malformed.length} malformed{built.malformed.length === 20 && ' or more'}, {built.duplicates} repeated, {built.outOfOrder} out of order</span></p>
          {[...built.problems, ...(o.malformed === 'skip' ? built.malformed : [])].length > 0 && <ul className="type-meta mt-1 max-h-48 space-y-0.5 overflow-y-auto text-ink">{[...built.problems, ...(o.malformed === 'skip' ? built.malformed.map((p) => ({ ...p, message: `Left out. ${p.message}` })) : [])].map((p, i) => <li key={i}>{p.row !== null && <strong className="font-semibold">Row {p.row}: </strong>}{p.message}</li>)}</ul>}
          {built.problems.length === 0 && built.notes.length > 0 && <p className="type-caption mt-1 text-ink-2">Its history will say: {built.notes.join('. ')}.</p>}
        </div>
      </fieldset>

      <fieldset className="space-y-3"><legend className="type-panel mb-2 text-ink">4. About the data</legend>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4">
          <TextField label="Name" maxLength={100} value={about.name} onChange={(e) => setAbout({ ...about, name: e.target.value })} error={tried && !about.name.trim() ? 'Enter a name.' : undefined} />
          <TextField label="Source" maxLength={300} placeholder="Who measured it, and where you got it" value={about.source} onChange={(e) => setAbout({ ...about, source: e.target.value })} error={tried && !about.source.trim() ? 'Enter where the data comes from.' : undefined} />
          <SelectField label="The values are" value={about.nature} onChange={(e) => setAbout({ ...about, nature: e.target.value as Nature })}>{Object.entries(NATURES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
          <TextField label="Height reference of levels, if any" maxLength={300} placeholder="For example gauge zero at 58.20 m above mean sea level" value={about.datum} onChange={(e) => setAbout({ ...about, datum: e.target.value })} />
        </div>
        <SelectField className="max-w-md" label="Station these readings belong to" value={about.stationId} onChange={(e) => setAbout({ ...about, stationId: e.target.value })}><option value="">None for now</option>{stations.map((s) => <option key={s.id} value={s.id}>{s.name}{s.own ? '' : ' (demonstration)'}</option>)}</SelectField>
        {wants && (taken.length > 0 || !readable || twice.length > 0) && <p role="alert" className="type-meta text-crit">{taken.length ? `${taken.join('. ')}. Unlink that dataset first, so that two sources are never mixed.` : twice.length ? 'Two columns have the same measure. A station can take only one of them.' : 'To link it, choose a measure and a unit for at least one column.'}</p>}
      </fieldset>

      <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
        <Button type="submit" variant="primary" disabled={blocked}>Import {built.problems.length ? '' : `${built.rows.length} rows`}</Button>
        <TextField label="Remember these choices as" className="w-56" maxLength={60} value={saveAs} onChange={(e) => setSaveAs(e.target.value)} />
        <Button disabled={!saveAs.trim()} onClick={() => { const id = crypto.randomUUID(); saveMapping({ id, name: saveAs.trim(), time: header[o.time], fields: Object.fromEntries(o.use.map((i) => [header[i], fields[header[i]]])), format: o.format, offset: o.offset, missing: o.missing, duplicates: o.duplicates, malformed: o.malformed, sort: o.sort }); setUsed(id); setSaveAs(''); }}>Save</Button>
        {start && <p className="type-caption pb-2 text-ink-2">Using your saved choices “{start.name}”. <button type="button" className="text-accent underline underline-offset-2" onClick={() => { removeMapping(start.id); setUsed(null); }}>Forget them</button></p>}
      </div>
      {error && <p role="alert" className="type-body text-crit">{error}</p>}
    </form>
  );
}
