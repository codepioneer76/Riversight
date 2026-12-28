'use client';
import { useMemo, useRef, useState } from 'react';
import { Archive, ArchiveRestore, Copy, Download, Play, Trash2, Upload } from 'lucide-react';
import LinesChart, { LineKey, type Row } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import { TextArea, TextField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import RangeField from '@/components/ui/RangeField';
import Split from '@/components/ui/Split';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { siteConfig } from '@/config/siteConfig';
import { MAX_SCENARIOS, SCENARIO_FORMAT, importRiverScenarios, setRiverScenarios, useRiverScenarios, type RiverScenario } from '@/data/scenarioStore';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useTelemetryFrame } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS } from '@/lib/constants';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText } from '@/lib/download';
import { formatRecordTime } from '@/lib/formatters';
import { RECORD_DAYS, RECORD_END, SHAPE_FIELDS, dayLabel, dayTicks, recordFor, type RecordShape } from '@/lib/simulation/record';
import { Inspector, InspectorSection } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { useWorkspace } from '@/workspace/workspaceStore';
import { indicators } from './indicators';
import OwnDataScenarios from './OwnDataScenarios';
import ScenarioSensitivity from './ScenarioSensitivity';

const PICK = 'type-td max-w-52 h-9 rounded-control border border-line-strong bg-canvas px-2 text-ink';
const FIELDS = Object.keys(SHAPE_FIELDS) as Array<keyof RecordShape>;

