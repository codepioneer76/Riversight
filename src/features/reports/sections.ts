import { siteConfig } from '@/config/siteConfig';
import { DEMO_THRESHOLDS, type ThresholdMetric } from '@/config/demoThresholds';
import { INCIDENT_STATUS, allIncidents } from '@/data/incidentStore';
import { findStation } from '@/data/mockStations';
import { allDrafts } from '@/data/methodStore';
import { NOTE_TAGS, allNotes } from '@/features/research/notesStore';
import { scenarioStore as caseStore } from '@/features/river-training/scenarioStore';
import { indicators } from '@/features/scenarios/indicators';
import { describeEvent } from '@/features/command/EventList';
import { recordEvents } from '@/hooks/telemetryStore';
import { QUALITY_DEFAULTS, checkQuality } from '@/lib/analysis/quality';
import { SENSOR_METRICS } from '@/lib/constants';
import { formatRecordTime } from '@/lib/formatters';
import { HYDRAULIC_CASES, HYDRAULIC_METHODS } from '@/lib/hydraulics/hds4';
import { analyseNavigation } from '@/lib/reach/navigation';
import type { Block } from '@/lib/report/document';
import type { ReachStation } from '@/lib/reach/syntheticReach';
import { REFERENCE_CASES, compileDraft, summarise as summariseCases, verifyCase, type MethodologyDefinition, type ReferenceCase } from '@/lib/river-training';
import { DAY, HOUR, recordFor, type RecordShape } from '@/lib/simulation/record';
import { summarise } from '@/lib/stats';
import type { Station } from '@/types/station';
import type { RiverScenario } from '@/data/scenarioStore';

export interface ReportContext {
  stations: Station[]; from: number; to: number; metric: ThresholdMetric; shape: RecordShape; scenarios: RiverScenario[];
  reach: { stations: ReachStation[]; name: string; stage: number; channelWidth: number; draught: number; clearance: number };
}
export const SECTIONS = {
  statistics: { label: 'Station statistics', detail: 'Lowest, mean and highest values in the chosen range' },
  chart: { label: 'Chart of one measure', detail: 'Up to six stations over the chosen range' },
  events: { label: 'Limit events', detail: 'Every crossing in the chosen range' },
  incidents: { label: 'Incidents', detail: 'Status, responsible person and log' },
  quality: { label: 'Data checks', detail: 'Stuck values, spikes and gaps' },
  scenarios: { label: 'Scenario comparison', detail: 'Main figures of every river scenario' },
  depth: { label: 'Navigable depth', detail: 'Shallowest sections of the reach in use' },
  cases: { label: 'Engineering cases', detail: 'Cases saved in the design studio' },
  verification: { label: 'Verification', detail: 'Reruns every worked example now' },
  notes: { label: 'Research notes', detail: 'Notes and their sources' },
} as const;
export type SectionId = keyof typeof SECTIONS;
export const SECTION_IDS = Object.keys(SECTIONS) as SectionId[];

const short = (s: { name: string } | undefined) => s?.name.replace(' Station', '') ?? 'Unknown station';
const slice = (id: string, c: ReportContext) => recordFor(id, c.shape).slice(c.from / HOUR, c.to / HOUR + 1);
const none = (text: string): Block => ({ type: 'text', text });

