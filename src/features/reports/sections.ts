import { siteConfig } from '@/config/siteConfig';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { INCIDENT_STATUS, allIncidents } from '@/data/incidentStore';
import { allDecisions } from '@/data/decisionStore';
import { OUTCOMES, classify } from '@/lib/decisions';
import { findStation } from '@/data/stationStore';
import { allDrafts } from '@/data/methodStore';
import { modelCollection } from '@/data/modelStore';
import { refLabel, refMetric, verdict } from '@/lib/analysis/models';
import { NOTE_TAGS, allNotes } from '@/features/research/notesStore';
import { scenarioStore as caseStore } from '@/features/river-training/scenarioStore';
import { indicators } from '@/features/scenarios/indicators';
import { describeEvent } from '@/lib/events/shelf';
import { archiveEvents } from '@/hooks/telemetryStore';
import { QUALITY_DEFAULTS, checkQuality } from '@/lib/analysis/quality';
import { SENSOR_METRICS } from '@/lib/constants';
import { NATURES } from '@/lib/datasets/dataset';
import { formatDuration } from '@/lib/formatters';
import { HYDRAULIC_CASES, HYDRAULIC_METHODS } from '@/lib/hydraulics/hds4';
import { analyseNavigation } from '@/lib/reach/navigation';
import type { Block } from '@/lib/report/document';
import type { ReachStation } from '@/lib/reach/syntheticReach';
import { REFERENCE_CASES, compileDraft, summarise as summariseCases, verifyCase, type MethodologyDefinition, type ReferenceCase } from '@/lib/river-training';
import { describeLimit, isDemoRule, limitLines, type RuleBook } from '@/lib/rules/rules';
import { between, coverage, measureIn, pointsOf, type Archive } from '@/lib/series/archive';
import { chartRows } from '@/lib/series/prepare';
import { axisLabel, axisTicks, formatMoment } from '@/lib/timeAxis';
import { summarise } from '@/lib/stats';
import type { Station } from '@/types/station';
import type { RiverScenario } from '@/data/scenarioStore';

export interface ReportContext {
  stations: Station[]; from: number; to: number; metric: ThresholdMetric; archive: Archive; rules: RuleBook; scenarios: RiverScenario[];
  reach: { stations: ReachStation[]; name: string; stage: number; fall: number; channelWidth: number; draught: number; clearance: number };
}
export const SECTIONS = {
  sources: { label: 'Data sources', detail: 'Datasets behind each station, and their coverage' },
  statistics: { label: 'Station statistics', detail: 'Lowest, mean and highest values in the chosen range' },
  chart: { label: 'Chart of one measure', detail: 'Up to six stations over the chosen range' },
  rules: { label: 'Alert rules', detail: 'Limits in force and where each comes from' },
  events: { label: 'Limit events', detail: 'Every crossing in the chosen range' },
  incidents: { label: 'Incidents', detail: 'Status, responsible person and log' },
  quality: { label: 'Data checks', detail: 'Stuck values, spikes and gaps' },
  models: { label: 'Forecast models', detail: 'Every trained model, its data and its test' },
  scenarios: { label: 'Scenario comparison', detail: 'Main figures of every river scenario' },
  decisions: { label: 'Decisions and risks', detail: 'What was recorded, and risks on your own scale' },
  depth: { label: 'Navigable depth', detail: 'Shallowest sections of the reach in use' },
  cases: { label: 'Engineering cases', detail: 'Cases saved in the design studio' },
  verification: { label: 'Verification', detail: 'Reruns every worked example now' },
  notes: { label: 'Research notes', detail: 'Notes and their sources' },
} as const;
export type SectionId = keyof typeof SECTIONS;
export const SECTION_IDS = Object.keys(SECTIONS) as SectionId[];

const short = (s: { name: string } | undefined) => s?.name.replace(' Station', '') ?? 'Unknown station';
const slice = (id: string, m: ThresholdMetric, c: ReportContext) => pointsOf(between(c.archive.rows(id), c.from, c.to), m);
const none = (text: string): Block => ({ type: 'text', text });

