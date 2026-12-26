'use client';
import { useMemo } from 'react';
import { Download } from 'lucide-react';
import BandChart, { type BandRow } from '@/components/charts/BandChart';
import LinesChart, { LineKey } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import { SelectField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import RangeField from '@/components/ui/RangeField';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { siteConfig } from '@/config/siteConfig';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { useForecastSetup, type ForecastSetup } from '@/data/forecastStore';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useCursor, useDataLabel, useTelemetryFrame } from '@/hooks/useTelemetry';
import { FORECAST_METHODS, backtest, skill, tune, type Backtest, type ForecastConfig, type ForecastMethod } from '@/lib/analysis/forecast';
import { SENSOR_METRICS } from '@/lib/constants';
import { toCsv } from '@/lib/datasets/csv';
import { NATURES } from '@/lib/datasets/dataset';
import { downloadText } from '@/lib/download';
import { exportTime, fixed, formatDuration } from '@/lib/formatters';
import { pointsOf, toGrid, type ArchiveSource } from '@/lib/series/archive';
import type { Station } from '@/types/station';
import { DAY, HOUR } from '@/lib/simulation/record';
import { axisLabel, axisTicks, formatMoment, formatSpan } from '@/lib/timeAxis';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';
import ModelLab from './ModelLab';
import { PICK, ViewSwitch } from './ViewSwitch';

const TEXT = 'Simple statistics tested on the synthetic record. No forecast for any river.';
/** A longer grid than this would make every change slow. */
const MOST = 60_000;

export default function ForecastLab() {
  const { view } = useForecastSetup();
  return view === 'models' ? <ModelLab /> : <MethodLab />;
}

