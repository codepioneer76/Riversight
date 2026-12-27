import type { Block, ReportDocument } from '../report/document';
import { runCalculation } from './engine';
import { MOST_SLIPS, NOT_TRIED, type Scrutiny } from './scrutiny';
import type { MethodologyDefinition } from './types';
import { summarise, verifyCase, type ExpectedValue, type ReferenceCase } from './verification';

const unit = (u: string) => (u === '1' ? '' : ` ${u}`);
const show = (v: number | null, d = 7) => (v === null ? 'none' : String(Number(v.toPrecision(d))));
const within = (e: ExpectedValue) => [e.tolerance.absolute !== undefined ? `${e.tolerance.absolute}${unit(e.unit)}` : '', e.tolerance.relative !== undefined ? `${show(e.tolerance.relative * 100)} %` : ''].filter(Boolean).join(' and ');

export interface VerificationReportInput { method: MethodologyDefinition; cases: readonly ReferenceCase[]; /** Mark of the method's contents, if it was typed in. */ mark: string | null; producedAt: string; appVersion: string; author: string; /** What the examples cover, if it was looked into. */ scrutiny?: Scrutiny | null }

/**
 * The complete record of numerical verification: every published answer beside the calculated one, both errors,
 * the tolerance and its reason, and every intermediate step, so that a reader can follow it by hand.
 */
export function verificationDocument({ method: m, cases, mark, producedAt, appVersion, author, scrutiny }: VerificationReportInput): ReportDocument {
  const reports = cases.map((c) => verifyCase(m, c)), n = summarise(reports), blocks: Block[] = [
    { type: 'notice', text: 'This is numerical verification. It shows whether the program reproduces published answers. It does not show that a design is safe or suitable in a real river; that is engineering validation and needs field evidence and a qualified engineer.' },
    { type: 'heading', text: 'Outcome' },
    { type: 'text', text: cases.length === 0 ? 'Not verified: no solved examples have been entered.' : `${n.passed} of ${cases.length} solved examples reproduced within the stated tolerances. ${n.failed} not reproduced. ${n.notRun} not run.` },
    { type: 'text', text: m.status === 'approved' ? 'The method is marked as approved.' : 'The method is under review. Its results must not be used for design.' },
  ];
  if (cases.length) blocks.push({ type: 'table', caption: 'Summary', head: ['Example', 'Source', 'Answers', 'Largest relative error', 'Outcome'], numeric: [2, 3], rows: reports.map((r) => { const e = r.comparisons.flatMap((c) => (c.relativeError === null ? [] : [c.relativeError])); return [r.title, r.source.locator, r.comparisons.length, e.length ? `${show(Math.max(...e) * 100, 3)} %` : 'none', { passed: 'Reproduced', failed: 'NOT reproduced', 'not-run': 'Not run' }[r.outcome]]; }) });
  if (scrutiny) blocks.push(...scrutinyBlocks(scrutiny));
  if (m.assumptions?.length) blocks.push({ type: 'heading', text: 'Assumptions of the method' }, { type: 'table', caption: 'Assumptions', head: ['Assumption', 'Source'], rows: m.assumptions.map((a) => [a.text, a.source.locator]) });

  cases.forEach((c, i) => {
    const r = reports[i], run = runCalculation(m, c.inputs);
    blocks.push({ type: 'heading', text: `Example ${i + 1}: ${c.title}` }, { type: 'text', text: `${c.source.locator}. ${r.outcome === 'passed' ? 'Every answer is within its tolerance.' : r.outcome === 'failed' ? 'At least one answer is outside its tolerance.' : 'Not run.'}${r.message ? ` ${r.message}` : ''}` });
    blocks.push({ type: 'table', caption: 'Given values', head: ['Symbol', 'Name', 'Value', 'Source'], rows: m.parameters.map((p) => { const q = c.inputs[p.id]; return [p.symbol, p.name, q ? `${q.value}${unit(q.unit)}` : 'missing', p.source.locator]; }) });
    if (r.comparisons.length) blocks.push({ type: 'table', caption: 'Published and calculated answers', head: ['Result', 'Published', 'Calculated', 'Absolute error', 'Relative error', 'Allowed', 'Why this tolerance', 'Outcome'], numeric: [1, 2, 3, 4], rows: r.comparisons.map((x, k) => [x.resultId, `${x.expected.value}${unit(x.expected.unit)}`, x.actual === null ? 'none' : `${show(x.actual)}${unit(x.expected.unit)}`, show(x.absoluteError, 3), x.relativeError === null ? 'not defined' : `${show(x.relativeError * 100, 3)} %`, within(c.expected[k]), x.toleranceReason, x.passed ? 'Within' : 'OUTSIDE']) });
    if (run.trace.length) blocks.push({ type: 'table', caption: 'Steps of the calculation', head: ['Step', 'Equation as printed', 'With', 'Result', 'Source'], rows: run.trace.map((t) => [t.title, t.equation, t.inputs.map((q) => `${q.symbol} = ${show(q.value)}${unit(q.unit)}`).join('; ') || 'given by the source', `${t.result.symbol} = ${show(t.result.value)}${unit(t.result.unit)}${t.convergence ? `, ${t.convergence.iterations} of at most ${t.convergence.most} iterations to within ${show(t.convergence.tolerance, 2)}, residual ${show(t.convergence.residual, 2)}` : ''}`, t.source.locator]) });
    const read = run.trace.flatMap((t) => t.lookups ?? []);
    if (read.length) blocks.push({ type: 'table', caption: 'Values read from tables and charts', head: ['Read from', 'Entered with', 'Value', 'Source'], rows: read.map((l) => [`${l.name} (${l.kind})`, l.z === null ? show(l.x) : `${show(l.x)}; ${show(l.z)}`, show(l.y), l.locator]) });
    if (run.status === 'completed') for (const l of run.curves) blocks.push({ type: 'table', caption: `List: ${l.title} (${l.equation}, ${l.source.locator})`, head: [`${l.along.name}${unit(l.along.unit)}`, `${l.title}${unit(l.unit)}`], numeric: [0, 1], rows: l.points.map((p) => [show(p.x), show(p.y)]) });
    if (run.status === 'completed' || run.status === 'failed') if (run.checks.length) blocks.push({ type: 'table', caption: 'Conditions', head: ['Condition', 'Comparison', 'Outcome', 'Source'], rows: run.checks.map((k) => [k.title, k.text, k.holds ? 'Met' : 'NOT met', k.source.locator]) });
    if (c.notes?.length) blocks.push({ type: 'text', text: `What was found: ${c.notes.join(' ')}` });
    else if (r.outcome === 'failed') blocks.push({ type: 'notice', text: 'This difference has not been explained yet. Check the transcription, then the original page. Never change a coefficient to make the answer fit.' });
  });
  return {
    title: `Numerical verification of ${m.title}`, author, blocks,
    details: [['Method', `${m.title}, version ${m.version}`], ...(mark ? [['Contents mark', mark] as [string, string]] : []), ['Reference', m.reference ? `${m.reference.authors}, ${m.reference.title}, ${m.reference.edition}, ${m.reference.year}` : 'Not supplied'], ['Calculated with', `RIVERSIGHT ${appVersion}`], ['Produced', producedAt.slice(0, 16).replace('T', ' ')]],
  };
}

