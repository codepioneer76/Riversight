'use client';
import { useMemo, useRef } from 'react';
import { ArrowDown, ArrowUp, Download, Printer } from 'lucide-react';
import Loading from '@/components/brand/Loading';
import Button from '@/components/ui/Button';
import { TextArea, TextField } from '@/components/ui/Field';
import Split from '@/components/ui/Split';
import { siteConfig } from '@/config/siteConfig';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { useDatasets } from '@/data/datasetStore';
import { useIncidents } from '@/data/incidentStore';
import { useMethods } from '@/data/methodStore';
import { useReachView } from '@/data/reachStore';
import { useModels } from '@/data/modelStore';
import { useReportSetup } from '@/data/reportStore';
import { useRiverScenarios } from '@/data/scenarioStore';
import { useNotes } from '@/features/research/notesStore';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useHydrated } from '@/hooks/useHydrated';
import { useDataLabel, useTelemetryFrame } from '@/hooks/useTelemetry';
import { SENSOR_METRICS } from '@/lib/constants';
import { downloadText, fileName } from '@/lib/download';
import { toHtml, toMarkdown, type ReportDocument } from '@/lib/report/document';
import { formatSpan, zoneName } from '@/lib/timeAxis';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { SECTIONS, SECTION_IDS, buildSections, dataStatement, type SectionId } from './sections';

const TEXT = 'Reports are built from the 90-day synthetic record and your own work in this browser.';

export default function ReportCenter() {
  return useHydrated() ? <Center /> : <Workspace title="Reports" data={{ kind: 'simulated', text: TEXT }}><Loading label="Building report" /></Workspace>;
}

