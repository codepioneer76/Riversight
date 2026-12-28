'use client';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { BookOpen, BookOpenCheck, Calculator, ClipboardList, Download, Files, FileText, GitCompareArrows, GraduationCap, History, Plus, Ruler, ShieldCheck, Trash2, Upload, Wrench } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import Loading from '@/components/brand/Loading';
import Button from '@/components/ui/Button';
import { ProvenanceTag } from '@/components/ui/Provenance';
import Split from '@/components/ui/Split';
import { OFFICIAL, addDraft, removeDraft, selectMethod, useMethods } from '@/data/methodStore';
import { useHydrated } from '@/hooks/useHydrated';
import { siteConfig } from '@/config/siteConfig';
import { cn } from '@/lib/cn';
import { toCsv } from '@/lib/datasets/csv';
import { downloadText, fileName } from '@/lib/download';
import { toHtml, toMarkdown } from '@/lib/report/document';
import { DRAFT_LIMITS, PUBLISHED, PUBLISHED_NOTICE, emptyDraft, exportDraft, fingerprint, importDraft, isPublished, practiceDraft, scrutinise, shortMark, summarise, verificationDocument, verificationRows, verifyCase, type MethodDraft } from '@/lib/river-training';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import CalculatePanel, { useCaseRun } from './CalculatePanel';
import ComparePanel from './ComparePanel';
import EngineCheck from './EngineCheck';
import ExtractionPanel from './ExtractionPanel';
import MethodEditor from './MethodEditor';
import MethodPanel from './MethodPanel';
import Readiness from './Readiness';
import ReferencePane from './ReferencePane';
import ReportPanel from './ReportPanel';
import RunsPanel from './RunsPanel';
import ScenarioBar from './ScenarioBar';
import ScrutinyPanel from './ScrutinyPanel';
import SiteDataPanel from './SiteDataPanel';
import SpurSketch from './SpurSketch';
import TraceTable from './TraceTable';
import VerificationTable from './VerificationTable';
import { showNumber } from './format';
import { scenarioStore } from './scenarioStore';

type Stage = 'read' | 'method' | 'data' | 'calculate' | 'runs' | 'verify' | 'layout' | 'compare' | 'report' | 'engine';
const STAGES: Array<{ id: Stage; label: string; detail: string; icon: React.ElementType }> = [
  { id: 'read', label: 'Two readings', detail: 'Compare two separate readings of the reference', icon: Files },
  { id: 'method', label: 'Methodology', detail: 'Reference, inputs, equations, examples', icon: BookOpenCheck },
  { id: 'data', label: 'Site data', detail: 'Values and their sources', icon: ClipboardList },
  { id: 'calculate', label: 'Calculate', detail: 'Inputs, steps and sensitivity', icon: Calculator },
  { id: 'runs', label: 'Saved runs', detail: 'Repeat and compare calculations', icon: History },
  { id: 'verify', label: 'Verify', detail: 'Against published answers', icon: ShieldCheck },
  { id: 'layout', label: 'Layout sketch', detail: 'Walls on the reach in use', icon: Ruler },
  { id: 'compare', label: 'Compare cases', detail: 'Site data side by side', icon: GitCompareArrows },
  { id: 'report', label: 'Report', detail: 'Everything in one file', icon: FileText },
  { id: 'engine', label: 'Engine check', detail: 'Arithmetic self-test', icon: Wrench },
];
const DATA = { kind: 'unverified', text: 'The professor’s methodology is not supplied. Type a method in from its reference; the program provides no equations.' } as const;
const TITLE = 'River training works design studio';

export default function RiverTrainingWorkspace() {
  // Cases and methods live in browser storage, which the server cannot see.
  return useHydrated() ? <Studio /> : <Workspace title={TITLE} data={DATA}><Loading label="Loading studio" /></Workspace>;
}