const BUILD: Record<SectionId, (c: ReportContext) => Block[]> = {
  sources: (c) => c.stations.length === 0 ? [none('No station was chosen.')] : c.archive.kind === 'simulated' ? [none('Every reading comes from a formula in the program. No instrument, survey or gauge record is behind it.')] : [{ type: 'table', caption: 'Datasets', head: ['Station', 'Dataset', 'Source', 'Values are', 'Last reading'], rows: c.stations.flatMap((s) => c.archive.sources(s.id).map((d) => [short(s), d.name, d.source, NATURES[d.nature], formatMoment(d.latest)])) },
    { type: 'table', caption: 'Readings in the range', head: ['Station', 'Measure', 'Readings', 'Usual step', 'Share present'], numeric: [2, 4], rows: c.stations.flatMap((s) => SENSOR_METRICS.filter((m) => s.sensors.includes(m.key)).map((m) => { const p = slice(s.id, m.key, c), step = c.archive.step(s.id, m.key); return [short(s), m.label, p.length, formatDuration(step), `${Math.round(coverage(p, c.from, c.to, step) * 100)}%`]; })) }],
  statistics: (c) => c.stations.length === 0 ? [none('No station was chosen.')] : c.stations.map((s): Block => ({ type: 'table', caption: s.name, head: ['Measure', 'Unit', 'Lowest', 'Mean', 'Highest'], numeric: [2, 3, 4],
    rows: s.status !== 'active' ? [['Not reporting', '', '', '', '']] : SENSOR_METRICS.filter((m) => s.sensors.includes(m.key)).map((x) => measureIn(c.archive, x.key)).map((m) => { const v = summarise(slice(s.id, m.key, c).map((r) => r.v)); return !v ? [m.label, m.unit, 'No readings', '', ''] : [m.label, m.unit, v.min.toFixed(m.decimals), v.mean.toFixed(m.decimals), v.max.toFixed(m.decimals)]; }) })),
  chart: (c) => {
    const m = SENSOR_METRICS.find((x) => x.key === c.metric)!, drawn = c.stations.filter((s) => s.status === 'active' && s.sensors.includes(c.metric)).slice(0, 6);
    // One limit line only when every station drawn is judged by the same one.
    const lines = drawn.map((s) => limitLines(c.rules.for(s.id, c.metric)).find((l) => l.severity === 'warning')), L = lines.length > 0 && lines.every((l) => l?.label === lines[0]?.label) ? lines[0] : undefined;
    return [{ type: 'figure', caption: m.label, unit: m.unit, ...(L && { limit: { value: L.value, label: L.label } }), xLabels: axisTicks(c.from, c.to).map((t): [number, string] => [t, axisLabel(t, c.from, c.to)]),
      series: drawn.map((s) => ({ name: short(s), points: chartRows({ v: slice(s.id, c.metric, c) }, c.archive.step(s.id, c.metric), 350).flatMap((r): Array<[number, number]> => (r.v === null ? [] : [[r.x, r.v]])) })) }];
  },
  rules: (c) => c.rules.rules.length === 0 ? [none('No rule was in force, so no value was called normal, warning or critical.')] : [{ type: 'table', caption: 'Rules in force', head: ['Rule', 'Measure', 'Met when', 'Severity', 'Basis'], rows: c.rules.rules.map((r) => { const m = SENSOR_METRICS.find((x) => x.key === r.metric)!; return [r.name, m.label, `${describeLimit(r)} ${m.unit}, ${r.hold} in a row`, r.severity, r.basis]; }) }, ...(c.rules.rules.some(isDemoRule) ? [none('Demonstration limits have no source. They must not be used to judge a real river.')] : [])],
  events: (c) => {
    if (c.rules.rules.length === 0) return [none('No rule was in force, so no event could be found.')];
    const list = archiveEvents(c.archive, c.stations, c.rules).filter((e) => e.timestamp >= c.from && e.timestamp <= c.to);
    return list.length === 0 ? [none('No limit was crossed in this range.')] : [{ type: 'table', caption: `${list.length} events${list.length > 100 ? ', first 100 shown' : ''}`, head: ['Time', 'Station', 'Event'], rows: list.sort((a, b) => a.timestamp - b.timestamp).slice(0, 100).map((e) => [formatMoment(e.timestamp), short(findStation(e.stationId)), describeEvent(e)]) }];
  },
  incidents: () => { const list = allIncidents(); return list.length === 0 ? [none('No incident has been opened.')] : [{ type: 'table', caption: 'Incidents', head: ['Title', 'Status', 'Severity', 'Responsible', 'Cause', 'What was done', 'Latest entry'], rows: list.map((i) => [i.title, INCIDENT_STATUS[i.status], i.severity, i.owner || 'Nobody yet', i.cause || 'Not stated', i.outcome || 'Not stated', i.notes[0]?.text ?? '']) }]; },
  quality: (c) => {
    const rows = c.stations.flatMap((s) => SENSOR_METRICS.filter((m) => s.sensors.includes(m.key)).flatMap((m) => checkQuality(slice(s.id, m.key, c), c.archive.step(s.id, m.key), { ...QUALITY_DEFAULTS, zeroIsNormal: m.key === 'rainfall' }).map((f) => [short(s), m.label, formatMoment(f.from), f.detail])));
    return rows.length === 0 ? [none('The checks found nothing unusual.')] : [{ type: 'table', caption: `Values to look at${rows.length > 200 ? `, first 200 of ${rows.length}` : ''}`, head: ['Station', 'Measure', 'From', 'What was found'], rows: rows.slice(0, 200) }, none('Flags only. No reading was changed.')];
  },
  scenarios: (c) => { const s = c.stations.find((x) => !x.own); if (!s) return [none('River scenarios rescale the synthetic record, so they need a demonstration station.')]; const all = c.scenarios.slice(0, 6), f = all.map((x) => indicators(s.id, x.shape)); return [{ type: 'table', caption: `At ${s.name}, whole 90-day synthetic record`, head: ['Indicator', 'Unit', ...all.map((x) => x.name)], numeric: all.map((_, i) => i + 2), rows: f[0].map((x, i) => [x.label, x.unit, ...f.map((g) => g[i].value.toFixed(x.decimals))]) }, none('Scenarios rescale drawn curves. They do not predict what a river would do.')]; },
  decisions: () => {
    const { decisions, risks, scale } = allDecisions(), records = decisions.flatMap((d) => d.records.map((r) => [r.at.slice(0, 10), d.question, OUTCOMES[r.outcome], r.decided, r.by]));
    return [
      records.length === 0 ? none('No decision has been recorded.') : { type: 'table', caption: 'Recorded decisions', head: ['Date', 'Question', 'Outcome by the criteria', 'Decided', 'By'], rows: records.sort((a, b) => a[0].localeCompare(b[0])) },
      ...(risks.length === 0 ? [] : [{ type: 'table' as const, caption: `Risks, on a scale from ${scale.basis || 'a source that is not stated'}`, head: ['Hazard', 'Likelihood', 'Consequence', 'Class', 'Why', 'What will be done', 'Responsible'], rows: risks.map((r) => { const k = classify(scale, r); return [r.hazard, scale.likelihood[r.likelihood] ?? '', scale.consequence[r.consequence] ?? '', k.ok ? k.name : k.why, r.grounds, r.response, r.owner]; }) }]),
      none('Criteria, limits and the scale of risk were written by the user. RIVERSIGHT compared the values and suggested nothing. Preliminary, not reviewed.'),
    ];
  },
  depth: (c) => {
    const { stage, fall, channelWidth, draught, clearance } = c.reach, need = draught + clearance;
    const list = analyseNavigation(c.reach.stations, channelWidth, need, stage, fall)?.profile.toSorted((a, b) => a.depth - b.depth);
    if (!list) return [none(`The channel is ${channelWidth} m wide, which is wider than a section of this reach.`)];
    return [none(`${c.reach.name}. Channel ${channelWidth} m wide, water level ${stage.toFixed(1)} m${fall > 0 ? ` at the first section, falling ${fall} m in each km` : ', taken as level along the reach'}, draught ${draught} m and clearance ${clearance} m, so ${need.toFixed(1)} m is needed. ${list.filter((x) => x.depth < need).length} of ${list.length} sections are too shallow.`), { type: 'table', caption: 'Five shallowest sections', head: ['Chainage, m', 'Depth, m', 'Compared with need'], numeric: [0, 1], rows: list.slice(0, 5).map((x) => [x.chainage, x.depth.toFixed(2), x.depth < need ? `${(need - x.depth).toFixed(2)} m short` : 'Enough']) }];
  },
  cases: () => { const list = caseStore.getSnapshot().scenarios; return list.length === 0 ? [none('No engineering case has been saved.')] : [{ type: 'table', caption: 'Engineering cases', head: ['Case', 'River', 'Reach', 'Last changed'], rows: list.map((s) => [s.name, s.river || 'Not given', s.reach || 'Not given', s.updatedAt.slice(0, 10)]) }, none('Case results and calculation traces are exported from the design studio, one report for each case.')]; },
  verification: () => {
    const row = (name: string, methods: MethodologyDefinition[], cases: ReferenceCase[]) => { const r = cases.map((k) => verifyCase(methods.find((m) => m.id === k.methodologyId)!, k)), n = summariseCases(r); return [name, cases.length, cases.length === 0 ? 'Not verified: no examples supplied' : n.verified ? 'All reproduced' : `${n.failed} failed`]; };
    return [{ type: 'table', caption: 'Worked examples', head: ['Method', 'Examples', 'Outcome'], numeric: [1], rows: [row('River training works (professor’s methodology)', [], REFERENCE_CASES), row('Open-channel hydraulics, FHWA HDS-4', HYDRAULIC_METHODS, HYDRAULIC_CASES), ...allDrafts().flatMap((d) => { const k = compileDraft(d); return k.method ? [row(`${d.title} (typed in, under review)`, [k.method], k.cases)] : []; })] }, none('Reproducing published examples shows that the program follows the method. It does not show that a design is safe in a real river.')];
  },
  models: () => {
    const list = modelCollection.getSnapshot();
    return list.length === 0 ? [none('No model has been trained.')] : [{ type: 'table', caption: 'Trained models, each tested on a period after its training', head: ['Model', 'Reads', 'Trained on', 'Training', 'Test', 'Ahead', 'Error', 'No change', 'Best simple method'], numeric: [6, 7, 8],
      rows: list.map((m) => { const x = refMetric(m.target), v = verdict(m), n = (y: number) => `${y.toFixed(x.decimals + 1)} ${x.unit}`; return [m.name, m.inputs.map(refLabel).join('; '), m.data.kind === 'simulated' ? 'Simulated readings' : m.data.sources.map((s) => `${s.name} (${NATURES[s.nature].toLowerCase()})`).join('; '), `${formatMoment(m.fit.from)} to ${formatMoment(m.check.to)}`, `${formatMoment(m.test.from)} to ${formatMoment(m.test.to)}`, formatDuration(m.step * m.model.horizon), n(v.mae), n(v.still), `${n(v.best.mae)} (${v.best.label.toLowerCase()})`]; }) },
      none('Errors are mean absolute errors at the furthest step ahead. The models are statistical and hold no river physics. They are not flood or navigation warnings.')];
  },
  notes: () => { const list = allNotes(); return list.length === 0 ? [none('No notes have been written.')] : list.flatMap((n): Block[] => [{ type: 'text', text: `${n.title} (${NOTE_TAGS[n.tag].toLowerCase()})${n.source ? `. Source: ${n.source}` : ''}\n${n.text}` }]); },
};

export const buildSections = (ids: SectionId[], c: ReportContext): Block[] => ids.flatMap((id): Block[] => [{ type: 'heading', text: SECTIONS[id].label }, ...BUILD[id](c)]);

/** Always at the start, and it cannot be switched off. */
export const dataStatement = (kind: Archive['kind']): Block => ({ type: 'notice', text: kind === 'imported' ? `The river readings in this report were imported by the user. ${siteConfig.name} has not checked them against any instrument, and the source of each is what the user stated. Limits are the user’s own rules. Do not use this report for navigation, flood warning or design without an independent check.` : `All river readings in this report are simulated by ${siteConfig.name}. They describe no real river, and the limits are demonstration values unless a rule in this report says otherwise. Do not use this report for navigation, flood warning or design.` });
