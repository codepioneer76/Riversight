'use client';
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import BandChart, { type BandRow } from '@/components/charts/BandChart';
import LinesChart, { LineKey } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import RangeField from '@/components/ui/RangeField';
import Status from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useTelemetryState } from '@/hooks/useTelemetry';
import { FORECAST_METHODS, backtest, skill } from '@/lib/analysis/forecast';
import { SENSOR_METRICS } from '@/lib/constants';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { formatRecordTime } from '@/lib/formatters';
import { HOUR, dayLabel, dayTicks, recordFor } from '@/lib/simulation/record';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';

const DATA = { kind: 'simulated', text: 'Simple statistics tested on the synthetic record. No trained model, and no forecast for any river.' } as const;
const PICK = 'type-td max-w-52 h-9 rounded-control border border-line-strong bg-canvas px-2 text-ink';

export default function ForecastLab() {
  const t = useTelemetryState();
  const { stationId, update } = useWorkspace();
  const [methodId, setMethodId] = useState('holt');
  const [horizon, setHorizon] = useState(24);
  const [window, setWindow] = useState(72);
  const m = SENSOR_METRICS.find((x) => x.key === t.metric)!;
  const usable = t.stations.filter((s) => s.status === 'active' && s.sensors.includes(m.key));
  const station = usable.find((s) => s.id === stationId) ?? usable[0];
  const usedId = `${station?.id ?? ''}`, metric = t.metric, shape = t.shape;
  const values = useMemo(() => (usedId ? recordFor(usedId, shape).map((r) => r[metric]) : []), [usedId, shape, metric]);
  const method = FORECAST_METHODS.find((x) => x.id === methodId)!;
  const first = t.from / HOUR, last = t.to / HOUR;
  // The test covers the chosen range and starts after the first full window.
  const tests = useMemo(() => FORECAST_METHODS.map((x) => ({ method: x, test: backtest(x, values.slice(first, last + 1), { window, horizon, every: 3 }) })), [values, first, last, window, horizon]);
  if (!station) return <Workspace title="Forecast lab" data={DATA}><p className="type-body text-ink-2">No reporting station has a sensor for {m.label.toLowerCase()}. Choose another measure in the timeline.</p></Workspace>;

  const origin = Math.min(values.length - 2, Math.max(window, Math.round(t.cursor / HOUR)));
  const chosen = tests.find((x) => x.method.id === methodId)!.test, reference = tests[0].test;
  const predicted = method.predict(values.slice(origin - window + 1, origin + 1), horizon);
  const rows: BandRow[] = [
    ...values.slice(Math.max(0, origin - 72), origin).map((v, i) => ({ x: (Math.max(0, origin - 72) + i) * HOUR, band: null, value: null, other: v })),
    { x: origin * HOUR, band: [values[origin], values[origin]], value: values[origin], other: values[origin] },
    ...predicted.map((v, i): BandRow => { const e = chosen.byLead[i]; return { x: (origin + 1 + i) * HOUR, band: e ? [v + e.low, v + e.high] : null, value: v, other: values[origin + 1 + i] ?? null }; }),
  ];
  const leads = [...new Set([6, 12, horizon].filter((h) => h <= horizon))];
  const errors = predicted.flatMap((v, i) => (values[origin + 1 + i] === undefined ? [] : [Math.abs(v - values[origin + 1 + i])]));
  const best = chosen.runs ? leads.map((h) => tests.reduce((a, b) => (b.test.byLead[h - 1].mae < a.test.byLead[h - 1].mae ? b : a)).method.id) : [];

  return (
    <Workspace title="Forecast lab" data={DATA}
      toolbar={<>
        <select aria-label="Station" value={station.id} onChange={(e) => update({ stationId: e.target.value })} className={PICK}>{usable.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <select aria-label="Measure" value={m.key} onChange={(e) => telemetryStore.setMetric(e.target.value as ThresholdMetric)} className={PICK}>{SENSOR_METRICS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select>
        <Button disabled={!chosen.runs} onClick={() => downloadText('Forecast test.csv', toCsv(['method', 'lead_hours', 'mean_absolute_error', 'rmse', 'error_p10', 'error_p90', 'unit', 'forecasts', 'note'], tests.flatMap((x) => x.test.byLead.map((l) => [x.method.label, l.lead, l.mae, l.rmse, l.low, l.high, m.unit, x.test.runs, 'synthetic record']))), 'text/csv')}><Download size={15} aria-hidden />Export test</Button></>}>
      <PaneGrid className="-m-4 lg:-m-5">
        <Pane title={`${m.label}, ${horizon} hours from ${formatRecordTime(origin * HOUR)}`} note={station.name}
          actions={<ToggleGroup label="Method" options={FORECAST_METHODS.map((x) => ({ value: x.id, label: x.label }))} selected={[methodId]} onToggle={setMethodId} />}>
          <LineKey series={[{ key: 'a', name: 'Forecast', color: SERIES[0] }, { key: 'b', name: 'What the record shows', color: SERIES[1], dashed: true }]} />
          <BandChart rows={rows} bandName="8 in 10 past errors" valueName="Forecast" otherName="Record" unit={m.unit} decimals={m.decimals} xFormat={formatRecordTime} tickFormat={dayLabel} xTicks={dayTicks(rows[0].x, rows[rows.length - 1].x)} vLine={origin * HOUR} height={300} />
          <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-3">
            <RangeField label="Forecast made at, hour of the record" unit="h" min={window} max={values.length - 2} step={1} value={origin} onChange={(h) => telemetryStore.seek(h * HOUR)} />
            <RangeField label="How far ahead" unit="h" min={6} max={72} step={1} value={horizon} onChange={setHorizon} />
            <RangeField label="Past hours used" unit="h" min={24} max={240} step={6} value={window} onChange={setWindow} />
          </div>
        </Pane>
        <PaneGrid className="xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Pane title="Which method does best here?" note={`Mean absolute error in ${m.unit}, over ${chosen.runs} past forecasts. The last column compares the error at ${horizon} h.`} pad={false}>
            {chosen.runs === 0 ? <p className="type-body p-4 text-ink-2">The range is too short for this window and horizon. Widen it on the timeline.</p> : (
              <Table inset caption="Error of each method" columns={[{ label: 'Method' }, ...leads.map((h) => ({ label: `${h} h ahead`, numeric: true })), { label: 'Against no change' }]}>
                {tests.map(({ method: x, test }) => { const k = skill(test.byLead[horizon - 1].mae, reference.byLead[horizon - 1].mae); return (
                  <tr key={x.id} className={x.id === methodId ? 'bg-interactive/50' : undefined}><RowHead><button type="button" onClick={() => setMethodId(x.id)} className="text-left text-accent underline-offset-2 hover:underline">{x.label}</button></RowHead>
                    {leads.map((h, i) => <Cell key={h} numeric className={best[i] === x.id ? 'font-semibold' : undefined}>{test.byLead[h - 1].mae.toFixed(m.decimals + 1)}{best[i] === x.id && <span className="type-caption ml-1.5 font-normal text-ok">best</span>}</Cell>)}
                    <Cell>{x.id === 'persistence' ? 'The reference' : k === null ? 'Not defined' : <Status tone={k > 0.02 ? 'ok' : k < -0.02 ? 'crit' : 'unavailable'}>{k > 0.02 ? `${(k * 100).toFixed(0)}% smaller` : k < -0.02 ? `${(-k * 100).toFixed(0)}% larger` : 'About the same'}</Status>}</Cell></tr>); })}
              </Table>)}
          </Pane>
          <Pane title="Error grows with time" note={`${method.label} against no change`}>
            {chosen.runs > 0 && <><LineKey series={[{ key: 'v', name: method.label, color: SERIES[0] }, { key: 'p', name: 'No change', color: SERIES[1], dashed: true }]} /><LinesChart rows={chosen.byLead.map((l, i) => ({ x: l.lead, v: l.mae, p: reference.byLead[i].mae }))} series={[{ key: 'v', name: method.label, color: SERIES[0] }, ...(methodId === 'persistence' ? [] : [{ key: 'p', name: 'No change', color: SERIES[1], dashed: true }])]} unit={m.unit} decimals={m.decimals + 1} xLabel="Hours ahead" yLabel={`Error, ${m.unit}`} height={220} /></>}
          </Pane>
        </PaneGrid>
      </PaneGrid>
      <Inspector title={method.label} subtitle={method.about}>
        <InspectorSection title="This forecast"><PropertyList items={[[`Forecast at ${horizon} h`, predicted[horizon - 1].toFixed(m.decimals), m.unit], ['Mean error so far', errors.length ? (errors.reduce((a, b) => a + b, 0) / errors.length).toFixed(m.decimals + 1) : 'Unknown', m.unit]]} /></InspectorSection>
        <InspectorSection title="How it is tested"><p className="type-caption text-ink-2">The method is run from every third hour of the chosen range, each time with only the values before that hour. The band holds the middle 8 in 10 of those errors. It is wide or narrow because of what happened in this range, not because of any theory.</p></InspectorSection>
        <InspectorSection title="Why not a trained model?"><p className="type-caption text-ink-2">There is no field data to train one on. A model trained on this record would only learn how the record was drawn. When real observations are available, it can be added here and must beat the methods above.</p></InspectorSection>
      </Inspector>
    </Workspace>
  );
}