function Studio() {
  const { scenarios, activeId, problem } = useSyncExternalStore(scenarioStore.subscribe, scenarioStore.getSnapshot, scenarioStore.getServerSnapshot);
  const asked = useSearchParams().get('case');
  const [stage, setStage] = useState<Stage>(asked ? 'data' : 'method'), [pages, setPages] = useState(false);
  const book = useMethods();
  const { method, draft, cases, problems } = book.active;
  useEffect(() => { if (asked && scenarioStore.getSnapshot().scenarios.some((s) => s.id === asked)) scenarioStore.select(asked); }, [asked]);
  const scenario = scenarios.find((s) => s.id === activeId) ?? null;
  const run = useCaseRun(scenario, method);
  const reports = useMemo(() => (method ? cases.map((c) => verifyCase(method, c)) : []), [method, cases]);
  const needCase = <Pad><p className="type-body text-ink-2">Create an engineering case above to start.</p></Pad>;
  const blocked = <Pad><p className="type-body text-ink-2">Fix the problems listed in the Methodology stage first. The calculation stays blocked until every equation is complete and has a source.</p></Pad>;
  const errors = problems.filter((p) => p.level === 'error');
  const result = run.result;
  const reportVerification = (kind: 'html' | 'md') => { const doc = verificationDocument({ method: method!, cases, mark: draft && fingerprint(draft), scrutiny: draft && scrutinise(draft), producedAt: new Date().toISOString(), appVersion: siteConfig.version, author: '' }); downloadText(fileName(doc.title, kind), kind === 'html' ? toHtml(doc) : toMarkdown(doc), kind === 'html' ? 'text/html' : 'text/markdown'); };
  const exportVerification = (kind: 'csv' | 'json') => {
    const name = `Verification of ${method!.title}`, at = new Date().toISOString();
    if (kind === 'csv') return downloadText(fileName(name, 'csv'), toCsv(verificationRows(reports)[0].map(String), verificationRows(reports).slice(1)), 'text/csv');
    downloadText(fileName(name, 'json'), JSON.stringify({ format: 'riversight-verification-1', notice: 'Shows whether the program reproduces published answers. It does not show that a design is safe in a real river.', producedAt: at, application: siteConfig.version, method: { title: method!.title, version: method!.version, status: method!.status, reference: method!.reference, contents: draft ? fingerprint(draft) : null }, summary: summarise(reports), examples: reports }, null, 1), 'application/json');
  };

  const content: Record<Stage, ReactNode> = {
    read: <ExtractionPanel onAgreed={() => setStage('method')} />,
    method: draft ? <MethodEditor key={draft.id} draft={draft} problems={problems} /> : <Pad><MethodPanel method={method!} /></Pad>,
    data: scenario ? <Pad><SiteDataPanel key={scenario.id} scenario={scenario} /></Pad> : needCase,
    calculate: !method ? blocked : method.status === 'awaiting-reference' ? <Pad><TraceTable result={result!} /></Pad> : scenario ? <CalculatePanel key={`${scenario.id}${method.id}`} scenario={scenario} method={method} draft={draft} run={run} onRuns={() => setStage('runs')} /> : needCase,
    runs: <RunsPanel />,
    verify: method ? <Pad>{reports.length > 0 && <div className="mb-4 flex flex-wrap gap-2"><Button className="h-8" onClick={() => reportVerification('html')}><Download size={14} aria-hidden />Full report</Button><Button className="h-8" onClick={() => reportVerification('md')}><Download size={14} aria-hidden />Report as Markdown</Button><Button className="h-8" onClick={() => exportVerification('csv')}><Download size={14} aria-hidden />CSV</Button><Button className="h-8" onClick={() => exportVerification('json')}><Download size={14} aria-hidden />JSON</Button></div>}<VerificationTable reports={reports} steps={method.steps} />{draft && reports.length > 0 && <ScrutinyPanel key={shortMark(JSON.stringify(draft))} draft={draft} />}</Pad> : blocked,
    layout: <Pad><SpurSketch /></Pad>,
    compare: scenario ? <Pad><ComparePanel scenarios={scenarios} active={scenario} /></Pad> : needCase,
    report: scenario && method ? <Pad>{result ? <ReportPanel scenario={scenario} method={method} result={result} verification={reports} inputs={run.inputs} methodMark={draft ? fingerprint(draft) : `${method.id} ${method.version}`} /> : <p className="type-body text-ink-2">Fill in the inputs in the Calculate stage first.</p>}</Pad> : scenario ? blocked : needCase,
    engine: <Pad><EngineCheck /></Pad>,
  };

  return (
    <Workspace title={TITLE} data={DATA} fill toolbar={<MethodBar drafts={book.drafts} activeId={book.activeId} draft={draft} onNew={() => setStage('method')} pages={pages} onPages={() => setPages(!pages)} />}>
      <Readiness active={book.active} reports={reports} />
      {draft && isPublished(draft) && <p className="type-caption border-b border-line bg-chrome px-4 py-2 text-ink-2"><ProvenanceTag kind="unverified" className="mr-2">Not the assignment.</ProvenanceTag>{PUBLISHED_NOTICE}</p>}
      {problem && <p role="alert" className="type-warning border-b border-line px-4 py-2 text-crit">{problem}</p>}
      <Split id="studio-rail" label="Width of the stage list" axis="x" sized="before" initial={172} min={140} max={340}
        before={
          <nav aria-label="Stages" className="flex-1 overflow-y-auto bg-chrome py-2">
            <ul className="max-lg:flex max-lg:overflow-x-auto">{STAGES.map(({ id, label, detail, icon: Icon }) => (
              <li key={id} className="shrink-0"><button type="button" title={detail} aria-current={stage === id ? 'step' : undefined} onClick={() => setStage(id)} className={cn('flex w-full items-center gap-3 border-l-2 px-4 py-2.5 text-left -outline-offset-2', stage === id ? 'border-accent bg-interactive' : 'border-transparent hover:bg-interactive/60')}>
                <Icon size={17} aria-hidden className={cn('shrink-0', stage === id ? 'text-accent' : 'text-ink-2')} /><span><span className={cn('type-td block text-ink', stage === id && 'font-semibold')}>{label}{id === 'method' && errors.length > 0 && <span className="type-caption ml-1.5 font-normal text-crit" title={`${errors.length} to fix`}>({errors.length})</span>}</span></span>
              </button></li>))}</ul>
          </nav>
        }
        after={((main: ReactNode) => (pages ? <Split id="studio-pages" label="Width of the reference pages" axis="x" sized="after" initial={520} min={320} max={1100} before={main} after={<ReferencePane draft={draft} />} /> : main))(<div className="flex-1 overflow-y-auto bg-surface">{stage !== 'read' && stage !== 'method' && stage !== 'layout' && stage !== 'engine' && stage !== 'verify' && stage !== 'runs' && <div className="border-b border-line bg-chrome px-4 py-3"><ScenarioBar scenarios={scenarios} active={scenario} /></div>}<div key={stage} className="animate-reveal">{content[stage]}</div></div>)} />
      <Inspector title={draft?.title ?? 'River training works design'} subtitle={draft ? `Your method, version ${draft.version}` : 'The professor’s method'}>
        {draft && <InspectorSection title="Problems">{problems.length === 0 ? <p className="type-body text-ink-2">None. The method can run.</p> : <ul className="type-caption space-y-2">{problems.slice(0, 30).map((p, i) => <li key={i} className={cn('border-l-2 pl-2.5', p.level === 'error' ? 'border-crit' : 'border-warn')}><strong className="font-semibold text-ink">{p.where}.</strong> <span className="text-ink-2">{p.message}</span></li>)}</ul>}</InspectorSection>}
        {result?.status === 'completed' && scenario && <InspectorSection title={`Results for ${scenario.name}`}><PropertyList items={result.trace.map((t) => [t.result.name, showNumber(Number(t.result.value.toPrecision(5))), t.result.unit === '1' ? undefined : t.result.unit])} /></InspectorSection>}
        {!draft && <InspectorSection title="When the methodology arrives"><ol className="type-body list-decimal space-y-1.5 pl-5 text-ink-2"><li>Open Two readings and download the reader kit.</li><li>Have Claude and ChatGPT read the reference separately.</li><li>Compare their files and settle the differences from the original page.</li><li>Make the agreed method, then open Verify to see whether the solved examples come out.</li></ol></InspectorSection>}
        <InspectorSection title="What this can and cannot show"><p className="type-caption text-ink-2">Reproducing published examples shows that a method was copied correctly. It does not show that a design is safe in a real river. That needs field evidence and a qualified engineer.</p></InspectorSection>
      </Inspector>
    </Workspace>
  );
}
const Pad = ({ children }: { children: ReactNode }) => <div className="p-4 lg:p-5">{children}</div>;

