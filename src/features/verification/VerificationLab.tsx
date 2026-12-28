'use client';
import { useMemo, useState } from 'react';
import { Download, Play } from 'lucide-react';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import Status, { type Tone } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { siteConfig } from '@/config/siteConfig';
import { useMethods } from '@/data/methodStore';
import VerificationTable from '@/features/river-training/VerificationTable';
import TraceTable from '@/features/river-training/TraceTable';
import { downloadText } from '@/lib/download';
import { toCsv } from '@/lib/datasets/csv';
import { HYDRAULIC_CASES, HYDRAULIC_METHODS } from '@/lib/hydraulics/hds4';
import { REFERENCE_CASES, compileDraft, RIVER_TRAINING_METHODOLOGY, publishedSuites, runCalculation, summarise, verifyCase, type CaseReport, type Comparison, type MethodologyDefinition, type ReferenceCase } from '@/lib/river-training';
import { SELF_TEST_CASES, SELF_TEST_METHOD } from '@/lib/river-training/selfTest';
import { cn } from '@/lib/cn';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';

interface Suite { id: string; title: string; about: string; methods: MethodologyDefinition[]; cases: ReferenceCase[] }
const BUILT_IN: Suite[] = [
  { id: 'rtw', title: 'River training works', about: 'The professor’s methodology', methods: [RIVER_TRAINING_METHODOLOGY], cases: REFERENCE_CASES },
  { id: 'hds4', title: 'Open-channel hydraulics', about: 'Published examples, FHWA HDS-4 (2001)', methods: HYDRAULIC_METHODS, cases: HYDRAULIC_CASES },
  { id: 'cwc', title: 'Spurs and aprons, published', about: 'CWC handbook, 2012. Not known to be the professor’s method', methods: publishedSuites.map((s) => s.method), cases: publishedSuites.flatMap((s) => s.cases.map((c) => ({ ...c, id: `${s.method.id}:${c.id}` }))) },
  { id: 'engine', title: 'Calculation engine', about: 'Rectangle arithmetic, not engineering', methods: [SELF_TEST_METHOD], cases: SELF_TEST_CASES },
];
const methodOf = (s: Suite, c: ReferenceCase) => s.methods.find((m) => m.id === c.methodologyId)!;
const run = (s: Suite) => s.cases.map((c) => verifyCase(methodOf(s, c), c));
type Filter = 'all' | 'passed' | 'failed';

