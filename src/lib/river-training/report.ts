import type { CalculationResult } from './engine';
import type { Scenario } from './scenario';
import type { MethodologyDefinition, SourceReference } from './types';
import { summarise, type CaseReport } from './verification';

const DISCLAIMER = 'This is research software output. It is not an approved river design. Matching published examples shows that the method was programmed correctly, not that a design is safe or suitable for a real river.';

const cell = (x: string | number) => String(x).replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ').replace(/</g, '&lt;');
const table = (head: string[], rows: Array<Array<string | number>>) =>
  [head, head.map(() => '---'), ...rows].map((r, i) => `| ${r.map((c) => (i === 1 ? c : cell(c))).join(' | ')} |`).join('\n');
const cite = (s: SourceReference) => `${s.documentId}, ${s.locator}${s.note ? ` (${s.note})` : ''}`;

export interface ReportInput {
  scenario: Scenario;
  methodology: MethodologyDefinition;
  result: CalculationResult;
  verification: CaseReport[];
  dataChangedAt: string;
  appVersion: string;
  attribution: string;
  /** Identifies the method, the inputs and the version together. See runMark. */
  mark?: string;
}

/** Plain Markdown. States what was not done as clearly as what was. */
export function buildReport({ scenario: s, methodology: m, result, verification, dataChangedAt, appVersion, attribution, mark }: ReportInput): string {
  const out: string[] = [
    '**RIVERSIGHT** research report', `# ${cell(s.name)}`, DISCLAIMER, '## Record',
    table(['Item', 'Value'], [
      ['River', s.river || 'Not entered'], ['Reach', s.reach || 'Not entered'], ['Data last changed', dataChangedAt], ['RIVERSIGHT version', appVersion],
      ['Method', `${m.title}, version ${m.version}`], ['Method status', m.status], ...(mark ? [['Repeat mark', `${mark}. The same method, inputs and version give this mark again, and the same digits`]] : []),
      ['Reference', m.reference ? `${m.reference.authors}, ${m.reference.title}, ${m.reference.edition}, ${m.reference.year}` : 'Not supplied'],
    ]),
    ...(m.assumptions?.length ? ['## Assumptions of the method', table(['Assumption', 'Source'], m.assumptions.map((a) => [a.text, cite(a.source)]))] : []),
    '## Site data',
    s.data.length ? table(['Item', 'Value', 'Unit', 'Source'], s.data.map((d) => [d.name, d.value, d.unit === '1' ? 'none' : d.unit, d.source])) : 'No site data entered.',
    '## Calculation',
  ];

  if (result.status === 'awaiting-methodology') out.push('Not performed. The reference methodology has not been supplied.');
  else if (result.status === 'invalid-input') out.push('Not performed. The inputs need correction.');
  else {
    if (m.status !== 'approved') out.push('This method is still under review. Do not rely on these results.');
    if (result.status === 'failed') out.push(`Stopped at step "${cell(result.failure.stepId)}": ${cell(result.failure.message)}`);
    out.push('### Inputs', table(['Input', 'As given', 'As used', 'Source'], result.given.map((g) => [`${g.name}, ${g.symbol}`, `${g.given.value} ${g.given.unit}`, g.given.unit === g.used.unit ? 'the same' : `${g.used.value} ${g.used.unit}`, cite(m.parameters.find((p) => p.id === g.id)!.source)])));
    if (result.trace.length) out.push('### Steps', table(['Step', 'Equation', 'Inputs', 'Result', 'Source'], result.trace.map((t) => [
      t.title, t.equation, t.inputs.map((i) => `${i.symbol} = ${i.value} ${i.unit}`).join('; '), `${t.result.symbol} = ${t.result.value} ${t.result.unit}`, cite(t.source),
    ])));
    for (const t of result.trace) if (t.convergence) { const c = t.convergence; out.push(`### Search for ${cell(t.result.symbol)}`, table(['Item', 'Value'], [['Method', c.method], ['Began', c.start], ['Ends when', c.criterion], ['Tolerance', c.tolerance], ['Iterations', `${c.iterations} of at most ${c.most}`], ['Left over', c.residual], ['Status', c.converged ? 'converged' : 'NOT converged']]), table(['Iteration', 'Tried', 'Left over'], c.path.map((p, i) => [i + 1, p.at.join('; '), p.residual]))); }
    const read = result.trace.flatMap((t) => t.lookups ?? []);
    if (read.length) out.push('### Values read from tables and charts', table(['Read from', 'Entered with', 'Value', 'Source'], read.map((l) => [`${l.name} (${l.kind})`, l.z === null ? l.x : `${l.x}; ${l.z}`, l.y, l.locator])));
    if (result.status === 'completed') for (const l of result.curves) out.push(`### ${cell(l.title)}`, `${cell(l.equation)} (${cite(l.source)})`, table([`${l.along.name} (${l.along.unit})`, `${l.title} (${l.unit})`], l.points.map((p) => [p.x, p.y])));
    if (result.checks.length) out.push('### Conditions', table(['Condition', 'Comparison', 'Outcome', 'Source'], result.checks.map((c) => [c.title, c.text, c.holds ? 'met' : 'NOT MET', cite(c.source)])));
  }
  if (result.issues.length) out.push('### Input messages', result.issues.map((i) => `- ${i.severity}: ${cell(i.message)}`).join('\n'));

  out.push('## Verification against published examples');
  if (verification.length === 0) out.push('Not performed. No published examples have been entered.');
  else {
    const n = summarise(verification);
    out.push(`${n.passed} passed, ${n.failed} failed, ${n.notRun} not run.`, table(['Example', 'Source', 'Outcome', 'Message'], verification.map((v) => [v.title, cite(v.source), v.outcome, v.message ?? ''])));
  }
  if (s.notes.trim()) out.push('## Notes', s.notes.trim().replace(/</g, '&lt;'));
  out.push('---', attribution);
  return out.join('\n\n') + '\n';
}