export default function ScenarioLab({ tabs }: { tabs?: React.ReactNode }) {
  const t = useTelemetryFrame();
  const { stationId, update } = useWorkspace();
  const everything = useRiverScenarios();
  const [away, setAway] = useState(false), [message, setMessage] = useState(''), file = useRef<HTMLInputElement>(null);
  // Archived ones are hidden, but one in use stays visible so that it can be recognised.
  const all = everything.filter((s) => away || !s.archived || s.id === t.scenarioId), hidden = everything.filter((s) => s.archived).length;
  const [selectedId, setSelectedId] = useState(all.some((s) => s.id === t.scenarioId) ? t.scenarioId : 'larger');
  const [comparedIds, setCompared] = useState<string[]>(['drawn', 'larger', 'dry']);
  const selected = all.find((s) => s.id === selectedId) ?? all[0];
  // Colours follow the order in which scenarios were chosen, and stay while they are shown.
  const compared = comparedIds.map((id) => all.find((s) => s.id === id)).filter((s): s is RiverScenario => s !== undefined);
  // Scenarios redraw the synthetic record, so only its own stations can show them, whatever is on screen elsewhere.
  const demo = t.allStations.filter((s) => !s.own), station = demo.find((s) => s.id === stationId) ?? demo[0];
  const m = SENSOR_METRICS.find((x) => x.key === t.metric)!;
  const own = everything.filter((s) => !s.builtIn);

  const toggle = (id: string) => setCompared((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id].slice(-3)));
  const copy = (s: RiverScenario) => { const id = crypto.randomUUID(); setRiverScenarios((l) => [...l, { id, name: `${s.name} copy`.slice(0, 80), shape: s.shape, createdAt: new Date().toISOString(), ...(s.notes && { notes: s.notes }) }]); setSelectedId(id); setCompared((l) => [...l, id].slice(-3)); };
  const change = (c: Partial<RiverScenario>) => {
    setRiverScenarios((l) => l.map((s) => (s.id === selected.id ? { ...s, ...c } : s)));
    if (c.shape && t.scenarioId === selected.id) telemetryStore.setScenario(selected.id, c.shape);
  };
  const exportAll = () => downloadText('River scenarios.json', JSON.stringify({ format: SCENARIO_FORMAT, application: siteConfig.version, note: 'Multipliers for the synthetic record in RIVERSIGHT. They describe no real river.', scenarios: compared.length ? compared : [selected] }, null, 1), 'application/json');
  const importFile = async (f: File | undefined) => {
    if (!f) return;
    const r = f.size > 1_000_000 ? { ok: false as const, error: 'The file is too large.' } : importRiverScenarios(await f.text());
    if (!r.ok) return setMessage(r.error);
    const room = MAX_SCENARIOS - own.length, list = r.list.slice(0, room);
    if (list.length) { setRiverScenarios((l) => [...l, ...list]); setSelectedId(list[0].id); }
    setMessage(`${list.length} added.${r.list.length > list.length ? ` There was no room for ${r.list.length - list.length} more.` : ''}`);
  };
  // Text, so that the long calculations below run again only when a compared scenario really changes.
  const mark = `${JSON.stringify(compared.map((s) => ({ id: s.id, shape: s.shape })))}`, stationKey = `${station.id}`;
  const rows = useMemo((): Row[] => {
    const compared = JSON.parse(mark) as Array<Pick<RiverScenario, 'id' | 'shape'>>, series = compared.map((s) => recordFor(stationKey, s.shape));
    return Array.from({ length: (RECORD_DAYS * 24) / 6 + 1 }, (_, i) => { const at = i * 6; return { x: at * 3_600_000, ...Object.fromEntries(compared.map((s, k) => [s.id, series[k][at][m.key]])) }; });
  }, [mark, stationKey, m.key]);
  const figures = useMemo(() => (JSON.parse(mark) as RiverScenario[]).map((s) => indicators(stationKey, s.shape)), [mark, stationKey]);
  const lines = compared.map((s, i) => ({ key: s.id, name: s.name, color: SERIES[i] }));
  const { from, to } = t;

  return (
    <Workspace fill title="Scenarios" data={{ kind: 'simulated', text: 'What if the synthetic record were drawn differently? This changes curves, not river physics.' }}
      toolbar={<>
        {tabs}
        <select aria-label="Station" value={station.id} onChange={(e) => update({ stationId: e.target.value })} className={PICK}>{demo.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <select aria-label="Measure" value={m.key} onChange={(e) => telemetryStore.setMetric(e.target.value as ThresholdMetric)} className={PICK}>{SENSOR_METRICS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select>
        <Button onClick={() => file.current?.click()}><Upload size={15} aria-hidden />Import</Button><input ref={file} type="file" accept=".json,application/json" hidden aria-label="Scenario file" onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ''; }} />
        <Button onClick={exportAll} title="The scenarios being compared"><Download size={15} aria-hidden />Export</Button></>}>
      <Split id="scenario-list" label="Width of the scenario list" axis="x" sized="before" initial={300} min={220} max={480}
        before={
          <div className="flex-1 overflow-y-auto bg-chrome">
            {message && <p role="status" className="type-meta border-b border-line bg-interactive px-4 py-2 text-ink">{message}</p>}
            <ul className="divide-y divide-line border-b border-line">{all.map((s) => { const k = comparedIds.indexOf(s.id); return (
              <li key={s.id} className={cn('flex items-center gap-3 border-l-2 pl-3.5 pr-2', s.id === selected.id ? 'border-accent bg-interactive' : 'border-transparent hover:bg-interactive/60')}>
                <input type="checkbox" aria-label={`Compare ${s.name}`} title="Show in the comparison" checked={k >= 0} onChange={() => toggle(s.id)} className="size-4 shrink-0 accent-(--rs-accent)" />
                <button type="button" aria-pressed={s.id === selected.id} onClick={() => setSelectedId(s.id)} className="min-w-0 flex-1 py-2.5 text-left -outline-offset-2"><span className="type-td block truncate font-medium text-ink">{s.name}</span><span className="type-caption block text-ink-2">{s.builtIn ? 'Built in' : s.archived ? 'Archived' : 'Yours'}{t.scenarioId === s.id && ', in use'}</span></button>
                {k >= 0 && <span aria-hidden className="mr-2 h-[3px] w-5" style={{ background: SERIES[k] }} />}
              </li>); })}</ul>
            {hidden > 0 && <label className="type-caption flex items-center gap-2 border-b border-line px-4 py-2 text-ink-2"><input type="checkbox" checked={away} onChange={(e) => setAway(e.target.checked)} className="size-4 accent-(--rs-accent)" />Show {hidden} archived</label>}
            <div className="space-y-4 p-4">
              {selected.builtIn ? <h2 className="type-panel text-ink">{selected.name}</h2> : <TextField label="Name" maxLength={80} value={selected.name} onChange={(e) => change({ name: e.target.value })} error={selected.name.trim() ? undefined : 'Enter a name, or the scenario will not be kept.'} />}
              <fieldset disabled={selected.builtIn} className={cn('space-y-3.5', selected.builtIn && 'opacity-70')}>{FIELDS.map((f) => <RangeField key={f} {...SHAPE_FIELDS[f]} value={selected.shape[f]} onChange={(v) => change({ shape: { ...selected.shape, [f]: v } })} />)}</fieldset>
              {!selected.builtIn && <TextArea label="Notes" rows={2} maxLength={2000} value={selected.notes ?? ''} onChange={(e) => change({ notes: e.target.value })} className="[&_textarea]:min-h-16" />}
              {selected.builtIn && <p className="type-caption text-ink-2">Built-in scenarios cannot be changed. Make a copy to edit it.</p>}
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" disabled={t.scenarioId === selected.id && t.mode === 'record'} onClick={() => { telemetryStore.setMode('record'); telemetryStore.setScenario(selected.id, selected.shape); }}><Play size={15} aria-hidden />Use everywhere</Button>
                <Button disabled={own.length >= MAX_SCENARIOS} onClick={() => copy(selected)}><Copy size={15} aria-hidden />Copy</Button>
                {!selected.builtIn && <Button onClick={() => change({ archived: !selected.archived })}>{selected.archived ? <><ArchiveRestore size={15} aria-hidden />Bring back</> : <><Archive size={15} aria-hidden />Archive</>}</Button>}
                {!selected.builtIn && <Button variant="danger" onClick={() => { if (t.scenarioId === selected.id) telemetryStore.setScenario('drawn', all[0].shape); setRiverScenarios((l) => l.filter((s) => s.id !== selected.id)); setSelectedId('drawn'); }}><Trash2 size={15} aria-hidden />Delete</Button>}
              </div>
            </div>
          </div>
        }
        after={
          <div className="flex-1 overflow-y-auto"><PaneGrid>
            {compared.length === 0 ? <Pane title="Comparison"><p className="type-body text-ink-2">Tick up to three scenarios to compare them.</p></Pane> : <>
              <Pane title={`${m.label} at ${station.name.replace(' Station', '')}`} note={`${m.unit}, whole record`}>
                <LineKey series={lines} />
                <LinesChart rows={rows} series={lines} unit={m.unit} decimals={m.decimals} xFormat={formatRecordTime} tickFormat={dayLabel} xTicks={dayTicks(0, RECORD_END)} hLines={[{ y: DEMO_THRESHOLDS[m.key].warning, label: `Demonstration warning ${DEMO_THRESHOLDS[m.key].warning}` }]} height={270} onPick={(x) => { telemetryStore.setMode('record'); telemetryStore.seek(x); }} />
              </Pane>
              <Pane title="Chosen range, closer" note={`${formatRecordTime(from)} to ${formatRecordTime(to)}`}><LinesChart rows={rows.filter((r) => r.x >= from && r.x <= to)} series={lines} unit={m.unit} decimals={m.decimals} xFormat={formatRecordTime} tickFormat={dayLabel} xTicks={dayTicks(from, to)} clock={t.mode === 'record'} height={210} /></Pane>
              <Pane title="Side by side" note={`${station.name}. Differences are from ${compared[0].name}.`} pad={false} actions={<Button className="h-8" onClick={() => downloadText('Scenario comparison.csv', toCsv(['indicator', 'unit', ...compared.map((s) => s.name)], figures[0].map((x, i) => [x.label, x.unit, ...figures.map((g) => g[i].value)])), 'text/csv')}>Export</Button>}>
                <Table inset caption="Scenario indicators" columns={[{ label: 'Indicator' }, ...compared.map((s) => ({ label: s.name, numeric: true }))]}>
                  {figures[0].map((x, i) => <tr key={x.id}><RowHead className="py-2">{x.label}{x.unit && <span className="type-unit ml-1.5 font-normal text-ink-2">{x.unit}</span>}</RowHead>{figures.map((g, k) => { const d = g[i].value - x.value; return <Cell key={compared[k].id} numeric className="py-2">{g[i].value.toLocaleString('en-IN', { minimumFractionDigits: x.decimals, maximumFractionDigits: x.decimals })}{k > 0 && Math.abs(d) >= 0.5 * 10 ** -x.decimals && <span className="type-caption ml-2 inline-block min-w-14 text-ink-2">{d > 0 ? '+' : '−'}{Math.abs(d).toLocaleString('en-IN', { maximumFractionDigits: x.decimals })}</span>}</Cell>; })}</tr>)}
                </Table>
              </Pane></>}
            <OwnDataScenarios />
            <ScenarioSensitivity stationId={station.id} stationName={station.name} scenario={selected} />
          </PaneGrid></div>
        } />
      <Inspector title="What a scenario changes">
        <InspectorSection><dl className="type-caption space-y-3 text-ink-2">
          <div><dt className="font-semibold text-ink">Flood size</dt><dd>Scales every flood wave: level, discharge, velocity, rain and the sediment it carries.</dd></div>
          <div><dt className="font-semibold text-ink">Sediment supply</dt><dd>Scales concentration and turbidity only.</dd></div>
          <div><dt className="font-semibold text-ink">Dry spell depth</dt><dd>Scales the low water around day 80.</dd></div>
          <div><dt className="font-semibold text-ink">Flood arrival</dt><dd>Moves the floods earlier or later.</dd></div></dl></InspectorSection>
        <InspectorSection title="Use everywhere"><p className="type-caption text-ink-2">Applies the scenario to the whole application. The map, events, history, forecasts and reports then all describe it.</p></InspectorSection>
        <InspectorSection title="Not a river model"><p className="type-caption text-ink-2">Doubling “flood size” doubles a drawn curve. It does not answer what a larger flood would do in the Ganga. That needs a calibrated hydraulic model and survey data.</p></InspectorSection>
      </Inspector>
    </Workspace>
  );
}
