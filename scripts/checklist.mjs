// Writes docs/MASTER_COMPLETION_CHECKLIST.md from docs/requirements.json, so that its counts are never typed by hand.
// Change a status or its evidence in the JSON file, then run: npm run docs:checklist
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Completed counts 1; implemented or partly done ½; everything else 0 and stays in the total. */
const VALUE = { C: 1, A: 0.5, P: 0.5, B: 0, N: 0, D: 0 };
export const STATUS = { C: 'Completed and verified', A: 'Implemented, awaiting verification', P: 'Partially completed', B: 'Blocked by missing external input', N: 'Not started', D: 'Deferred with justification' };
const ORDER = ['C', 'A', 'P', 'B', 'N', 'D'];
/** The weights of the audit of 27 December 2026. They are not to be changed to reach a figure. */
export const PARTS = [['Software implementation', 'ABCDEFGHIJLM', 40], ['River training assignment', 'R', 25], ['Testing and quality assurance', 'T', 10], ['Operational readiness', 'O', 10], ['Documentation and specification', 'KS', 15]];
const share = (rows, key) => (rows.length ? (100 * rows.reduce((s, r) => s + VALUE[r[key]], 0)) / rows.length : 0);
export const count = (rows, key = 'now') => Object.fromEntries(ORDER.map((k) => [k, rows.filter((r) => r[key] === k).length]));
export const total = (d, key = 'now') => PARTS.reduce((s, [, areas, w]) => s + (w * share(d.requirements.filter((r) => areas.includes(r.area)), key)) / 100, 0);
export const part = (d, areas, key = 'now') => share(d.requirements.filter((r) => areas.includes(r.area)), key);
const table = (head, rows) => [head, head.map((h, i) => (i && rows.every((r) => /^[-\d.%* +]*$/.test(String(r[i]))) ? '---:' : '---')), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
const pct = (v) => `${Math.round(v)}%`;

export function checklist(d) {
  const all = d.requirements, c = count(all), t = count(d.tasks);
  const line = (name, rows) => { const n = count(rows); return [name, pct(share(rows, 'was')), `**${pct(share(rows, 'now'))}**`, rows.length, ...ORDER.map((k) => n[k])]; };
  const head = ['Area', 'Alpha.7', 'Now', 'Requirements', 'Completed', 'Awaiting verification', 'Partial', 'Blocked', 'Not started', 'Deferred'];
  const areas = Object.entries(d.areas), rows = (a) => all.filter((r) => a.includes(r.area));
  return `# RIVERSIGHT master completion checklist

*Written by \`npm run docs:checklist\` from \`docs/requirements.json\`. Change that file, not this one.*

**Version:** ${d.version}, branch \`upgrade/riversight-2.0\`. **Counted:** ${d.counted}.

## 1. Where the project stands

**The whole project is at ${total(d).toFixed(1)}%** (${total(d, 'was').toFixed(1)}% in alpha.7), counted the same way as in the audit of 27 December 2026.
**The assignment itself is at ${pct(part(d, 'R'))}**, because the professor's methodology and its solved examples have not been supplied.

${table(['Part', 'Weight', 'Alpha.7', 'Now', 'Requirements', 'Completed'], PARTS.map(([name, a, w]) => [name, `${w}%`, pct(part(d, a, 'was')), `**${pct(part(d, a))}**`, rows(a).length, count(rows(a)).C]))}

### Why it is not 100%

The directives asked for 85%, then for 100%, and both forbid a figure that the evidence does not support.

- A quarter of the weight is the assignment. Without the document it stays at 0, so nothing could bring the total above ${100 - 25}%.
- ${rows('S').filter((r) => r.now === 'B').length} requirements are texts that were never received: specification sections 8 to 39, and the end of a directive. They hold the part “Documentation and specification” at ${pct(part(d, 'KS'))}.
- The rest needs real data of the river, devices, other people or your decisions. [MISSING_REQUIREMENTS.md](MISSING_REQUIREMENTS.md) lists each with who can give it.

If the assignment were completed and everything else stayed as it is, the total would be ${(total(d) + 25).toFixed(1)}%.

### How it is counted

Completed and verified counts 1. “Implemented, awaiting verification” and “Partially completed” count ½. Blocked, not started and deferred count 0 and **stay in the total**. Every requirement counts the same
within its part. The weights are those of the audit and were not changed. The figures say how much of the known scope is covered, not how many hours are left.

| Word | Meaning |
|---|---|
| Completed and verified | It works, and the evidence beside it was run and passes. **It does not mean that a person outside the project has confirmed it** |
| Implemented, awaiting verification | It works on what was available. A real record, a device, a person or a definition is missing to confirm it |
| Partially completed | Something that could be asked for is not there |
| Blocked by missing external input | Nothing can be done until something arrives |

## 2. Counts

${table(['Status', 'Requirements', 'Tasks of the audit'], ORDER.map((k) => [STATUS[k], c[k], t[k]]).concat([['**Total**', `**${all.length}**`, `**${d.tasks.length}**`]]))}

${table(head, areas.map(([a, name]) => line(name, rows(a))).concat([line('**All, each requirement the same**', all)]))}

## 3. Every requirement

The requirements were taken for the audit of 27 December 2026 from the owner's directives of December 2026, the parts of the master specification that arrived (sections 1 to 7.5) and the professor's assignment (area “River training
assignment”). None has been taken away since. **Waits for** names the entry in [MISSING_REQUIREMENTS.md](MISSING_REQUIREMENTS.md) that has to arrive or be decided. “Closed” means that nothing is open.
How much an area weighs is in the first table.

${areas.map(([a, name]) => `### ${name}\n\n${table(['No.', 'Requirement', 'Status', 'Evidence and tests', 'What is left', 'Waits for'], rows(a).map((r) => [r.id, r.name, STATUS[r.now], r.evidence || '–', r.left || '–', r.needs?.join(', ') ?? 'Closed']))}`).join('\n\n')}

## 4. The ${d.tasks.length} tasks of the audit

${Object.entries(d.phases).map(([p, name]) => `### ${name}\n\n${table(['No.', 'Task', 'Status', 'Note'], d.tasks.filter((x) => x.id.startsWith(`${p}.`)).map((x) => [x.id, x.name, STATUS[x.now], x.note || '–']))}`).join('\n\n')}
`;
}

const here = (p) => fileURLToPath(new URL(`../docs/${p}`, import.meta.url));
export const read = () => JSON.parse(readFileSync(here('requirements.json'), 'utf8'));
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const d = read(); writeFileSync(here('MASTER_COMPLETION_CHECKLIST.md'), checklist(d));
  console.log(`${d.requirements.length} requirements, ${total(d).toFixed(1)}% (${total(d, 'was').toFixed(1)}% before)`);
}
