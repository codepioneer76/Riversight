'use client';
import { useEffect, useMemo, useState } from 'react';
import { Download, Pause, Play, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import LinesChart, { LineKey } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import RangeField from '@/components/ui/RangeField';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { useDatasets } from '@/data/datasetStore';
import { mockPressureData } from '@/data/mockPressure';
import { SKETCH, usePressure } from '@/data/pressureStore';
import { toCsv } from '@/lib/datasets/csv';
import { NATURES } from '@/lib/datasets/dataset';
import { downloadText } from '@/lib/download';
import { exportTime, formatDuration } from '@/lib/formatters';
import { findCrossings, findPulses, limitOf, trailingMean, type PressureLimit } from '@/lib/pressure/analysis';
import { toNumber } from '@/lib/river-training';
import { gaps, usualStep } from '@/lib/series/archive';
import { thin } from '@/lib/simulation/record';
import { summarise } from '@/lib/stats';
import { axisLabel, axisTicks, formatMoment } from '@/lib/timeAxis';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';

const SKETCH_POINTS = mockPressureData.map((p) => ({ t: p.t, v: p.pressure }));
const NONE: typeof SKETCH_POINTS = [];
const show = (v: number) => (Number.isFinite(v) ? String(Number(v.toPrecision(4))) : '–');

/** Pulses, limits and playback of one pressure series: the stored sketch, or a column the user imported. */
export default function PressureWorkspace() {
  const { source, setup, choose, change, restore } = usePressure(), datasets = useDatasets('time-series');
  const [step, setStep] = useState<number | null>(null), [playing, setPlaying] = useState(false);
  const cut = source.lastIndexOf(':'), dataset = datasets.find((d) => d.id === source.slice(0, cut)), column = Number(source.slice(cut + 1)), sketch = !dataset;
  const points = useMemo(() => (dataset ? dataset.rows.flatMap((r) => (Number.isFinite(r[column]) ? [{ t: r[0], v: r[column] }] : [])) : SKETCH_POINTS), [dataset, column]);
  const unit = sketch ? 'm' : dataset.fields[column - 1]?.unit || 'unit not stated', every = useMemo(() => (sketch ? 1 : usualStep(points.map((p) => p.t))), [sketch, points]);
  const when = (t: number) => (sketch ? `Step ${t}` : formatMoment(t)), length = (ms: number) => (sketch ? `${ms} steps` : formatDuration(ms));
  const base = toNumber(setup.baseline), limits = setup.limits.flatMap((l): PressureLimit[] => { const value = toNumber(l.value); return Number.isNaN(value) ? [] : [{ name: l.name.trim() || 'Limit', value }]; });
  const last = points.length - 1, at = step === null ? last : Math.min(step, last);
  const pulses = useMemo(() => (Number.isNaN(base) ? null : findPulses(points, base, sketch ? Infinity : 3 * every)), [points, base, every, sketch]);
  const crossings = findCrossings(points, limits);
  const mean = useMemo(() => trailingMean(points, setup.mean), [points, setup.mean]);
  const seen = at < last ? points.slice(0, at + 1) : points, stats = summarise(seen.map((p) => p.v)), now = points[at] ?? null;
  const rows = useMemo(() => { const g = points.map((p, i) => ({ x: p.t, v: i <= at ? p.v : null, mean: i <= at ? mean[i] : null })); return thin(g, 600); }, [points, mean, at]);
  const holes = useMemo(() => (sketch ? [] : gaps(points, every)), [sketch, points, every]);

  useEffect(() => {
    if (!playing) return;
    const jump = Math.max(1, Math.round(last / 200)), id = setInterval(() => setStep((s) => { const next = (s ?? 0) + jump; if (next >= last) { setPlaying(false); return null; } return next; }), 120);
    return () => clearInterval(id);
  }, [playing, last]);
  const play = () => { if (!playing && step === null) setStep(0); setPlaying(!playing); };
  const pick = (id: string) => { choose(id); setStep(null); setPlaying(false); };
  const series = [{ key: 'v', name: sketch ? 'Head' : dataset.columns[column], color: SERIES[0] }, { key: 'mean', name: `Mean of last ${setup.mean} readings`, color: SERIES[1], dashed: true }];
  const rateUnit = sketch ? `${unit} per step` : `${unit} per hour`, rate = (v: number) => show(sketch ? v : v * 3_600_000);
  const visible = (pulses ?? NONE as never[]).filter((p) => p.start <= (now?.t ?? 0)), passed = crossings.filter((c) => c.t <= (now?.t ?? 0));

  return (
    <Workspace title="Pressure analysis"
      data={sketch ? { kind: 'simulated', text: '101 stored values from a sketch of pressure in a closed pipeline. Not river data, and its limits have no cited source.' } : { kind: 'imported', text: `“${dataset.name}”, ${NATURES[dataset.nature].toLowerCase()}. Source: ${dataset.source}. Not checked by RIVERSIGHT.` }}
      toolbar={<>
        <label className="type-metric flex items-center gap-2 text-ink-2">Series<select value={sketch ? SKETCH : source} onChange={(e) => pick(e.target.value)} className="type-td h-9 max-w-72 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value={SKETCH}>Stored sketch</option>{datasets.map((d) => <optgroup key={d.id} label={d.name}>{d.columns.slice(1).map((c, i) => <option key={c} value={`${d.id}:${i + 1}`}>{c}{d.fields[i]?.unit ? `, ${d.fields[i].unit}` : ''}</option>)}</optgroup>)}</select></label>
        <Button onClick={play}>{playing ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}{playing ? 'Pause' : 'Play'}</Button>
        <Button disabled={step === null} onClick={() => { setStep(null); setPlaying(false); }}><RotateCcw size={15} aria-hidden />Show all</Button>
        <Button disabled={!pulses?.length} onClick={() => downloadText('Pressure pulses.csv', toCsv(['start', 'end', 'peak_at', 'peak', 'unit', 'readings', 'steepest_rise', 'steepest_fall', 'rate_unit', 'cut_off', 'data'], pulses!.map((p) => [sketch ? p.start : exportTime(p.start), sketch ? p.end : exportTime(p.end), sketch ? p.peakAt : exportTime(p.peakAt), p.peak, unit, p.readings, Number(rate(p.steepestRise)), Number(rate(p.steepestFall)), rateUnit, p.cut ? 'yes' : 'no', sketch ? 'simulated' : 'imported by the user'])), 'text/csv')}><Download size={15} aria-hidden />Pulses</Button></>}>
      <PaneGrid className="-m-4 lg:-m-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Pane title={sketch ? 'Pressure head' : dataset.columns[column]} note={`${unit}${at < last && now ? `, up to ${when(now.t)}` : ''}`}>
          {points.length < 2 ? <p className="type-body text-ink-2">This column has fewer than two readings.</p> : <>
            <LineKey series={series} />
            <LinesChart rows={rows} series={series} unit={sketch ? 'm' : dataset.fields[column - 1]?.unit ?? ''} breaks gaps={holes} xDomain={[points[0].t, points[last].t]} xTicks={sketch ? [0, 20, 40, 60, 80, 100] : axisTicks(points[0].t, points[last].t)} xFormat={when} tickFormat={(t) => (sketch ? String(t) : axisLabel(t, points[0].t, points[last].t))} xLabel={sketch ? 'Step' : undefined} hLines={[...(Number.isNaN(base) ? [] : [{ y: base, label: `Baseline ${base}` }]), ...limits.map((l) => ({ y: l.value, label: `${l.name} ${l.value}` }))]} onPick={(t) => { setPlaying(false); setStep(points.findIndex((p) => p.t >= t)); }} height={330} />
            <RangeField className="mt-2 max-w-xl" label="Shown up to reading number" unit="" min={1} max={points.length} step={1} value={at + 1} onChange={(n) => { setPlaying(false); setStep(n >= points.length ? null : n - 1); }} /></>}
        </Pane>
        <Pane title="Baseline and limits" actions={<Button className="h-8" onClick={restore}>{sketch ? 'Restore' : 'Clear'}</Button>}>
          <div className="space-y-3">
            <TextField label={`Baseline, ${unit}. A pulse is anything above it`} inputMode="decimal" value={setup.baseline} onChange={(e) => change({ baseline: e.target.value })} error={setup.baseline.trim() && Number.isNaN(base) ? 'Enter a number.' : undefined} />
            {!sketch && Number.isNaN(base) && stats && <p className="type-caption text-ink-2">Enter one to find pulses. The middle value of this series is {show(stats.median)}, which may help you choose.</p>}
            {setup.limits.map((l, i) => { const set = (c: Partial<typeof l>) => change({ limits: setup.limits.map((x, k) => (k === i ? { ...x, ...c } : x)) }); return <div key={i} className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2"><TextField label={`Name ${i + 1}`} maxLength={40} value={l.name} onChange={(e) => set({ name: e.target.value })} /><TextField label="Value" inputMode="decimal" value={l.value} onChange={(e) => set({ value: e.target.value })} error={l.value.trim() && Number.isNaN(toNumber(l.value)) ? 'Not a number.' : undefined} /></div>; })}
            <RangeField label="Readings in the running mean" unit="" min={1} max={100} step={1} value={setup.mean} onChange={(n) => change({ mean: n })} />
            <p className="type-caption text-ink-2">{sketch ? 'These limits came with the sketch and have no source.' : 'RIVERSIGHT suggests no limits. Use the rating of your pipe, pump or instrument.'}</p>
          </div>
        </Pane>
        <Pane title="Pulses" note={pulses ? String(visible.length) : undefined} pad={false} className="xl:col-span-2">
          {!pulses ? <p className="type-body p-4 text-ink-2">Enter a baseline to find pulses.</p> : visible.length === 0 ? <p className="type-body p-4 text-ink-2">Nothing rises above the baseline{at < last ? ' so far' : ''}.</p> : (
            <Table inset caption="Pulses" columns={[{ label: 'Began' }, { label: 'Lasted' }, { label: `Peak, ${unit}`, numeric: true }, { label: 'Peak at' }, { label: 'Against the first', numeric: true }, { label: `Steepest rise, ${rateUnit}`, numeric: true }, { label: `Steepest fall, ${rateUnit}`, numeric: true }]}>
              {visible.slice(0, 200).map((p) => <tr key={p.start}><RowHead className="py-2">{when(p.start)}{p.cut && <span className="type-caption ml-2 font-normal text-warn">partly seen</span>}</RowHead><Cell className="py-2">{length(p.end - p.start)}</Cell><Cell numeric className="py-2">{show(p.peak)}</Cell><Cell className="py-2">{when(p.peakAt)}</Cell><Cell numeric className="py-2">{visible[0].peak - base > 0 ? show((p.peak - base) / (visible[0].peak - base)) : '–'}</Cell><Cell numeric className="py-2">{rate(p.steepestRise)}</Cell><Cell numeric className="py-2">{rate(p.steepestFall)}</Cell></tr>)}
            </Table>)}
          <p className="type-caption border-t border-line px-4 py-2.5 text-ink-2">“Against the first” is the height above the baseline divided by that of the first pulse. It is not a damping ratio, and the series does not show what caused a pulse.</p>
        </Pane>
        <Pane title="Limit crossings" note={limits.length ? String(passed.length) : undefined} pad={false} className="xl:col-span-2">
          {limits.length === 0 ? <p className="type-body p-4 text-ink-2">No limit is set.</p> : passed.length === 0 ? <p className="type-body p-4 text-ink-2">No limit is crossed{at < last ? ' so far' : ''}.</p> : (
            <Table inset caption="Limit crossings" columns={[{ label: 'When' }, { label: 'What' }, { label: `Value, ${unit}`, numeric: true }]}>{passed.toReversed().slice(0, 200).map((c) => <tr key={`${c.t}${c.limit.name}`}><RowHead className="py-1.5">{when(c.t)}</RowHead><Cell className="py-1.5">{c.direction === 'reached' ? 'Reached' : 'Fell below'} {c.limit.name}, {c.limit.value}</Cell><Cell numeric className="py-1.5">{show(c.v)}</Cell></tr>)}</Table>)}
        </Pane>
      </PaneGrid>
      <Inspector title={at < last ? 'So far' : 'Whole series'} subtitle={sketch ? 'Stored sketch' : dataset.name}>
        <InspectorSection>{stats && now ? <PropertyList items={[[at < last ? 'Now' : 'Last', show(now.v), sketch ? 'm' : unit], ['State', limitOf(now.v, limits)?.name ?? (limits.length ? 'Below every limit' : 'No limit set')], ['Highest', show(stats.max)], ['Mean', show(stats.mean)], ['Median', show(stats.median)], ['Std. deviation', show(stats.sd)], ['Readings', stats.count], ...(holes.length ? [['Gaps', holes.length] as [string, number]] : [])]} /> : <p className="type-body text-ink-2">No readings.</p>}</InspectorSection>
        <InspectorSection title="Use your own series"><p className="type-caption text-ink-2">Import a time series with a pressure or head column and state its unit. <Link href="/data?kind=time-series" className="text-accent underline underline-offset-2">Import a time series</Link></p></InspectorSection>
        <InspectorSection title="What this is not"><p className="type-caption text-ink-2">It describes one series. It holds no water-hammer or pump model, and it cannot say whether a pressure is safe.</p></InspectorSection>
      </Inspector>
    </Workspace>
  );
}