function MethodLab() {
  // Everything here but the forecast itself stays as it is while the clock plays.
  const t = useTelemetryFrame();
  const label = useDataLabel(TEXT);
  const { stationId, update } = useWorkspace();
  const { method: methodId, every, split, tuned, config, change, configure, restore } = useForecastSetup();
  const m = SENSOR_METRICS.find((x) => x.key === t.metric)!;
  const usable = t.stations.filter((s) => s.status === 'active' && s.sensors.includes(m.key));
  const station = usable.find((s) => s.id === stationId) ?? usable[0];
  const { archive, metric, from, to } = t, usedId = `${station?.id ?? ''}`;
  const native = usedId ? archive.step(usedId, metric) : HOUR, step = every === 'hour' ? Math.max(HOUR, native) : every === 'day' ? Math.max(DAY, native) : native;
  const unit = step === HOUR ? 'h' : step === DAY ? 'd' : '', steps = step === HOUR ? 'hours' : step === DAY ? 'days' : `steps of ${formatDuration(step)}`;

  const grid = useMemo(() => { const p = usedId ? pointsOf(archive.rows(usedId), metric) : []; if (p.length < 2) return null; const start = p[0].t, end = p[p.length - 1].t; return (end - start) / step > MOST ? null : { start, values: toGrid(p, start, end, step), read: p.length }; }, [archive, usedId, metric, step]);
  const values = useMemo(() => grid?.values ?? [], [grid]), start = grid?.start ?? 0;
  const index = (time: number) => Math.min(values.length, Math.max(0, Math.round((time - start) / step)));
  const first = index(from), last = Math.min(values.length, index(to) + 1), cut = first + Math.round((last - first) * split);
  const { window, horizon, order, season } = config, { level, trend, damping } = config.holt;

  // Constants and error bands come from the training part only. Errors are reported on the later, unseen part.
  const tests = useMemo(() => {
    const c: ForecastConfig = { window, horizon, order, season, holt: { level, trend, damping } }, each = (n: number, most: number) => Math.max(1, Math.floor(n / most));
    return FORECAST_METHODS.map((method) => {
      const part = { from: first, to: cut };
      const best = tuned ? tune(method, values, { config: c, every: each(cut - first, 60), ...part }) : { config: c, tried: 0 };
      const train = backtest(method, values, { config: best.config, every: each(cut - first, 250), ...part });
      return { method, config: best.config, tried: best.tried, train, test: backtest(method, values, { config: best.config, every: each(last - cut, 250), from: cut, to: last, band: train.byLead }) };
    });
  }, [values, first, cut, last, window, horizon, order, season, level, trend, damping, tuned]);

  const pickers = <><ViewSwitch />
    {usable.length > 0 && <select aria-label="Station" value={station.id} onChange={(e) => update({ stationId: e.target.value })} className={PICK}>{usable.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
    <select aria-label="Measure" value={m.key} onChange={(e) => telemetryStore.setMetric(e.target.value as ThresholdMetric)} className={PICK}>{SENSOR_METRICS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select></>;
  if (!station) return <Workspace title="Forecast lab" data={label} toolbar={pickers}><p className="type-body text-ink-2">No station here measures {m.label.toLowerCase()}. Choose another measure.</p></Workspace>;
  const need = window + horizon + 1;
  if (values.length < need) return <Workspace title="Forecast lab" data={label} toolbar={pickers}><p role="alert" className="type-body mb-4 max-w-[75ch] text-ink">{grid || values.length ? `This series has ${values.length} ${steps}. A forecast needs at least ${need}: ${window} past values and ${horizon} ahead.` : 'This series is too short, or so long at this spacing that every change would be slow. Choose a mean of each hour or day.'}</p><Config {...{ every, split, tuned, config, change, configure }} steps={steps} unit={unit} /></Workspace>;

  const chosen = tests.find((x) => x.method.id === methodId)!, { method, config: used, train, test } = chosen, reference = tests[0];
  const at = (i: number) => start + i * step, seriesName = t.mode === 'data' ? 'Your readings' : 'What the record shows';
  const leads = [...new Set([Math.ceil(horizon / 4), Math.ceil(horizon / 2), horizon])];
  const best = test.runs ? leads.map((h) => tests.filter((x) => x.test.runs).reduce((a, b) => (b.test.byLead[h - 1].mae < a.test.byLead[h - 1].mae ? b : a)).method.id) : [];
  const sources = archive.sources(station.id).filter((s) => s.metrics.includes(m.key));
  const facts = { application: `RIVERSIGHT ${siteConfig.version}`, station: station.name, code: station.code, measure: m.key, unit: m.unit, data: t.mode === 'data' ? 'imported by the user' : 'simulated', sources: sources.map((s) => ({ name: s.name, source: s.source, nature: s.nature })), seriesStep: formatDuration(step), method: method.label, settings: used, settingsChosen: tuned && chosen.tried ? `best of ${chosen.tried} on the training part` : 'by the user', trainingPart: { from: exportTime(at(first)), to: exportTime(at(cut)) }, testPart: { from: exportTime(at(cut)), to: exportTime(at(last - 1)) }, forecastsTested: test.runs };

  const exportTest = () => downloadText('Forecast test.csv', toCsv(['method', 'lead', 'step', 'mean_absolute_error', 'rmse', 'bias', 'error_p10', 'error_p90', 'unit', 'forecasts', 'data'], tests.flatMap((x) => x.test.byLead.map((l) => [x.method.label, l.lead, formatDuration(step), l.mae, l.rmse, l.bias, l.low, l.high, m.unit, l.count, facts.data]))), 'text/csv');

  return (
    <Workspace title="Forecast lab" data={label}
      toolbar={<>{pickers}<Button disabled={!test.runs} onClick={exportTest}><Download size={15} aria-hidden />Export test</Button></>}>
      <PaneGrid className="-m-4 lg:-m-5">
        <Made {...{ chosen, facts, values, start, step, unit, steps, horizon, window, tuned, sources, seriesName, m, station, methodId }} onMethod={(method) => change({ method })} />
        <PaneGrid className="xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Pane title="Error on the test part" note={`Mean absolute error in ${m.unit}. ${test.runs} forecasts from ${formatSpan(at(cut), at(Math.max(cut, last - 1)))}, which no setting has seen.`} pad={false}>
            {test.runs === 0 || train.runs === 0 ? <p className="type-body p-4 text-ink-2">{test.skipped + train.skipped > 0 ? `${test.skipped + train.skipped} start times were passed over because a reading before them is missing. ` : ''}The range is too short for these settings. Widen it on the timeline, or use fewer past values.</p> : (
              <Table inset caption="Error of each method" columns={[{ label: 'Method' }, ...leads.map((h) => ({ label: `${h}${unit ? ` ${unit}` : ''} ahead`, numeric: true })), { label: 'RMSE', numeric: true }, { label: 'Bias', numeric: true }, { label: 'Against no change' }]}>
                {tests.map(({ method: x, test: e }) => { const end = e.byLead[horizon - 1], k = end ? skill(end.mae, reference.test.byLead[horizon - 1]?.mae ?? NaN) : null; return (
                  <tr key={x.id} className={x.id === methodId ? 'bg-interactive/50' : undefined}><RowHead><button type="button" onClick={() => change({ method: x.id })} className="text-left text-accent underline-offset-2 hover:underline">{x.label}</button></RowHead>
                    {leads.map((h, i) => <Cell key={h} numeric className={best[i] === x.id ? 'font-semibold' : undefined}>{fixed(e.byLead[h - 1]?.mae ?? NaN, m.decimals + 1)}{best[i] === x.id && <span className="type-caption ml-1.5 font-normal text-ok">best</span>}</Cell>)}
                    <Cell numeric>{fixed(end?.rmse ?? NaN, m.decimals + 1)}</Cell><Cell numeric>{fixed(end?.bias ?? NaN, m.decimals + 1)}</Cell>
                    <Cell>{x.id === 'persistence' ? 'The reference' : k === null ? 'Not defined' : <Status tone={k > 0.02 ? 'ok' : k < -0.02 ? 'crit' : 'unavailable'}>{k > 0.02 ? `${(k * 100).toFixed(0)}% smaller` : k < -0.02 ? `${(-k * 100).toFixed(0)}% larger` : 'About the same'}</Status>}</Cell></tr>); })}
              </Table>)}
            <p className="type-caption border-t border-line px-4 py-2 text-ink-2">RMSE, bias and the last column are for {horizon} {steps} ahead. Bias above zero means the forecasts were too low.{test.inside !== null && ` The shaded band was meant to hold 80% of the readings and held ${Math.round(test.inside * 100)}%.`}</p>
          </Pane>
          <Pane title="Error grows with time" note={`${method.label} against no change`}>
            {test.runs > 0 && <><LineKey series={[{ key: 'v', name: method.label, color: SERIES[0] }, { key: 'p', name: 'No change', color: SERIES[1], dashed: true }]} /><LinesChart rows={test.byLead.map((l, i) => ({ x: l.lead, v: Number.isFinite(l.mae) ? l.mae : null, p: reference.test.byLead[i]?.mae ?? null }))} series={[{ key: 'v', name: method.label, color: SERIES[0] }, ...(methodId === 'persistence' ? [] : [{ key: 'p', name: 'No change', color: SERIES[1], dashed: true }])]} unit={m.unit} decimals={m.decimals + 1} xLabel={`Ahead, ${steps}`} yLabel={`Error, ${m.unit}`} height={220} /></>}
          </Pane>
        </PaneGrid>
        <Pane title="Settings" actions={<Button className="h-8" onClick={restore}>Restore starting values</Button>}><Config {...{ every, split, tuned, config, change, configure }} steps={steps} unit={unit} /></Pane>
      </PaneGrid>
    </Workspace>
  );
}

type Test = { method: ForecastMethod; config: ForecastConfig; tried: number; train: Backtest; test: Backtest };
interface MadeProps {
  chosen: Test; facts: Record<string, unknown> & { data: string }; values: number[]; start: number; step: number; unit: string; steps: string; horizon: number; window: number; tuned: boolean; sources: ArchiveSource[]; seriesName: string;
  m: (typeof SENSOR_METRICS)[number]; station: Station; methodId: string; onMethod: (id: string) => void;
}
/** The forecast from where the clock stands. Only this is drawn again when the clock moves. */
function Made({ chosen, facts, values, start, step, unit, steps, horizon, window, tuned, sources, seriesName, m, station, methodId, onMethod }: MadeProps) {
  const cursor = useCursor(), { method, config: used, train, test } = chosen, at = (i: number) => start + i * step, index = (time: number) => Math.min(values.length, Math.max(0, Math.round((time - start) / step)));
  const lo = Math.max(window, method.needs(used));
  const origin = Math.min(values.length - 1, Math.max(lo - 1, index(cursor)));
  const past = values.slice(origin - lo + 1, origin + 1), whole = past.length === lo && past.every(Number.isFinite);
  const predicted = whole ? method.predict(past, used) : [];
  const real = (i: number) => (Number.isFinite(values[i]) ? values[i] : null);
  const before = Math.max(0, origin - Math.max(72, horizon * 2));
  const rows: BandRow[] = [
    ...Array.from({ length: origin - before }, (_, i) => ({ x: at(before + i), band: null, value: null, other: real(before + i) })),
    { x: at(origin), band: whole ? [values[origin], values[origin]] : null, value: whole ? values[origin] : null, other: real(origin) },
    ...Array.from({ length: horizon }, (_, i): BandRow => { const e = train.byLead[i], v = predicted[i]; return { x: at(origin + 1 + i), band: whole && e && Number.isFinite(e.low) ? [v + e.low, v + e.high] : null, value: whole ? v : null, other: real(origin + 1 + i) }; }),
  ];
  const known = predicted.flatMap((v, i) => (Number.isFinite(values[origin + 1 + i]) ? [Math.abs(v - values[origin + 1 + i])] : []));
  const beyond = origin + horizon >= values.length;
  const exportForecast = (json: boolean) => {
    const list = predicted.map((v, i) => { const e = train.byLead[i]; return { time: exportTime(at(origin + 1 + i)), lead: i + 1, forecast: v, low: e ? v + e.low : null, high: e ? v + e.high : null, actual: real(origin + 1 + i) }; });
    if (json) return downloadText('Forecast.json', JSON.stringify({ ...facts, madeAt: exportTime(at(origin)), warning: 'Exploratory statistics. Not a flood or navigation warning.', forecast: list, testErrors: test.byLead }, null, 1), 'application/json');
    downloadText('Forecast.csv', toCsv(['time', 'lead', 'forecast', 'low', 'high', 'actual', 'unit', 'method', 'made_at', 'data'], list.map((x) => [x.time, x.lead, x.forecast, x.low ?? '', x.high ?? '', x.actual ?? '', m.unit, method.label, exportTime(at(origin)), facts.data])), 'text/csv');
  };
  return (
    <>
        <Pane title={`${m.label}, ${horizon} ${steps} from ${formatMoment(at(origin))}`} note={`${station.name}.${beyond ? ' Part of this lies after the last reading, so nothing can check it yet.' : ''}`}
          actions={<><ToggleGroup label="Method" options={FORECAST_METHODS.map((x) => ({ value: x.id, label: x.label }))} selected={[methodId]} onToggle={onMethod} />
            <Button className="h-8" disabled={!whole} onClick={() => exportForecast(false)}><Download size={14} aria-hidden />Forecast CSV</Button><Button className="h-8" disabled={!whole} onClick={() => exportForecast(true)}>JSON</Button></>}>
          <LineKey series={[{ key: 'a', name: 'Forecast', color: SERIES[0] }, { key: 'b', name: seriesName, color: SERIES[1], dashed: true }]} />
          <BandChart rows={rows} bandName="8 in 10 training errors" valueName="Forecast" otherName="Readings" unit={m.unit} decimals={m.decimals} xFormat={formatMoment} tickFormat={(x) => axisLabel(x, rows[0].x, rows[rows.length - 1].x)} xTicks={axisTicks(rows[0].x, rows[rows.length - 1].x)} vLine={at(origin)} height={290} />
          {!whole && <p role="alert" className="type-body text-ink">No forecast from here: a reading is missing in the {lo} values before it. Move the start.</p>}
          <div className="mt-2 max-w-xl"><RangeField label="Forecast made after value number" unit="" min={lo} max={values.length} step={1} value={origin + 1} onChange={(n) => telemetryStore.seek(at(n - 1))} /></div>
        </Pane>
      <Inspector title={method.label} subtitle={method.about(used)}>
        <InspectorSection title="This forecast"><PropertyList items={[['Made after', formatMoment(at(origin))], [`At ${horizon} ${unit || 'steps'}`, whole ? fixed(predicted[horizon - 1], m.decimals) : '–', m.unit], ['Mean error so far', known.length ? fixed(known.reduce((a, b) => a + b, 0) / known.length, m.decimals + 1) : 'Unknown', m.unit], ['Training forecasts', train.runs], ['Test forecasts', test.runs], ...(test.skipped + train.skipped ? [['Passed over, gaps', test.skipped + train.skipped] as [string, number]] : [])]} />
          {tuned && chosen.tried > 0 && <p className="type-caption mt-2 text-ink-2">Constants are the best of {chosen.tried} combinations on the training part.</p>}</InspectorSection>
        {sources.length > 0 && <InspectorSection title="Data"><ul className="type-caption space-y-1 text-ink-2">{sources.map((s) => <li key={s.datasetId}><strong className="font-semibold text-ink">{s.name}</strong>. {NATURES[s.nature]}. {s.source}</li>)}</ul></InspectorSection>}
        <InspectorSection title="How it is tested"><p className="type-caption text-ink-2">The chosen range is cut in two by time. Constants and the band come from the earlier part. Forecasts are then repeated through the later part, each seeing only the values before it, and compared with what followed.</p></InspectorSection>
        <InspectorSection title="Not a warning"><p className="type-caption text-ink-2">These are exploratory statistics with no river physics. Do not use them for flood or navigation decisions.</p></InspectorSection>
      </Inspector>
    </>
  );
}

function Config({ every, split, tuned, config: c, change, configure, steps, unit }: Pick<ForecastSetup, 'every' | 'split' | 'tuned' | 'config'> & { change: (c: Partial<ForecastSetup>) => void; configure: (c: Partial<ForecastConfig>) => void; steps: string; unit: string }) {
  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2 2xl:grid-cols-4">
      <div className="space-y-4">
        <SelectField label="Series to forecast" value={every} onChange={(e) => change({ every: e.target.value as ForecastSetup['every'] })}><option value="reading">Every reading, evenly spaced</option><option value="hour">Mean of each hour</option><option value="day">Mean of each day</option></SelectField>
        <RangeField label="Training share of the range" unit="%" min={30} max={80} step={5} value={Math.round(split * 100)} onChange={(v) => change({ split: v / 100 })} />
      </div>
      <div className="space-y-4">
        <RangeField label={`Ahead, ${steps}`} unit={unit} min={1} max={120} step={1} value={c.horizon} onChange={(horizon) => configure({ horizon })} />
        <RangeField label="Past values used" unit="" min={12} max={400} step={1} value={c.window} onChange={(window) => configure({ window })} />
      </div>
      <div className="space-y-4">
        <RangeField label="Damped trend: level" unit="" min={0.05} max={1} step={0.05} value={c.holt.level} onChange={(level) => configure({ holt: { ...c.holt, level } })} />
        <RangeField label="Damped trend: trend" unit="" min={0} max={1} step={0.05} value={c.holt.trend} onChange={(trend) => configure({ holt: { ...c.holt, trend } })} />
        <RangeField label="Damped trend: damping" unit="" min={0.5} max={1} step={0.01} value={c.holt.damping} onChange={(damping) => configure({ holt: { ...c.holt, damping } })} />
      </div>
      <div className="space-y-4">
        <RangeField label="Autoregression: past changes" unit="" min={1} max={6} step={1} value={c.order} onChange={(order) => configure({ order })} />
        <RangeField label="Cycle length, values" unit="" min={2} max={400} step={1} value={c.season} onChange={(season) => configure({ season })} />
        <label className="type-body flex items-start gap-2 text-ink"><input type="checkbox" checked={tuned} onChange={(e) => change({ tuned: e.target.checked })} className="mt-1 size-4 accent-(--rs-accent)" /><span>Choose constants on the training part<span className="type-caption block text-ink-2">Replaces the damped trend and autoregression values with the best ones found there.</span></span></label>
      </div>
    </div>
  );
}