const BUILD: Record<SectionId, (c: ReportContext) => Block[]> = {
  statistics: (c) => c.stations.length === 0 ? [none('No station was chosen.')] : c.stations.map((s): Block => ({ type: 'table', caption: s.name, head: ['Measure', 'Unit', 'Lowest', 'Mean', 'Highest'], numeric: [2, 3, 4],
    rows: s.status !== 'active' ? [['Not reporting', '', '', '', '']] : SENSOR_METRICS.filter((m) => s.sensors.includes(m.key)).map((m) => { const v = summarise(slice(s.id, c).map((r) => r[m.key]))!; return [m.label, m.unit, v.min.toFixed(m.decimals), v.mean.toFixed(m.decimals), v.max.toFixed(m.decimals)]; }) })),
  chart: (c) => {
    const m = SENSOR_METRICS.find((x) => x.key === c.metric)!, every = Math.max(1, Math.round((c.to - c.from) / HOUR / 350));
    const days = (c.to - c.from) / DAY, step = days > 45 ? 15 : days > 14 ? 5 : days > 6 ? 2 : 1, first = Math.ceil(c.from / DAY / step) * step;
    const L = DEMO_THRESHOLDS[c.metric];
    return [{ type: 'figure', caption: m.label, unit: m.unit, limit: { value: L.warning, label: `Demonstration warning ${L.warning}` }, xLabels: Array.from({ length: Math.floor((c.to / DAY - first) / step) + 1 }, (_, i): [number, string] => [(first + i * step) * DAY, `Day ${first + i * step}`]),
      series: c.stations.filter((s) => s.status === 'active' && s.sensors.includes(c.metric)).slice(0, 6).map((s) => ({ name: short(s), points: slice(s.id, c).filter((_, i) => i % every === 0).map((r): [number, number] => [r.timestamp, r[c.metric]]) })) }];
  },
  events: (c) => {
    const list = recordEvents(c.stations, c.shape).filter((e) => e.timestamp >= c.from && e.timestamp <= c.to);
    return list.length === 0 ? [none('No limit was crossed in this range.')] : [{ type: 'table', caption: `${list.length} events${list.length > 100 ? ', first 100 shown' : ''}`, head: ['Time', 'Station', 'Event'], rows: list.sort((a, b) => a.timestamp - b.timestamp).slice(0, 100).map((e) => [formatRecordTime(e.timestamp), short(findStation(e.stationId)), describeEvent(e)]) }];
  },
  incidents: () => { const list = allIncidents(); return list.length === 0 ? [none('No incident has been opened.')] : [{ type: 'table', caption: 'Incidents', head: ['Title', 'Status', 'Severity', 'Responsible', 'Latest entry'], rows: list.map((i) => [i.title, INCIDENT_STATUS[i.status], i.severity, i.owner || 'Nobody yet', i.notes[0]?.text ?? '']) }]; },
  quality: (c) => {
    const rows = c.stations.flatMap((s) => SENSOR_METRICS.filter((m) => s.sensors.includes(m.key)).flatMap((m) => checkQuality(slice(s.id, c).map((r) => ({ t: r.timestamp, v: r[m.key] })), HOUR, { ...QUALITY_DEFAULTS, zeroIsNormal: m.key === 'rainfall' }).map((f) => [short(s), m.label, formatRecordTime(f.from), f.detail])));
    return rows.length === 0 ? [none('The checks found nothing unusual.')] : [{ type: 'table', caption: 'Values to look at', head: ['Station', 'Measure', 'From', 'What was found'], rows }, none('Flags only. No reading was changed.')];
  },
  scenarios: (c) => { const s = c.stations[0]; if (!s) return [none('No station was chosen.')]; const all = c.scenarios.slice(0, 6), f = all.map((x) => indicators(s.id, x.shape)); return [{ type: 'table', caption: `At ${s.name}, whole 90-day record`, head: ['Indicator', 'Unit', ...all.map((x) => x.name)], numeric: all.map((_, i) => i + 2), rows: f[0].map((x, i) => [x.label, x.unit, ...f.map((g) => g[i].value.toFixed(x.decimals))]) }, none('Scenarios rescale drawn curves. They do not predict what a river would do.')]; },
  depth: (c) => {
    const { stage, channelWidth, draught, clearance } = c.reach, need = draught + clearance;
    const list = analyseNavigation(c.reach.stations, channelWidth, need, stage)?.profile.toSorted((a, b) => a.depth - b.depth);
    if (!list) return [none(`The channel is ${channelWidth} m wide, which is wider than a section of this reach.`)];
    return [none(`${c.reach.name}. Channel ${channelWidth} m wide, water level ${stage.toFixed(1)} m, draught ${draught} m and clearance ${clearance} m, so ${need.toFixed(1)} m is needed. ${list.filter((x) => x.depth < need).length} of ${list.length} sections are too shallow.`), { type: 'table', caption: 'Five shallowest sections', head: ['Chainage, m', 'Depth, m', 'Compared with need'], numeric: [0, 1], rows: list.slice(0, 5).map((x) => [x.chainage, x.depth.toFixed(2), x.depth < need ? `${(need - x.depth).toFixed(2)} m short` : 'Enough']) }];
  },
  cases: () => { const list = caseStore.getSnapshot().scenarios; return list.length === 0 ? [none('No engineering case has been saved.')] : [{ type: 'table', caption: 'Engineering cases', head: ['Case', 'River', 'Reach', 'Last changed'], rows: list.map((s) => [s.name, s.river || 'Not given', s.reach || 'Not given', s.updatedAt.slice(0, 10)]) }, none('Case results and calculation traces are exported from the design studio, one report for each case.')]; },
  verification: () => {
    const row = (name: string, methods: MethodologyDefinition[], cases: ReferenceCase[]) => { const r = cases.map((k) => verifyCase(methods.find((m) => m.id === k.methodologyId)!, k)), n = summariseCases(r); return [name, cases.length, cases.length === 0 ? 'Not verified: no examples supplied' : n.verified ? 'All reproduced' : `${n.failed} failed`]; };
    return [{ type: 'table', caption: 'Worked examples', head: ['Method', 'Examples', 'Outcome'], numeric: [1], rows: [row('River training works (professor’s methodology)', [], REFERENCE_CASES), row('Open-channel hydraulics, FHWA HDS-4', HYDRAULIC_METHODS, HYDRAULIC_CASES), ...allDrafts().flatMap((d) => { const k = compileDraft(d); return k.method ? [row(`${d.title} (typed in, under review)`, [k.method], k.cases)] : []; })] }, none('Reproducing published examples shows that the program follows the method. It does not show that a design is safe in a real river.')];
  },
  notes: () => { const list = allNotes(); return list.length === 0 ? [none('No notes have been written.')] : list.flatMap((n): Block[] => [{ type: 'text', text: `${n.title} (${NOTE_TAGS[n.tag].toLowerCase()})${n.source ? `. Source: ${n.source}` : ''}\n${n.text}` }]); },
};

export const buildSections = (ids: SectionId[], c: ReportContext): Block[] => ids.flatMap((id): Block[] => [{ type: 'heading', text: SECTIONS[id].label }, ...BUILD[id](c)]);

/** Always at the start, and it cannot be switched off. */
export const DATA_STATEMENT: Block = { type: 'notice', text: `All river readings in this report are simulated by ${siteConfig.name}. They describe no real river, and the limits are demonstration values. Do not use this report for navigation, flood warning or design.` };
