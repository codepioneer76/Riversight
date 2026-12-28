/**
 * Decision support without opinions of its own. The user writes the question, the criteria, their limits and where each
 * limit comes from. The program looks up the values, compares them and says what follows from the user's own rule.
 * It suggests no criterion, no limit and no scale of risk, and calls every outcome preliminary.
 */
import type { ThresholdMetric } from '@/config/demoThresholds';
import { SENSOR_METRICS } from '@/lib/constants';
import type { Nature } from '@/lib/datasets/dataset';

export const TAKES = { latest: 'Latest', highest: 'Highest', lowest: 'Lowest', mean: 'Mean' } as const;
export type Take = keyof typeof TAKES;
export type Subject =
  | { kind: 'reading'; stationId: string; metric: ThresholdMetric; take: Take }
  | { kind: 'run'; runId: string; outputId: string }
  | { kind: 'depth' }
  | { kind: 'typed'; name: string; value: string; unit: string; source: string };
export interface Criterion { id: string; subject: Subject; side: 'atLeast' | 'atMost'; limit: string; /** Where the limit comes from. */ basis: string }
export interface DecisionRecord { at: string; by: string; decided: string; outcome: Outcome; lines: string[] }
export interface Decision {
  id: string; question: string;
  /** Whether every criterion must hold, or one is enough. */
  rule: 'all' | 'any';
  criteria: Criterion[];
  /** What the user says follows, in their own words. */
  ifMet: string; ifNot: string;
  updatedAt: string; records: DecisionRecord[];
}
export const LIMITS = { decisions: 50, criteria: 20, records: 50, risks: 200, levels: 6, classes: 6 } as const;

/** A value for a criterion, as found in the program now. */
export type Found = { ok: true; name: string; value: number; unit: string; nature: Nature; /** Where it comes from, in words. */ from: string } | { ok: false; name: string; why: string };
export type Lookup = (s: Subject) => Found;
export type Outcome = 'met' | 'not-met' | 'unknown';
export const OUTCOMES: Record<Outcome, string> = { met: 'Met', 'not-met': 'Not met', unknown: 'Cannot be judged' };
export interface Judged { criterion: Criterion; found: Found; outcome: Outcome; /** Why it cannot be judged. */ why: string }

const number = (s: string) => (s.trim() === '' ? NaN : Number(s));
export function judge(c: Criterion, look: Lookup): Judged {
  const found = look(c.subject), limit = number(c.limit), out = (outcome: Outcome, why = ''): Judged => ({ criterion: c, found, outcome, why });
  if (!found.ok) return out('unknown', found.why);
  if (!Number.isFinite(limit)) return out('unknown', 'The criterion has no limit yet.');
  if (!c.basis.trim()) return out('unknown', 'Nothing says where the limit comes from.');
  return out((c.side === 'atLeast' ? found.value >= limit : found.value <= limit) ? 'met' : 'not-met');
}
/** With "all", one criterion that fails settles it. With "any", one that holds does. Otherwise every criterion must be known. */
export function conclude(rule: Decision['rule'], judged: readonly Judged[]): Outcome {
  if (judged.length === 0) return 'unknown';
  const has = (o: Outcome) => judged.some((j) => j.outcome === o);
  if (rule === 'all') return has('not-met') ? 'not-met' : has('unknown') ? 'unknown' : 'met';
  return has('met') ? 'met' : has('unknown') ? 'unknown' : 'not-met';
}
const show = (v: number) => String(Number(v.toPrecision(6)));
export const describe = (j: Judged) => `${j.found.name}${j.found.ok ? `: ${show(j.found.value)}${j.found.unit && ` ${j.found.unit}`}` : ''}, must be ${j.criterion.side === 'atLeast' ? 'at least' : 'at most'} ${j.criterion.limit || '(no limit)'}. ${OUTCOMES[j.outcome]}.${j.why && ` ${j.why}`}${j.found.ok ? ` Value: ${j.found.from}.` : ''}${j.criterion.basis && ` Limit: ${j.criterion.basis}.`}`;
/** What a reader must know before using the outcome. */
export function cautions(judged: readonly Judged[]): string[] {
  const of = (n: Nature) => judged.filter((j) => j.found.ok && j.found.nature === n).length, out: string[] = [];
  if (of('simulated')) out.push(`${of('simulated')} of ${judged.length} values ${of('simulated') === 1 ? 'is' : 'are'} simulated, so this says nothing about a real river.`);
  if (of('model')) out.push(`${of('model')} of ${judged.length} values ${of('model') === 1 ? 'comes' : 'come'} from a calculation that nobody has approved for design.`);
  if (of('unstated')) out.push(`Nobody has said how ${of('unstated')} of the values ${of('unstated') === 1 ? 'was' : 'were'} made.`);
  return out;
}

/* ---------- risk, on the user's own scale ---------- */