function Center() {
  const { title, author, remarks, sections, stationIds, change } = useReportSetup();
  const { stations, from, to, metric, archive, rules, scenarioId, mode } = useTelemetryFrame();
  const label = useDataLabel(TEXT);
  const scenarios = useRiverScenarios();
  const { reach, stage, fall, channelWidth, draught, clearance } = useReachView();
  // The report reads these when it is built, so it must be built again when they change.
  const incidents = useIncidents(), notes = useNotes(), { drafts } = useMethods(), datasets = useDatasets(), models = useModels();
  const frame = useRef<HTMLIFrameElement>(null);
  const ids = sections.filter((s): s is SectionId => Object.hasOwn(SECTIONS, s));
  const chosen = stations.filter((s) => stationIds.includes(s.id));
  const scenario = scenarios.find((s) => s.id === scenarioId)?.name ?? 'Record as drawn';

  const doc = useMemo((): ReportDocument => {
    void incidents; void notes; void drafts; void datasets; void models;
    const picked = sections.filter((s): s is SectionId => Object.hasOwn(SECTIONS, s));
    return {
      title: title.trim() || 'Untitled report', author: author.trim(),
      details: [...(archive.kind === 'imported' ? [['Range', `${formatSpan(from, to)}, ${zoneName()}`], ['Data', 'Imported by the user']] : [['Range', `${formatSpan(from, to)} of the synthetic record`], ['Scenario', scenario]]) as Array<[string, string]>, ['Produced by', `${siteConfig.name} ${siteConfig.version}`], ['Attribution', siteConfig.attribution]],
      blocks: [dataStatement(archive.kind), ...(remarks.trim() ? [{ type: 'heading' as const, text: 'Remarks' }, { type: 'text' as const, text: remarks.trim() }] : []),
        ...buildSections(picked, { stations: stations.filter((s) => stationIds.includes(s.id)), from, to, metric, archive, rules, scenarios, reach: { stations: reach.stations, name: reach.name, stage, fall, channelWidth, draught, clearance } })],
    };
  }, [title, author, remarks, sections, stationIds, stations, from, to, metric, archive, rules, scenarios, scenario, reach, stage, fall, channelWidth, draught, clearance, incidents, notes, drafts, datasets, models]);
  const html = useMemo(() => toHtml(doc), [doc]);

  const toggle = (id: SectionId) => change({ sections: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] });
  const move = (i: number, by: number) => { const l = [...ids]; [l[i], l[i + by]] = [l[i + by], l[i]]; change({ sections: l }); };
  return (
    <Workspace fill title="Reports" data={label}
      toolbar={<>
        <Button variant="primary" onClick={() => downloadText(fileName(title, 'html'), html, 'text/html')}><Download size={15} aria-hidden />Download HTML</Button>
        <Button onClick={() => downloadText(fileName(title, 'md'), toMarkdown(doc), 'text/markdown')}>Download Markdown</Button>
        <Button onClick={() => { frame.current?.contentWindow?.focus(); frame.current?.contentWindow?.print(); }}><Printer size={15} aria-hidden />Print or save as PDF</Button></>}>
      <Split id="report-setup" label="Width of the report settings" axis="x" sized="before" initial={340} min={260} max={560}
        before={
          <div className="flex-1 divide-y divide-line overflow-y-auto bg-chrome">
            <div className="space-y-3 p-4">
              <TextField label="Title" maxLength={160} value={title} onChange={(e) => change({ title: e.target.value })} />
              <TextField label="Prepared by" maxLength={160} value={author} onChange={(e) => change({ author: e.target.value })} />
              <TextArea label="Remarks" rows={3} maxLength={8000} value={remarks} onChange={(e) => change({ remarks: e.target.value })} />
            </div>
            <fieldset className="p-4"><legend className="type-panel float-left mb-2 w-full text-ink">Sections</legend>
              <ul className="clear-both space-y-0.5">{[...ids, ...SECTION_IDS.filter((s) => !ids.includes(s))].map((id) => { const i = ids.indexOf(id); return (
                <li key={id} className="flex items-start gap-2.5 py-1"><input id={`section-${id}`} type="checkbox" checked={i >= 0} onChange={() => toggle(id)} className="mt-1 size-4 shrink-0 accent-(--rs-accent)" /><label htmlFor={`section-${id}`} className="min-w-0 flex-1"><span className="type-td block text-ink">{SECTIONS[id].label}</span><span className="type-caption block text-ink-2">{SECTIONS[id].detail}</span></label>
                  {i >= 0 && <span className="flex shrink-0">{([[-1, ArrowUp, 'up'], [1, ArrowDown, 'down']] as const).map(([by, Icon, word]) => <button key={word} type="button" aria-label={`Move ${SECTIONS[id].label} ${word}`} disabled={i + by < 0 || i + by >= ids.length} onClick={() => move(i, by)} className="grid size-7 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink disabled:opacity-30"><Icon size={14} /></button>)}</span>}</li>); })}</ul></fieldset>
            <fieldset className="p-4"><legend className="type-panel float-left mb-2 w-full text-ink">Stations</legend>
              <ul className="clear-both">{stations.map((s) => <li key={s.id}><label className="type-td flex items-center gap-2.5 py-1 text-ink"><input type="checkbox" checked={stationIds.includes(s.id)} onChange={() => change({ stationIds: stationIds.includes(s.id) ? stationIds.filter((x) => x !== s.id) : [...stationIds, s.id] })} className="size-4 accent-(--rs-accent)" />{s.name}</label></li>)}</ul></fieldset>
            <div className="space-y-3 p-4">
              <label className="type-metric block text-ink-2">Measure in the chart<select value={metric} onChange={(e) => telemetryStore.setMetric(e.target.value as ThresholdMetric)} className="type-td mt-1 h-9 w-full rounded-control border border-line-strong bg-canvas px-2 text-ink">{SENSOR_METRICS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select></label>
              {mode === 'live' && <Button onClick={() => telemetryStore.setMode('record')}>Choose the range on the timeline</Button>}
            </div>
          </div>
        }
        after={<iframe ref={frame} title="Report preview" sandbox="allow-same-origin allow-modals" srcDoc={html} className="min-h-[70dvh] w-full flex-1 border-0 lg:min-h-0" />} />
      <Inspector title="This report" subtitle={title}>
        <InspectorSection><PropertyList items={[['Sections', ids.length], ['Stations', chosen.length], ['Range', `${Math.round((to - from) / 86_400_000)}`, 'days'], ['HTML size', (html.length / 1024).toFixed(0), 'KB']]} /></InspectorSection>
        <InspectorSection title="Always included"><p className="type-caption text-ink-2">The statement of where the readings come from comes first in every report and cannot be removed. The preview is the same page that is downloaded and printed.</p></InspectorSection>
        <InspectorSection title="Engineering reports"><p className="type-caption text-ink-2">A single case, with its inputs, calculation trace and verification, is exported from the design studio.</p></InspectorSection>
      </Inspector>
    </Workspace>
  );
}