function MethodBar({ drafts, activeId, draft, onNew, pages, onPages }: { drafts: MethodDraft[]; activeId: string; draft: MethodDraft | null; onNew: () => void; pages: boolean; onPages: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const [confirming, setConfirming] = useState(false);
  const add = (d: MethodDraft) => { const ok = addDraft(d); setMessage(ok ? '' : `You can keep ${DRAFT_LIMITS.drafts} methods. Delete one first.`); if (ok) onNew(); };
  const stamp = () => [crypto.randomUUID(), new Date().toISOString()] as const;
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const r = f.size > 1_000_000 ? { ok: false as const, error: 'The file is too large to be a method.' } : importDraft(await f.text());
    if (r.ok) add({ ...r.draft, id: crypto.randomUUID() }); else setMessage(r.error);
  };
  return (
    <>
      <label className="type-metric flex items-center gap-2 text-ink-2">Method
        <select value={activeId} onChange={(e) => { setConfirming(false); selectMethod(e.target.value); }} className="type-td h-9 max-w-64 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value={OFFICIAL}>Professor’s method (not supplied)</option>{drafts.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select>
      </label>
      <Button variant={drafts.length ? 'secondary' : 'primary'} onClick={() => { const [id, now] = stamp(); add(emptyDraft(id, `Method ${drafts.length + 1}`, now)); }}><Plus size={15} aria-hidden />New method</Button>
      <Button onClick={() => { const [id, now] = stamp(); add(practiceDraft(id, now)); }} title="Rectangle arithmetic, to learn the editor"><GraduationCap size={15} aria-hidden />Practice</Button>
      <Button aria-label="Import method" title="Import method" className="px-2.5" onClick={() => file.current?.click()}><Upload size={15} /></Button>
      <select aria-label="Load a published method" title="Real documents with printed answers. None is known to be the professor’s method" value="" onChange={(e) => { const make = PUBLISHED[Number(e.target.value)], [id] = stamp(); if (make) add(make(id)); }} className="type-td h-9 max-w-52 rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="">Published method…</option>{PUBLISHED.map((make, i) => <option key={i} value={i}>{make().title}</option>)}</select>
      <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Method file" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
      <Button aria-pressed={pages} onClick={onPages} title="Show the document beside the form"><BookOpen size={15} aria-hidden />Reference pages</Button>
      {draft && <Button aria-label="Export method" title="Export method" className="px-2.5" onClick={() => downloadText(fileName(draft.title, 'json'), exportDraft(draft), 'application/json')}><Download size={15} /></Button>}
      {draft && (confirming ? <><Button variant="danger" onClick={() => { removeDraft(draft.id); setConfirming(false); }}>Delete method</Button><Button onClick={() => setConfirming(false)}>Keep it</Button></> : <Button variant="danger" aria-label="Delete method" title="Delete method" className="px-2.5" onClick={() => setConfirming(true)}><Trash2 size={15} /></Button>)}
      {message && <p role="alert" className="type-caption basis-full text-crit">{message}</p>}
    </>
  );
}