export default function VerificationLab() {
  const { drafts } = useMethods();
  const SUITES = useMemo(() => [...BUILT_IN, ...drafts.flatMap((d): Suite[] => { const c = compileDraft(d); return c.method ? [{ id: d.id, title: d.title, about: `Your method, version ${d.version}`, methods: [c.method], cases: c.cases }] : []; })], [drafts]);
  const [results, setResults] = useState<Record<string, CaseReport[]>>({});
  const [ranAt, setRanAt] = useState<string | null>(null);
  const [active, setActive] = useState('hds4');
  const [caseId, setCaseId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const suite = SUITES.find((s) => s.id === active) ?? SUITES[0];
  const reports = results[active];
  const shown = (reports ?? []).filter((r) => filter === 'all' || r.outcome === filter);
  const chosen = suite.cases.find((c) => c.id === caseId) ?? suite.cases[0];
  const report = reports?.find((r) => r.caseId === chosen?.id);

  const runAll = () => { setResults(Object.fromEntries(SUITES.map((s) => [s.id, run(s)]))); setRanAt(new Date().toISOString()); };
  const exportCsv = () => downloadText('RIVERSIGHT verification.csv', toCsv(['suite', 'case', 'source', 'method_version', 'result', 'expected', 'calculated', 'unit', 'absolute_error', 'relative_error', 'tolerance_basis', 'outcome', 'app_version', 'run_at'],
    SUITES.flatMap((s) => (results[s.id] ?? []).flatMap((r) => r.comparisons.map((c) => [s.title, r.title, `${r.source.documentId}, ${r.source.locator}`, r.methodologyVersion, c.resultId, c.expected.value, c.actual ?? '', c.expected.unit, c.absoluteError ?? '', c.relativeError ?? '', c.toleranceReason, c.passed ? 'pass' : 'fail', siteConfig.version, ranAt!])))), 'text/csv');

  return (
    <Workspace title="Verification laboratory" data={{ kind: 'none', text: 'Does the program reproduce published answers? Passing does not show that a design is safe in a real river.' }}
      toolbar={<><Button variant="primary" onClick={runAll}><Play size={15} aria-hidden />Run every example</Button><Button disabled={!ranAt} onClick={exportCsv}><Download size={15} aria-hidden />Export results</Button></>}>
      <PaneGrid className="-m-4 lg:-m-5">
        <div className="grid grid-cols-1 gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">
          {SUITES.map((s) => {
            const r = results[s.id], n = r && summarise(r);
            const [tone, text]: [Tone, string] = s.cases.length === 0 ? ['warn', 'Not verified: no examples supplied'] : !n ? ['unavailable', `${s.cases.length} example${s.cases.length === 1 ? '' : 's'}, not run yet`] : n.verified ? ['ok', `${n.passed} of ${r.length} reproduced`] : ['crit', `${n.failed} of ${r.length} failed`];
            return <button key={s.id} type="button" aria-pressed={s.id === active} onClick={() => { setActive(s.id); setCaseId(null); }} className={cn('border-t-2 px-4 py-3 text-left -outline-offset-2', s.id === active ? 'border-accent bg-surface' : 'border-transparent bg-chrome hover:bg-interactive/50')}><span className="type-panel block text-ink">{s.title}</span><span className="type-caption block text-ink-2">{s.about}</span><Status tone={tone} className="mt-1.5 whitespace-normal">{text}</Status></button>;
          })}
        </div>
        {suite.cases.length === 0 ? <Pane title={suite.title}><VerificationTable reports={[]} /></Pane> : (
          <>
            <Pane title="Error against tolerance" note="Bar: error as a share of what is allowed" actions={<ToggleGroup label="Filter" options={[{ value: 'all', label: 'All' }, { value: 'passed', label: 'Passed' }, { value: 'failed', label: 'Failed' }]} selected={[filter]} onToggle={setFilter} />} pad={false}>
              {!reports ? <p className="type-body p-4 text-ink-2">Choose “Run every example” to calculate each published example and compare the answers.</p> : shown.length === 0 ? <p className="type-body p-4 text-ink-2">No example has this outcome.</p> : (
                <Table inset caption="Errors compared with tolerances" columns={[{ label: 'Example' }, { label: 'Result' }, { label: 'Published', numeric: true }, { label: 'Calculated', numeric: true }, { label: 'Error', numeric: true }, { label: 'Share of tolerance', className: 'min-w-44' }, { label: 'Outcome' }]}>
                  {shown.flatMap((r) => r.comparisons.map((c, i) => (
                    <tr key={`${r.caseId}${c.resultId}`} className={r.caseId === chosen?.id ? 'bg-interactive/40' : undefined}>
                      <RowHead className="py-2">{i === 0 && <button type="button" className="text-left text-accent underline-offset-2 hover:underline" onClick={() => setCaseId(r.caseId)}>{r.title}</button>}</RowHead>
                      <Cell className="py-2">{c.resultId}</Cell><Cell numeric className="py-2">{c.expected.value} {c.expected.unit === '1' ? '' : c.expected.unit}</Cell><Cell numeric className="py-2">{c.actual === null ? 'None' : c.actual.toFixed(4)}</Cell><Cell numeric className="py-2">{c.relativeError === null ? 'n/a' : `${(c.relativeError * 100).toFixed(2)}%`}</Cell>
                      <Cell className="py-2"><ErrorBar c={c} tolerance={toleranceOf(suite, r.caseId, c)} /></Cell><Cell className="py-2"><Status tone={c.passed ? 'ok' : 'crit'}>{c.passed ? 'Pass' : 'Fail'}</Status></Cell>
                    </tr>)))}
                </Table>
              )}
            </Pane>
            {chosen && (
              <Pane title={`Working for ${chosen.title}`} note={`${chosen.source.documentId}, ${chosen.source.locator}`} actions={<select aria-label="Example" value={chosen.id} onChange={(e) => setCaseId(e.target.value)} className="type-td h-8 max-w-72 rounded-control border border-line-strong bg-canvas px-2 text-ink">{suite.cases.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>}>
                <TraceTable result={runCalculation(methodOf(suite, chosen), chosen.inputs)} />
              </Pane>
            )}
          </>
        )}
      </PaneGrid>
      <Inspector title={chosen?.title ?? 'River training works'} subtitle={suite.title}>
        {chosen ? (
          <>
            <InspectorSection title="Published inputs"><PropertyList items={Object.entries(chosen.inputs).map(([k, v]) => [methodOf(suite, chosen).parameters.find((p) => p.id === k)?.name ?? k, v.value, v.unit === '1' ? undefined : v.unit])} /></InspectorSection>
            <InspectorSection title="Why each tolerance is fair"><ul className="type-caption space-y-1.5 text-ink-2">{chosen.expected.map((e) => <li key={e.resultId}><strong className="font-semibold text-ink">{e.resultId}:</strong> {e.toleranceReason}</li>)}</ul></InspectorSection>
            {chosen.notes && <InspectorSection title="Notes on the source"><ul className="type-caption space-y-1.5 text-ink-2">{chosen.notes.map((n) => <li key={n}>{n}</li>)}</ul></InspectorSection>}
            {report?.message && <InspectorSection><p className="type-warning text-crit">{report.message}</p></InspectorSection>}
          </>
        ) : <InspectorSection><p className="type-body text-ink-2">The river training method and its solved examples have not been supplied, so there is nothing to verify. When they arrive, each example will be listed here with its published answers.</p></InspectorSection>}
      </Inspector>
    </Workspace>
  );
}

/** The tightest tolerance, as an absolute error. */
function toleranceOf(s: Suite, caseId: string, c: Comparison): number {
  const t = s.cases.find((x) => x.id === caseId)!.expected.find((e) => e.resultId === c.resultId)!.tolerance;
  return Math.min(t.absolute ?? Infinity, t.relative === undefined ? Infinity : t.relative * Math.abs(c.expected.value));
}
function ErrorBar({ c, tolerance }: { c: Comparison; tolerance: number }) {
  if (c.absoluteError === null) return <>No value</>;
  const share = tolerance > 0 ? c.absoluteError / tolerance : c.absoluteError === 0 ? 0 : Infinity;
  return <span className="flex items-center gap-2.5"><span aria-hidden className="h-2.5 w-28 border border-line-strong/60"><span className={cn('block h-full', c.passed ? 'bg-ok' : 'bg-crit')} style={{ width: `${Math.min(1, share) * 100}%` }} /></span><span className="text-ink">{Number.isFinite(share) ? `${(share * 100).toFixed(0)}%` : 'Over'}</span></span>;
}
