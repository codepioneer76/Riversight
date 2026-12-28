'use client';
import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import BandChart, { type BandRow } from '@/components/charts/BandChart';
import LinesChart, { LineKey } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import RangeField from '@/components/ui/RangeField';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { siteConfig } from '@/config/siteConfig';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { useForecastSetup, type ForecastSetup } from '@/data/forecastStore';
import { MAX_MODELS, modelCollection, useModels } from '@/data/modelStore';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useCursor, useDataLabel, useTelemetryFrame } from '@/hooks/useTelemetry';
import { buildModel, refKey, refLabel, refMetric, verdict, type SeriesRef, type TrainedModel } from '@/lib/analysis/models';
import { MODEL_LIMITS, bandAt } from '@/lib/analysis/regression';
import { SENSOR_METRICS } from '@/lib/constants';
import { toCsv } from '@/lib/datasets/csv';
import { NATURES } from '@/lib/datasets/dataset';
import { downloadText, fileName } from '@/lib/download';
import { exportTime, fixed, formatDuration } from '@/lib/formatters';
import type { Archive } from '@/lib/series/archive';
import { DAY, HOUR } from '@/lib/simulation/record';
import { axisLabel, axisTicks, formatMoment, formatSpan } from '@/lib/timeAxis';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';
import { useApplied, useLater } from './useApplied';
import { PICK, ViewSwitch } from './ViewSwitch';

const TEXT = 'Models trained here on the synthetic record have learned drawn curves, not a river.';
const WARNING = 'A statistical model with no river physics. Not a flood or navigation warning.';
const steps = (step: number) => (step === HOUR ? 'hours' : step === DAY ? 'days' : `steps of ${formatDuration(step)}`);
const percent = (v: number) => `${Math.abs(v * 100).toFixed(0)}%`;

function Verdict({ m }: { m: TrainedModel }) {
  const v = verdict(m);
  return v.gain > 0.02 ? <Status tone="ok">{percent(v.gain)} smaller error</Status> : v.gain < -0.02 ? <Status tone="crit">{percent(v.gain)} larger error</Status> : <Status tone="unavailable">About the same</Status>;
}

