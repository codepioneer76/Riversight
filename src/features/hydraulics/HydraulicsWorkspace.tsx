'use client';
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import Link from 'next/link';
import Loading from '@/components/brand/Loading';
import LinesChart, { type Row } from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { showNumber } from '@/features/river-training/format';
import TraceTable from '@/features/river-training/TraceTable';
import SectionChart from '@/features/section/SectionChart';
import SectionSelect from '@/features/section/SectionSelect';
import { useSectionSources } from '@/features/section/sectionSources';
import { useHydrated } from '@/hooks/useHydrated';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText, fileName } from '@/lib/download';
import { HDS4, HYDRAULIC_CASES, HYDRAULIC_METHODS, sectionDischarge } from '@/lib/hydraulics/hds4';
import { runCalculation, type CalculationResult, type MethodologyDefinition, type Quantity } from '@/lib/river-training';
import { sectionProperties } from '@/lib/section/geometry';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';

const DATA = { kind: 'unverified', text: 'General open-channel hydraulics from a published manual. This is not the river training method and gives no design advice.' } as const;
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
const parse = (s: string | undefined) => (s && NUMBER.test(s.trim()) ? Number(s) : NaN);
const unitText = (u: string) => (u === '1' ? 'no unit' : u);

export default function HydraulicsWorkspace() {
  const [mode, setMode] = useState<'channel' | 'section'>('channel');
  const ready = useHydrated();
  return (
    <Workspace title="Hydraulics" data={DATA} toolbar={<ToggleGroup label="Tool" options={[{ value: 'channel', label: 'Channel calculator' }, { value: 'section', label: 'Rating curve from a section' }]} selected={[mode]} onToggle={setMode} />}>
      {!ready ? <Loading label="Loading calculator" /> : mode === 'channel' ? <Calculator /> : <RatingCurve />}
    </Workspace>
  );
}