export const TONES = ['ok', 'info', 'warn', 'crit'] as const;
export type RiskTone = (typeof TONES)[number];
export interface RiskScale { likelihood: string[]; consequence: string[]; classes: Array<{ name: string; tone: RiskTone }>; /** One row for each likelihood: the index of a class, or -1. */ cells: number[][]; basis: string }
export interface Risk { id: string; hazard: string; likelihood: number; consequence: number; /** Why these two levels were chosen. */ grounds: string; response: string; owner: string }
export const NO_SCALE: RiskScale = { likelihood: [], consequence: [], classes: [], cells: [], basis: '' };

/** The class that the user's own table gives, or what is missing. */
export function classify(s: RiskScale, r: Pick<Risk, 'likelihood' | 'consequence' | 'grounds'>): { ok: true; name: string; tone: RiskTone } | { ok: false; why: string } {
  if (!s.basis.trim()) return { ok: false, why: 'The scale does not say where it comes from.' };
  if (!s.likelihood[r.likelihood] || !s.consequence[r.consequence]) return { ok: false, why: 'Choose a likelihood and a consequence.' };
  if (!r.grounds.trim()) return { ok: false, why: 'Say why these levels were chosen.' };
  const c = s.classes[s.cells[r.likelihood]?.[r.consequence] ?? -1];
  return c ? { ok: true, ...c } : { ok: false, why: 'The scale leaves this combination open.' };
}
/** Keeps the table in step with its levels and classes: what was filled in stays, new cells begin open. */
export const fitCells = (s: RiskScale): RiskScale => ({ ...s, cells: s.likelihood.map((_, i) => s.consequence.map((__, j) => { const v = s.cells[i]?.[j] ?? -1; return v >= 0 && v < s.classes.length ? v : -1; })) });

/* ---------- reading what was saved ---------- */

const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
const list = (x: unknown) => (Array.isArray(x) ? x : []);
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
function readSubject(x: unknown): Subject | null {
  const r = rec(x);
  if (r.kind === 'depth') return { kind: 'depth' };
  if (r.kind === 'typed') return { kind: 'typed', name: text(r.name, 160), value: text(r.value, 40), unit: text(r.unit, 40), source: text(r.source, 300) };
  if (r.kind === 'run' && typeof r.runId === 'string' && typeof r.outputId === 'string') return { kind: 'run', runId: r.runId, outputId: r.outputId };
  const metric = SENSOR_METRICS.find((m) => m.key === r.metric)?.key;
  return r.kind === 'reading' && typeof r.stationId === 'string' && metric ? { kind: 'reading', stationId: r.stationId, metric, take: typeof r.take === 'string' && Object.hasOwn(TAKES, r.take) ? (r.take as Take) : 'latest' } : null;
}
export function readDecision(x: unknown): Decision | null {
  const r = rec(x);
  if (typeof r.id !== 'string' || typeof r.question !== 'string') return null;
  return {
    id: r.id, question: text(r.question, 300), rule: r.rule === 'any' ? 'any' : 'all', ifMet: text(r.ifMet, 1000), ifNot: text(r.ifNot, 1000), updatedAt: text(r.updatedAt, 40),
    criteria: list(r.criteria).slice(0, LIMITS.criteria).map(rec).flatMap((c): Criterion[] => { const subject = readSubject(c.subject); return typeof c.id === 'string' && subject ? [{ id: c.id, subject, side: c.side === 'atMost' ? 'atMost' : 'atLeast', limit: text(c.limit, 40), basis: text(c.basis, 300) }] : []; }),
    records: list(r.records).slice(-LIMITS.records).map(rec).flatMap((d): DecisionRecord[] => (typeof d.outcome === 'string' && Object.hasOwn(OUTCOMES, d.outcome) ? [{ at: text(d.at, 40), by: text(d.by, 80), decided: text(d.decided, 1000), outcome: d.outcome as Outcome, lines: list(d.lines).slice(0, LIMITS.criteria).map((l) => text(l, 1500)) }] : [])),
  };
}
export function readScale(x: unknown): RiskScale {
  const r = rec(x), names = (v: unknown) => list(v).slice(0, LIMITS.levels).map((n) => text(n, 60));
  return fitCells({ likelihood: names(r.likelihood), consequence: names(r.consequence), basis: text(r.basis, 300), classes: list(r.classes).slice(0, LIMITS.classes).map(rec).map((c) => ({ name: text(c.name, 60), tone: TONES.find((t) => t === c.tone) ?? 'info' })), cells: list(r.cells).map((row) => list(row).map((v) => (Number.isInteger(v) ? (v as number) : -1))) });
}
export function readRisk(x: unknown): Risk | null {
  const r = rec(x), level = (v: unknown) => (Number.isInteger(v) && (v as number) >= -1 && (v as number) < LIMITS.levels ? (v as number) : -1);
  return typeof r.id === 'string' ? { id: r.id, hazard: text(r.hazard, 300), likelihood: level(r.likelihood), consequence: level(r.consequence), grounds: text(r.grounds, 1000), response: text(r.response, 1000), owner: text(r.owner, 80) } : null;
}