/** Trains a linear model on the series that are loaded, tests it on a later part, and keeps a register of what was trained. */
export default function ModelLab() {
  const t = useTelemetryFrame(), label = useDataLabel(TEXT), { stationId, update } = useWorkspace(), models = useModels(), setup = useForecastSetup();
  const m = SENSOR_METRICS.find((x) => x.key === t.metric)!, usable = t.stations.filter((s) => s.status === 'active' && s.sensors.includes(m.key)), station = usable.find((s) => s.id === stationId) ?? usable[0];
  const [openId, setOpenId] = useState<string | null>(null), current = models.find((x) => x.id === openId) ?? models[0];
  const pickers = <><ViewSwitch />
    {usable.length > 0 && <select aria-label="Station to forecast" value={station.id} onChange={(e) => update({ stationId: e.target.value })} className={PICK}>{usable.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
    <select aria-label="Measure to forecast" value={m.key} onChange={(e) => telemetryStore.setMetric(e.target.value as ThresholdMetric)} className={PICK}>{SENSOR_METRICS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select></>;
  return (
    <Workspace title="Forecast lab" data={label} toolbar={pickers}>
      <PaneGrid className="-m-4 lg:-m-5">
        {station ? <Train key={`${t.archive.kind}:${station.id}:${m.key}`} archive={t.archive} target={{ stationId: station.id, station: station.name, metric: m.key }} from={t.from} to={t.to} setup={setup} count={models.length} onDone={setOpenId} />
          : <Pane title="Train a model"><p className="type-body text-ink-2">No station here measures {m.label.toLowerCase()}. Choose another measure.</p></Pane>}
        {models.length > 0 && <Register models={models} openId={current?.id} onOpen={setOpenId} />}
        {current && <Opened key={current.id} m={current} archive={t.archive} models={models} />}
      </PaneGrid>
      {current && <Facts m={current} />}
    </Workspace>
  );
}

function Train({ archive, target, from, to, setup, count, onDone }: { archive: Archive; target: SeriesRef; from: number; to: number; setup: ReturnType<typeof useForecastSetup>; count: number; onDone: (id: string) => void }) {
  const { every, split, lags, config, change, configure } = setup, stations = useTelemetryFrame().stations;
  const native = archive.step(target.stationId, target.metric), step = every === 'hour' ? Math.max(HOUR, native) : every === 'day' ? Math.max(DAY, native) : native, unit = step === HOUR ? 'h' : step === DAY ? 'd' : '';
  const [inputs, setInputs] = useState<SeriesRef[]>([target]), [adding, setAdding] = useState(''), [name, setName] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const choices = stations.filter((s) => s.status === 'active').flatMap((s) => archive.metrics(s.id).map((metric): SeriesRef => ({ stationId: s.id, station: s.name, metric }))).filter((r) => !inputs.some((i) => refKey(i) === refKey(r)));
  const features = inputs.length * lags, suggested = `${refLabel(target)}, ${config.horizon} ${unit || 'steps'} ahead`;
  const go = () => {
    setBusy(true); setError('');
    // Lets the button show its new text before the calculation holds the page.
    setTimeout(() => {
      const id = crypto.randomUUID(), r = buildModel(archive, { target, inputs, step, lags, horizon: config.horizon, from, to, split, simple: config }, name.trim() || suggested, id, new Date().toISOString());
      setBusy(false);
      if (!r.ok) return setError(r.error);
      void modelCollection.put(r.model); setName(''); onDone(id);
    }, 30);
  };
  return (
    <Pane title="Train a model" note={`${refLabel(target)}. ${formatSpan(from, to)}, the range on the timeline.`}>
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <h3 className="type-metric mb-1 text-ink-2">Series the model reads</h3>
          <ul className="divide-y divide-line border-y border-line">
            {inputs.map((i) => <li key={refKey(i)} className="type-td flex min-h-10 items-center justify-between gap-3 text-ink">{refLabel(i)}{refKey(i) === refKey(target) && ', its own past'}
              {inputs.length > 1 && <Button className="h-8" aria-label={`Remove ${refLabel(i)}`} onClick={() => setInputs(inputs.filter((x) => x !== i))}><Trash2 size={14} aria-hidden /></Button>}</li>)}
          </ul>
          <SelectField className="mt-3" label="Add a series" value={adding} disabled={inputs.length >= MODEL_LIMITS.inputs || choices.length === 0} onChange={(e) => { const r = choices.find((c) => refKey(c) === e.target.value); if (r) setInputs([...inputs, r]); setAdding(''); }}>
            <option value="">{choices.length ? 'Choose' : 'No other series is loaded'}</option>{choices.map((c) => <option key={refKey(c)} value={refKey(c)}>{refLabel(c)}</option>)}
          </SelectField>
          <p className="type-caption mt-2 text-ink-2">An upstream station can tell what is on its way. Only values before the forecast are read.</p>
        </div>
        <div className="space-y-4">
          <SelectField label="Series spacing" value={every} onChange={(e) => change({ every: e.target.value as ForecastSetup['every'] })}><option value="reading">Every reading, evenly spaced</option><option value="hour">Mean of each hour</option><option value="day">Mean of each day</option></SelectField>
          <RangeField label={`Look ahead, ${steps(step)}`} unit={unit} min={1} max={MODEL_LIMITS.horizon} step={1} value={config.horizon} onChange={(horizon) => configure({ horizon })} />
          <RangeField label="Past values of each series" unit="" min={1} max={MODEL_LIMITS.lags} step={1} value={lags} onChange={(v) => change({ lags: v })} />
        </div>
        <div className="space-y-4">
          <RangeField label="Share used for training" unit="%" min={30} max={80} step={5} value={Math.round(split * 100)} onChange={(v) => change({ split: v / 100 })} />
          <TextField label="Name" maxLength={160} placeholder={suggested} value={name} onChange={(e) => setName(e.target.value)} />
          <Button variant="primary" disabled={busy || count >= MAX_MODELS || features > MODEL_LIMITS.features} onClick={go}>{busy ? 'Training' : 'Train and test'}</Button>
          {features > MODEL_LIMITS.features && <p className="type-caption text-crit">{inputs.length} series with {lags} past values make {features} numbers. The most is {MODEL_LIMITS.features}.</p>}
          {count >= MAX_MODELS && <p className="type-caption text-crit">The register holds {MAX_MODELS} models. Delete one first.</p>}
          {error && <p role="alert" className="type-body text-crit">{error}</p>}
        </div>
      </div>
      {archive.kind === 'simulated' && <p className="type-body mt-4 max-w-[80ch] border-t border-line pt-3 text-ink-2">The readings on screen are simulated. A model trained on them shows how the tool works and says nothing about a river. Import gauge readings and choose “Your data” to train on observations.</p>}
    </Pane>
  );
}

function Register({ models, openId, onOpen }: { models: TrainedModel[]; openId?: string; onOpen: (id: string) => void }) {
  return (
    <Pane title="Model register" note={`${models.length} kept in this browser`} pad={false}>
      <Table inset caption="Trained models" columns={[{ label: 'Model' }, { label: 'Trained on' }, { label: 'Series read', numeric: true }, { label: 'Furthest ahead' }, { label: 'Test error', numeric: true }, { label: 'Against the best simple method' }]}>
        {models.map((m) => { const x = refMetric(m.target); return (
          <tr key={m.id} className={m.id === openId ? 'bg-interactive/50' : undefined}>
            <RowHead><button type="button" aria-pressed={m.id === openId} onClick={() => onOpen(m.id)} className="text-left text-accent underline-offset-2 hover:underline">{m.name}</button></RowHead>
            <Cell>{m.data.kind === 'simulated' || m.data.sources.some((s) => s.nature === 'simulated') ? <Status tone="warn">Simulated</Status> : [...new Set(m.data.sources.map((s) => NATURES[s.nature]))].join(', ') || 'Imported'}</Cell>
            <Cell numeric>{m.inputs.length}</Cell><Cell>{m.model.horizon} {steps(m.step)}</Cell>
            <Cell numeric>{fixed(verdict(m).mae, x.decimals + 1)} {x.unit}</Cell><Cell><Verdict m={m} /></Cell>
          </tr>); })}
      </Table>
    </Pane>
  );
}

/** The forecast from where the clock stands. Only this is drawn again when the clock moves. */
function FromHere({ m, archive }: { m: TrainedModel; archive: Archive }) {
  const { problem, grids, forecast } = useApplied(m, archive, useCursor()), x = refMetric(m.target), h = m.model.horizon, [asking, setAsking] = useState(false);
  const rows: BandRow[] = !forecast || !grids ? [] : (() => {
    const o = Math.round((forecast.at - grids.start) / m.step), before = Math.max(0, o - Math.max(72, h * 2)), real = (i: number) => (Number.isFinite(grids.target[i]) ? grids.target[i] : null), last = grids.target[o];
    return [...Array.from({ length: o - before }, (_, i) => ({ x: grids.start + (before + i) * m.step, band: null, value: null, other: real(before + i) })), { x: forecast.at, band: [last, last], value: last, other: last },
      ...forecast.values.map((f, i): BandRow => ({ x: forecast.at + (i + 1) * m.step, band: bandAt(m.model, m.validation, i + 1, f), value: f, other: forecast.actual[i] }))];
  })();
  const seen = forecast && forecast.at < m.test.from, saveCsv = () => forecast && downloadText(fileName(`${m.name} forecast`, 'csv'), toCsv(['time', 'lead', 'forecast', 'low', 'high', 'actual', 'unit', 'model', 'model_id', 'made_at', 'trained_on'], forecast.values.map((f, i) => [exportTime(forecast.at + (i + 1) * m.step), i + 1, f, ...bandAt(m.model, m.validation, i + 1, f), forecast.actual[i] ?? '', x.unit, m.name, m.id, exportTime(forecast.at), m.data.kind === 'simulated' ? 'simulated readings' : 'imported readings'])), 'text/csv');
  const saveModel = () => downloadText(fileName(`${m.name} model`, 'json'), JSON.stringify({ application: `RIVERSIGHT ${siteConfig.version}`, warning: WARNING, how: m.model.scale === 'log' ? 'forecast(lead) = last reading × exp(offset + sum of weight × (feature − mean) / sd). Features of each series: the natural logarithm of its value now, then that logarithm minus the logarithm of each earlier value.' : 'forecast(lead) = last reading + offset + sum of weight × (feature − mean) / sd. Features of each series: its value now, then its value now minus each earlier value.', ...m }, null, 1), 'application/json');
  return (
    <Pane title={m.name} note={forecast ? `Forecast from ${formatMoment(forecast.at)}` : undefined} actions={<><Button className="h-8" disabled={!forecast} onClick={saveCsv}><Download size={14} aria-hidden />Forecast CSV</Button><Button className="h-8" onClick={saveModel}><Download size={14} aria-hidden />Model file</Button>
      {asking ? <><Button className="h-8" variant="danger" onClick={() => void modelCollection.remove(m.id)}>Delete this model</Button><Button className="h-8" onClick={() => setAsking(false)}>Keep it</Button></> : <Button className="h-8" onClick={() => setAsking(true)}>Delete</Button>}</>}>
      {problem ? <p role="status" className="type-body text-ink-2">{problem} Its test results are below.</p> : !forecast ? <p role="status" className="type-body text-ink-2">No forecast from here: a reading it needs is missing. Move the clock.</p> : <>
        <LineKey series={[{ key: 'a', name: 'Forecast', color: SERIES[0] }, { key: 'b', name: m.data.kind === 'imported' ? 'Your readings' : 'What the record shows', color: SERIES[1], dashed: true }]} />
        <BandChart rows={rows} bandName="8 in 10 validation errors" valueName="Forecast" otherName="Readings" unit={x.unit} decimals={x.decimals} xFormat={formatMoment} tickFormat={(k) => axisLabel(k, rows[0].x, rows[rows.length - 1].x)} xTicks={axisTicks(rows[0].x, rows[rows.length - 1].x)} vLine={forecast.at} height={290} />
        <div className="type-body mt-2 max-w-[80ch] space-y-1 text-ink-2">
          {seen && <p>This start lies in the period that the model was trained on, so the fit looks better than it is. The test below is the fair measure.</p>}
          {forecast.unseen.length > 0 && <p className="text-ink"><Status tone="warn">Outside its training</Status> {forecast.unseen.map(refLabel).join(' and ')} {forecast.unseen.length === 1 ? 'is' : 'are'} beyond anything in the training period. Do not rely on this forecast.</p>}
        </div>
        <div className="mt-2 max-w-xl"><RangeField label="Forecast made after value number" unit="" min={Math.min(m.model.lags, grids!.target.length)} max={grids!.target.length} step={1} value={Math.round((forecast.at - grids!.start) / m.step) + 1} onChange={(n) => telemetryStore.seek(grids!.start + (n - 1) * m.step)} /></div>
      </>}
    </Pane>
  );
}

function Opened({ m, archive, models }: { m: TrainedModel; archive: Archive; models: TrainedModel[] }) {
  const { problem, later } = useLater(m, archive), x = refMetric(m.target), h = m.model.horizon, unit = steps(m.step), v = verdict(m);
  const leads = [...new Set([Math.ceil(h / 4), Math.ceil(h / 2), h])], best = m.simple.find((s) => s.label === v.best.label);
  // Every model kept that was judged on an overlapping test part for the same series.
  const judged = models.filter((o) => refKey(o.target) === refKey(m.target) && o.data.kind === m.data.kind && o.test.from <= m.test.to && o.test.to >= m.test.from).length;
  const method = (name: string, mae: (lead: number) => number, end: { rmse: number; bias: number }, strong = false) => <tr key={name}><RowHead className={strong ? 'font-semibold' : undefined}>{name}</RowHead>{leads.map((l) => <Cell key={l} numeric className={strong ? 'font-semibold' : undefined}>{fixed(mae(l), x.decimals + 1)}</Cell>)}<Cell numeric>{fixed(end.rmse, x.decimals + 1)}</Cell><Cell numeric>{fixed(end.bias, x.decimals + 1)}</Cell></tr>;
  return (
    <>
      <FromHere m={m} archive={archive} />
      <PaneGrid className="xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Pane title="Test on readings it had not seen" note={`Mean absolute error in ${x.unit}. ${m.result.runs} forecasts, ${formatSpan(m.test.from, m.test.to)}.`} pad={false}>
          <Table inset caption="Error of the model and of simple methods" columns={[{ label: 'Method' }, ...leads.map((l) => ({ label: `${l} ahead`, numeric: true })), { label: 'RMSE', numeric: true }, { label: 'Bias', numeric: true }]}>
            {method('This model', (l) => m.result.byLead[l - 1].mae, m.result.byLead[h - 1], true)}
            {method('No change', (l) => m.result.reference[l - 1].mae, m.result.reference[h - 1])}
            {m.simple.map((s) => method(s.label, (l) => s.byLead[l - 1].mae, s.byLead[h - 1]))}
          </Table>
          <div className="type-body space-y-2 border-t border-line px-4 py-3 text-ink-2">
            <p className="text-ink"><Verdict m={m} /> {Math.abs(v.gain) > 0.02 ? 'than' : 'as'} “{v.best.label}”, the best simple method at {h} {unit}.</p>
            <p>{m.result.inside !== null && `The band was meant to hold 80% of the readings and held ${percent(m.result.inside)}${typeof m.result.insideHigh === 'number' ? `, and ${percent(m.result.insideHigh)} in the third of the cases that began highest` : ''}. `}{m.result.outside > 0 && `${m.result.outside} of ${m.result.runs} forecasts started from readings beyond the training period’s range. `}{m.skipped > 0 && `${m.skipped} start times were passed over because a reading was missing.`}</p>
            {(m.result.rises ?? []).length > 0 && <p><strong className="font-semibold text-ink">Before the greatest rises.</strong> The tenth of the forecasts after which the readings rose most: {m.result.rises!.map((q, i) => { const g = q.still > 0 ? 1 - q.mae / q.still : 0; return `${i ? '; ' : ''}${q.lead} ahead, the error is ${fixed(q.mae, x.decimals + 1)} ${x.unit}, ${g > 0.02 ? `${percent(g)} smaller than` : g < -0.02 ? `${percent(g)} larger than` : 'about the same as'} with “No change”`; })}. These hold {m.result.rises!.map((q) => percent(q.share)).join(' and ')} of its whole error. A model that is good on ordinary days can still miss what a warning is for.</p>}
            {judged > 1 && <p>{judged} models in the register were judged on this test part. The more that are tried, the less a small gain means.</p>}
          </div>
        </Pane>
        <Pane title="Error grows with time" note="On the test part">
          {(() => { const lines = [{ key: 'v', name: 'This model', color: SERIES[0] }, { key: 'p', name: 'No change', color: SERIES[1], dashed: true }, ...(best ? [{ key: 'b', name: best.label, color: SERIES[2], dashed: true }] : [])]; return <><LineKey series={lines} /><LinesChart rows={m.result.byLead.map((l, i) => ({ x: l.lead, v: l.mae, p: m.result.reference[i].mae, ...(best ? { b: best.byLead[i].mae } : {}) }))} series={lines} unit={x.unit} decimals={x.decimals + 1} xLabel={`Ahead, ${unit}`} yLabel={`Error, ${x.unit}`} height={230} /></>; })()}
        </Pane>
      </PaneGrid>
      <PaneGrid className="xl:grid-cols-2">
        <Pane title="What each series adds" note="Mean validation error when trained again without it">
          {m.without.length === 0 ? <p className="type-body text-ink-2">This model reads one series. Add another to see whether it helps.</p> : (() => { const all = m.validation.reduce((a, b) => a + b.mae, 0) / h; return (
            <Table caption="Error without each series" columns={[{ label: 'Left out' }, { label: `Error, ${x.unit}`, numeric: true }, { label: 'Change' }]}>
              <tr><RowHead>Nothing</RowHead><Cell numeric>{fixed(all, x.decimals + 1)}</Cell><Cell /></tr>
              {m.without.map((w) => { const i = m.inputs.find((r) => refKey(r) === w.key), c = all > 0 ? w.mae / all - 1 : 0; return <tr key={w.key}><RowHead>{i ? refLabel(i) : w.key}</RowHead><Cell numeric>{fixed(w.mae, x.decimals + 1)}</Cell><Cell>{c > 0.02 ? `${percent(c)} larger, so it helps` : c < -0.02 ? `${percent(c)} smaller, so it harms` : 'No real difference'}</Cell></tr>; })}
            </Table>); })()}
        </Pane>
        <Pane title="Readings later than its test" note="The strongest check there is">
          {later ? <PropertyList items={[['Period', formatSpan(later.from, later.to)], ['Forecasts', later.runs], [`Error at ${h} ${unit}`, fixed(later.byLead[h - 1].mae, x.decimals + 1), x.unit], ['No change', fixed(later.reference[h - 1].mae, x.decimals + 1), x.unit], ['Held by the band', later.inside === null ? '–' : percent(later.inside)]]} />
            : <p className="type-body text-ink-2">{problem ? 'Load its series to check it.' : 'None are loaded yet. When newer readings arrive, the model is checked on them here without being trained again.'}</p>}
        </Pane>
      </PaneGrid>
    </>
  );
}

function Facts({ m }: { m: TrainedModel }) {
  const save = (change: Partial<Pick<TrainedModel, 'name' | 'note'>>) => void modelCollection.put({ ...m, ...change });
  return (
    <Inspector title={m.name} subtitle={`Trained ${m.createdAt.slice(0, 10)}`}>
      <InspectorSection title="Model"><PropertyList items={[['Kind', 'Ridge regression'], ['Past values of each series', m.model.lags], ['Spacing', formatDuration(m.step)], ['Works on', m.model.scale === 'log' ? 'Logarithms' : 'Values as measured'], ['Penalty', m.model.lambda], ['Training examples', m.rows]]} />
        <p className="type-caption mt-2 text-ink-2">Linear, one set of weights for each step ahead. The penalty and the choice between values and logarithms are the best on the validation part. On logarithms a few floods weigh less.</p></InspectorSection>
      <InspectorSection title="Series read"><ul className="type-caption space-y-1 text-ink">{m.inputs.map((i) => <li key={refKey(i)}>{refLabel(i)}</li>)}</ul></InspectorSection>
      <InspectorSection title="Periods"><PropertyList items={[['Training', formatSpan(m.fit.from, m.fit.to)], ['Validation', formatSpan(m.check.from, m.check.to)], ['Test', formatSpan(m.test.from, m.test.to)]]} /></InspectorSection>
      <InspectorSection title="Data">{m.data.kind === 'simulated' ? <p className="type-caption text-ink-2"><strong className="font-semibold text-ink">Simulated.</strong> Curves drawn by the program. The model says nothing about a river.</p> : <ul className="type-caption space-y-1 text-ink-2">{m.data.sources.map((s) => <li key={s.name}><strong className="font-semibold text-ink">{s.name}</strong>. {NATURES[s.nature]}. {s.source}</li>)}</ul>}</InspectorSection>
      <InspectorSection title="Name and note"><div key={m.id} className="space-y-3"><TextField label="Model name" maxLength={160} defaultValue={m.name} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== m.name) save({ name }); }} /><TextArea label="Note" maxLength={4000} defaultValue={m.note} onBlur={(e) => { if (e.target.value !== m.note) save({ note: e.target.value }); }} /></div></InspectorSection>
      <InspectorSection title="Not a warning"><p className="type-caption text-ink-2">{WARNING}</p></InspectorSection>
    </Inspector>
  );
}