const COVER = { compared: 'Compared with a printed answer', carried: 'Only feeds a compared answer', untested: 'NOT tested' } as const;
/** How much the examples prove: what they cover, and which deliberate mistakes they would have let through. */
export function scrutinyBlocks(s: Scrutiny): Block[] {
  const missed = s.slips.filter((x) => !x.caught), list = (title: string, items: string[]): Block[] => (items.length ? [{ type: 'text', text: `${title}: ${items.join('; ')}.` }] : []);
  return [
    { type: 'heading', text: 'How much the examples prove' },
    { type: 'text', text: `Single mistakes were put into copies of the method: a number 5% off, a wrong sign or operation, a neighbouring symbol. The examples would have caught ${s.slips.length - missed.length} of ${s.slips.length}${s.possible > MOST_SLIPS ? `, out of ${s.possible} possible ones` : ''}. ${NOT_TRIED}` },
    { type: 'table', caption: 'What each example answer covers', head: ['Result', 'Name', 'Tested how'], rows: s.results.map((r) => [r.id, r.name, COVER[r.cover]]) },
    ...(missed.length ? [{ type: 'table' as const, caption: 'Mistakes that no example would have caught', head: ['Where', 'Mistake'], rows: missed.map((x) => [x.where, x.what]) }] : []),
    ...list('Suspicious answers', s.fixed.map((t) => t.replace(/\.$/, ''))), ...list('Cases that no example covers', s.unreached.map((t) => t.replace(/\.$/, ''))), ...list('Inputs that change no compared answer', s.idle),
    ...(s.wide.length ? [{ type: 'table' as const, caption: 'Tolerances wider than the last printed digit', head: ['Example', 'Result', 'Times wider', 'Reason given'], numeric: [2], rows: s.wide.map((w) => [w.example, w.id, show(w.times, 3), w.reason]) }] : []),
  ];
}