function Calculator() {
  const [id, setId] = useState(HYDRAULIC_METHODS[0].id);
  const [text, setText] = useState<Record<string, string>>({});
  const [vary, setVary] = useState({ parameter: '', from: '', to: '', output: '' });
  const method = HYDRAULIC_METHODS.find((m) => m.id === id)!;
  const values = Object.fromEntries(method.parameters.map((p) => [p.id, parse(text[p.id])]));
  const complete = method.parameters.every((p) => Number.isFinite(values[p.id]));
  const inputs: Record<string, Quantity> = Object.fromEntries(method.parameters.map((p) => [p.id, { value: values[p.id], unit: p.unit }]));
  const result = complete ? runCalculation(method, inputs) : null;
  const example = HYDRAULIC_CASES.find((c) => c.methodologyId === id)!;
  const problems = result?.status === 'invalid-input' ? result.issues : [];
  const steps = method.steps.map((s) => s.result);

  return (
    <PaneGrid className="-m-4 lg:-m-5 xl:grid-cols-[340px_minmax(0,1fr)]">
      <Pane title="Inputs" note="Trapezoidal channel">
        <SelectField label="Find" value={id} onChange={(e) => { setId(e.target.value); setVary({ parameter: '', from: '', to: '', output: '' }); }}>{HYDRAULIC_METHODS.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</SelectField>
        <ChannelSketch b={values.b} z={values.z} y={values.y ?? (result?.status === 'completed' ? (result.outputs.y ?? result.outputs.yc)?.value : NaN)} />
        <div className="space-y-3">
          {method.parameters.map((p) => {
            const raw = text[p.id] ?? '';
            const issue = problems.find((i) => i.parameterId === p.id);
            return <TextField key={p.id} label={`${p.name}, ${p.symbol} (${unitText(p.unit)})`} inputMode="decimal" value={raw} onChange={(e) => setText({ ...text, [p.id]: e.target.value })} error={raw && !Number.isFinite(parse(raw)) ? 'Enter a number, using a point for decimals.' : issue?.message} />;
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setText({ ...text, ...Object.fromEntries(Object.entries(example.inputs).map(([k, v]) => [k, String(v.value)])) })}>Fill with published {example.title.replace(' (SI)', '')}</Button>
          <Button onClick={() => setText({})}>Clear</Button>
        </div>
        <p className="type-caption mt-3 text-ink-2">There are no default values for roughness or slope. Choose them for your channel and note the source.</p>
      </Pane>
      <PaneGrid>
        <Pane title="Calculation" note={`${HDS4.id}, method version ${method.version}, under review`} actions={result?.status === 'completed' && <Button className="h-8" onClick={() => downloadText(fileName(method.title, 'csv'), traceCsv(result), 'text/csv')}><Download size={14} aria-hidden />Export steps</Button>}>
          {result ? <TraceTable result={result} /> : <p className="type-body text-ink-2">Fill in every input to calculate. Each step will show its equation, values and page.</p>}
        </Pane>
        {result?.status === 'completed' && <Sensitivity method={method} inputs={inputs} vary={vary} setVary={setVary} outputs={steps} />}
      </PaneGrid>
      <Inspector title="Results" subtitle={method.title}>
        <InspectorSection>{result?.status === 'completed' ? <PropertyList items={result.trace.map((t) => [t.result.name, showNumber(Number(t.result.value.toPrecision(4))), t.result.unit === '1' ? undefined : t.result.unit])} /> : <p className="type-body text-ink-2">No result yet.</p>}
          {result?.status === 'completed' && result.outputs.Fr && <p className="type-caption mt-3 text-ink-2">{Math.abs(result.outputs.Fr.value - 1) < 0.01 ? 'Fr is about 1: critical flow.' : result.outputs.Fr.value < 1 ? 'Fr is below 1: subcritical flow.' : 'Fr is above 1: supercritical flow.'}</p>}</InspectorSection>
        <InspectorSection title="Limits of these equations"><p className="type-caption text-ink-2">They describe steady flow. Manning&apos;s equation also needs uniform flow. A natural river with bends, bars or structures is neither, so treat a result as a check on arithmetic, not a prediction.</p></InspectorSection>
        <InspectorSection><Link href="/verification" className="type-meta text-accent underline underline-offset-2">Check against the published examples</Link></InspectorSection>
      </Inspector>
    </PaneGrid>
  );
}

const traceCsv = (r: Extract<CalculationResult, { status: 'completed' }>) => toCsv(['step', 'equation', 'inputs', 'result', 'value', 'unit', 'source'], r.trace.map((t) => [t.title, t.equation, t.inputs.map((i) => `${i.symbol} = ${i.value} ${i.unit}`).join('; '), t.result.symbol, t.result.value, t.result.unit, `${t.source.documentId}, ${t.source.locator}`]));

function ChannelSketch({ b, z, y }: { b?: number; z?: number; y?: number }) {
  if (![b, z, y].every((v) => v !== undefined && Number.isFinite(v)) || !(y! > 0) || b! + z! <= 0) return <p className="type-caption my-3 rounded-control border border-dashed border-line-strong/60 p-3 text-ink-2">The channel is drawn to scale here once its shape and depth are known.</p>;
  const top = y! * 1.35, half = b! / 2 + z! * top, k = Math.min(290 / (2 * half), 100 / top);
  const X = (v: number) => 150 + v * k, Y = (v: number) => 112 - v * k;
  return (
    <svg viewBox="0 0 300 120" className="my-3 w-full" role="img" aria-label={`Channel to scale: ${b} m wide at the bottom, water ${y!.toFixed(2)} m deep`}>
      <path d={`M${X(-b! / 2 - z! * y!)} ${Y(y!)}L${X(-b! / 2)} ${Y(0)}H${X(b! / 2)}L${X(b! / 2 + z! * y!)} ${Y(y!)}Z`} fill="var(--rs-series-1)" fillOpacity="0.35" stroke="var(--rs-series-1)" />
      <path d={`M${X(-half)} ${Y(top)}L${X(-b! / 2)} ${Y(0)}H${X(b! / 2)}L${X(half)} ${Y(top)}`} fill="none" stroke="var(--rs-ink)" strokeWidth="2.5" />
      <text x="150" y={Y(y! / 2) + 4} textAnchor="middle" fontSize="12" fill="var(--rs-ink)">{y!.toFixed(2)} m deep</text>
    </svg>
  );
}

function Sensitivity({ method, inputs, vary, setVary, outputs }: { method: MethodologyDefinition; inputs: Record<string, Quantity>; vary: { parameter: string; from: string; to: string; output: string }; setVary: (v: typeof vary) => void; outputs: Array<{ id: string; name: string; unit: string }> }) {
  const p = method.parameters.find((x) => x.id === vary.parameter);
  const out = outputs.find((o) => o.id === vary.output) ?? outputs.find((o) => ['Q', 'y', 'yc'].includes(o.id)) ?? outputs[0];
  const [from, to] = [parse(vary.from), parse(vary.to)];
  const rows: Row[] = !p || !(from < to) ? [] : Array.from({ length: 41 }, (_, i) => {
    const x = from + ((to - from) * i) / 40;
    const r = runCalculation(method, { ...inputs, [p.id]: { value: x, unit: p.unit } });
    return { x, v: r.status === 'completed' ? r.outputs[out.id].value : null };
  });
  return (
    <Pane title="What if one input changes?" note="Every point is a full calculation">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SelectField label="Vary" value={vary.parameter} onChange={(e) => setVary({ ...vary, parameter: e.target.value, from: '', to: '' })}><option value="" disabled>Choose an input</option>{method.parameters.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</SelectField>
        <TextField label={`From${p ? ` (${unitText(p.unit)})` : ''}`} inputMode="decimal" value={vary.from} onChange={(e) => setVary({ ...vary, from: e.target.value })} />
        <TextField label={`To${p ? ` (${unitText(p.unit)})` : ''}`} inputMode="decimal" value={vary.to} onChange={(e) => setVary({ ...vary, to: e.target.value })} error={Number.isFinite(from) && Number.isFinite(to) && from >= to ? 'Must be larger than From.' : undefined} />
        <SelectField label="Show" value={out.id} onChange={(e) => setVary({ ...vary, output: e.target.value })}>{outputs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</SelectField>
      </div>
      {rows.some((r) => r.v !== null) ? <div className="mt-3"><LinesChart rows={rows} series={[{ key: 'v', name: out.name, color: SERIES[0] }]} unit={out.unit === '1' ? '' : out.unit} decimals={3} xLabel={`${p!.name}${p!.unit === '1' ? '' : `, ${p!.unit}`}`} yLabel={out.name} vLines={inputs[p!.id].value >= from && inputs[p!.id].value <= to ? [{ x: inputs[p!.id].value, label: 'Your value' }] : []} height={250} /></div>
        : <p className="type-caption mt-3 text-ink-2">Choose an input and a range to see how the result responds.</p>}
    </Pane>
  );
}

function RatingCurve() {
  const sources = useSectionSources();
  const [id, setId] = useState('reach');
  const [n, setN] = useState('');
  const [slope, setSlope] = useState('');
  const s = sources.find((x) => x.id === id) ?? sources[0];
  const [rough, S] = [parse(n), parse(slope)];
  const valid = rough > 0 && S > 0;
  const lo = Math.min(...s.points.map((p) => p.elevation)), hi = Math.min(s.points[0].elevation, s.points[s.points.length - 1].elevation);
  const rows = useMemo(() => (valid ? Array.from({ length: 41 }, (_, i) => { const x = lo + ((hi - lo) * i) / 40, p = sectionProperties(s.points, x); return { x, q: sectionDischarge(p.area, p.hydraulicRadius, rough, S), v: p.area > 0 ? sectionDischarge(p.area, p.hydraulicRadius, rough, S) / p.area : 0 }; }) : []), [valid, lo, hi, s.points, rough, S]);
  const p = sectionProperties(s.points, s.waterLevel);
  const Q = valid ? sectionDischarge(p.area, p.hydraulicRadius, rough, S) : null;
  return (
    <PaneGrid className="-m-4 lg:-m-5 xl:grid-cols-2">
      <Pane title="Section and assumptions" className="xl:col-span-2">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <SectionSelect label="Section" sources={sources} value={s.id} onChange={setId} />
          <TextField label="Manning roughness, n (s/m^(1/3))" inputMode="decimal" value={n} onChange={(e) => setN(e.target.value)} error={n && !(rough > 0) ? 'Enter a number above zero.' : undefined} />
          <TextField label="Energy slope, S (no unit)" inputMode="decimal" value={slope} onChange={(e) => setSlope(e.target.value)} error={slope && !(S > 0) ? 'Enter a number above zero.' : undefined} />
        </div>
      </Pane>
      <Pane title={s.name} note={`Water at ${s.waterLevel.toFixed(1)} m`}><SectionChart name={s.name} points={s.points} waterLevel={s.waterLevel} height={300} /></Pane>
      <Pane title="Discharge at each water level" actions={valid && <Button className="h-8" onClick={() => downloadText(fileName(`${s.name} rating`, 'csv'), toCsv(['stage_m', 'discharge_m3_s', 'velocity_m_s'], rows.map((r) => [r.x, r.q, r.v])), 'text/csv')}><Download size={14} aria-hidden />Export</Button>}>
        {valid ? <LinesChart rows={rows} series={[{ key: 'q', name: 'Discharge', color: SERIES[0] }]} unit="m³/s" decimals={1} xLabel="Water level, m" yLabel="Discharge, m³/s" xFormat={(x) => x.toFixed(1)} vLines={[{ x: s.waterLevel, label: `${s.waterLevel.toFixed(1)} m` }]} height={300} /> : <p className="type-body text-ink-2">Enter a roughness and a slope to draw the curve.</p>}
      </Pane>
      <Inspector title="Rating curve" subtitle={s.origin}>
        <InspectorSection>{Q !== null ? <PropertyList items={[['Discharge', Q.toFixed(1), 'm³/s'], ['Mean velocity', (p.area ? Q / p.area : 0).toFixed(2), 'm/s'], ['Flow area', p.area.toFixed(1), 'm²'], ['Hydraulic radius', p.hydraulicRadius.toFixed(3), 'm']]} /> : <p className="type-body text-ink-2">No result yet.</p>}</InspectorSection>
        <InspectorSection title="How it is found"><p className="type-equation text-ink">Q = (1/n)·A·R^(2/3)·S^(1/2)</p><p className="type-source mt-1 text-ink-2">{HDS4.id}, p. 50, Eq. 17</p><p className="type-caption mt-2 text-ink-2">The section is treated as one channel with one roughness and uniform flow. A measured rating curve should replace this where one exists.</p></InspectorSection>
      </Inspector>
    </PaneGrid>
  );
}
