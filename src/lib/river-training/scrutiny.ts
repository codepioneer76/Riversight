/**
 * How much do the solved examples prove? Reproducing an example shows that the program and the document agree at
 * one place. It says nothing about an equation that the example never uses, a tolerance that is too generous, or an
 * answer that was typed in instead of calculated. This looks for all of these, and then puts deliberate mistakes
 * into copies of the method to count how many of them the examples would have caught.
 */
import { compileDraft, readPoints, toNumber, type MethodDraft } from './draft';
import { runCalculation, type CalculationResult } from './engine';
import { ExpressionError, RESERVED, branches, choices, parseExpression, type Node, type TableReaders } from './expression';
import { makeLookup } from './lookup';
import type { Unit } from './units';
import { verifyCase, type ReferenceCase } from './verification';

/** `compared`: a printed answer exists. `carried`: only feeds a compared one. `untested`: no example says anything about it. */
export type Cover = 'compared' | 'carried' | 'untested';
export interface Slip { where: string; what: string; caught: boolean }
export interface Scrutiny {
  results: Array<{ id: string; name: string; cover: Cover }>;
  /** Tolerances wider than the last printed digit explains, and by how many times. */
  wide: Array<{ example: string; id: string; times: number; reason: string }>;
  /** Compared answers that stay the same whatever the inputs are, and numbers in formulas that equal a printed answer. */
  fixed: string[];
  /** Inputs that change no compared answer. */
  idle: string[];
  /** Branches of an if(…) that no example leads to. */
  unreached: string[];
  slips: Slip[];
  /** Mistakes that could have been made, when there were too many to try all. */
  possible: number;
}
export const MOST_SLIPS = 400;

/** Half of the last printed digit: the most that rounding alone can explain. */
export function halfDigit(printed: string): number {
  const m = /^[+-]?(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(printed.trim());
  return m ? 0.5 * 10 ** (Number(m[3] ?? 0) - (m[2]?.length ?? 0)) : NaN;
}

const SWAPS: Record<string, string> = { '+': '-', '-': '+', '*': '/', '/': '*', sin: 'cos', cos: 'sin', min: 'max', max: 'min', '×': '/', '·': '/', '÷': '*', '−': '+' };
/** Single mistakes of the kind that copying makes: a number 5% off, a wrong sign or operation, a neighbouring symbol. */
function slipsIn(text: string, units: Readonly<Record<string, Unit>>, own: string): Array<{ what: string; text: string }> {
  const out: Array<{ what: string; text: string }> = [], pattern = /(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)|([A-Za-z][A-Za-z0-9_]*)|([-+*/×·÷−])/gi;
  for (const m of text.matchAll(pattern)) {
    const put = (by: string) => text.slice(0, m.index) + by + text.slice(m.index + m[0].length), say = (by: string) => out.push({ what: `${m[0]} read as ${by}`, text: put(by) });
    if (m[1]) { const v = Number(m[1]); if (v !== 0) say(String(Number((v * 1.05).toPrecision(12)))); }
    else if (m[2]) {
      if (Object.hasOwn(SWAPS, m[2])) say(SWAPS[m[2]]);
      else if (!RESERVED.has(m[2]) && Object.hasOwn(units, m[2]) && units[m[2]] !== '1') { const other = Object.keys(units).find((u) => u !== m[2] && u !== own && units[u] === units[m[2]]); if (other) say(other); }
    } else say(SWAPS[m[3]]);
  }
  return out;
}

/** Every single mistake that could be put into this method, with the changed copy made only when it is needed. */
function possibleSlips(d: MethodDraft): Array<{ where: string; what: string; make: () => MethodDraft }> {
  const known: Record<string, Unit> = Object.fromEntries([...d.parameters, ...d.constants].map((p) => [p.id, p.unit])), out: Array<{ where: string; what: string; make: () => MethodDraft }> = [];
  for (const s of d.steps) {
    for (const x of slipsIn(s.expression, known, s.id)) out.push({ where: `Equation for ${s.id}`, what: x.what, make: () => ({ ...d, steps: d.steps.map((q) => (q === s ? { ...q, expression: x.text } : q)) }) });
    known[s.id] = s.unit;
  }
  for (const c of d.constants) { const v = toNumber(c.value); if (v) out.push({ where: `Constant ${c.id}`, what: `${c.value} read as ${Number((v * 1.05).toPrecision(12))}`, make: () => ({ ...d, constants: d.constants.map((q) => (q === c ? { ...q, value: String(v * 1.05) } : q)) }) }); }
  for (const t of d.tables) out.push({ where: `Table ${t.id}`, what: 'every value 5% too high', make: () => ({ ...d, tables: d.tables.map((q) => (q === t ? { ...q, points: readPoints(t.points, t.twoWay).points.map((p) => [...(p.z === null ? [] : [p.z]), p.x, p.y * 1.05].join(', ')).join('\n') } : q)) }) });
  for (const c of d.curves ?? []) for (const x of slipsIn(c.expression, { ...known, [c.along.id]: c.along.unit }, c.id)) out.push({ where: `List ${c.id}`, what: x.what, make: () => ({ ...d, curves: d.curves!.map((q) => (q === c ? { ...q, expression: x.text } : q)) }) });
  return out;
}

const valuesOf = (r: CalculationResult): Record<string, number> => Object.fromEntries(r.trace.flatMap((t) => [...t.inputs.map((i) => [i.id, i.value] as const), [t.result.id, t.result.value] as const]));

/** Null when the method does not run or does not yet reproduce all its examples: then there is nothing to scrutinise. */
export function scrutinise(d: MethodDraft): Scrutiny | null {
  const { method, cases } = compileDraft(d);
  if (!method || !cases.length || cases.length !== d.cases.length || cases.some((c) => verifyCase(method, c).outcome !== 'passed')) return null;
  const compared = new Set(cases.flatMap((c) => c.expected.map((e) => e.resultId.split('@')[0]))), feeds = new Set<string>(), reads = new Map([...method.steps.map((s) => [s.id, s.uses] as const), ...(method.curves ?? []).map((c) => [c.id, c.uses] as const)]);
  const follow = (id: string) => { for (const u of reads.get(id) ?? []) if (!feeds.has(u)) { feeds.add(u); follow(u); } };
  // Equations solved together share their inputs, so a compared one covers its partners.
  const mark = (id: string) => d.steps.find((s) => s.id === id)?.solve?.together?.trim();
  for (const id of [...compared]) { follow(id); const m = mark(id); if (m) for (const s of d.steps) if (s.solve?.together?.trim() === m) feeds.add(s.id); }

  const tables = Object.fromEntries((method.tables ?? []).map((t) => [t.id, makeLookup(t)])) as TableReaders, arity = Object.fromEntries((method.tables ?? []).map((t) => [t.id, t.z ? 2 : 1]));
  const tree = (text: string): Node | null => { try { return parseExpression(text, arity); } catch (e) { if (e instanceof ExpressionError) return null; throw e; } };
  const trees = d.steps.map((s) => ({ id: s.id, n: tree(s.expression) })), runs = cases.map((c) => runCalculation(method, c.inputs));

  const unreached = trees.flatMap(({ id, n }) => {
    if (!n) return [];
    const seen = new Set<string>();
    for (const r of runs) try { branches(n, valuesOf(r), tables, '', seen); } catch { /* a table that this example does not enter */ }
    return choices(n).flatMap((c) => ([[1, 'is met'], [2, 'is not met']] as const).filter(([k]) => !seen.has(`${c.at}?${k}`)).map(([, how]) => `Equation for ${id}: no example has a case where ${c.when} ${how}.`));
  });

  const wide = d.cases.flatMap((c) => c.expected.flatMap((e) => { const half = halfDigit(e.value), t = toNumber(e.tolerance), allowed = e.relative ? (t / 100) * Math.abs(toNumber(e.value)) : t, times = allowed / half; return times > 1.001 ? [{ example: c.title, id: e.id, times, reason: e.reason }] : []; }));

  // Every input is moved a little, one at a time. An answer that never moves was not calculated from the inputs.
  const moved = new Set<string>(), moves = new Set<string>();
  cases.forEach((c, k) => { for (const p of method.parameters) for (const by of [1.01, 0.99]) {
    const q = c.inputs[p.id], r = runCalculation(method, { ...c.inputs, [p.id]: { ...q, value: q.value === 0 ? by - 1 : q.value * by } });
    if (r.status !== 'completed') continue;
    for (const id of compared) { const curve = r.curves.find((x) => x.id === id), was = runs[k]; const same = curve ? was.status === 'completed' && JSON.stringify(was.curves.find((x) => x.id === id)?.points) === JSON.stringify(curve.points) : was.trace.find((t) => t.result.id === id)?.result.value === r.trace.find((t) => t.result.id === id)?.result.value; if (!same) { moved.add(id); moves.add(p.id); } }
  } });
  const answers = d.cases.flatMap((c) => c.expected.map((e) => ({ id: e.id, printed: e.value.replace(/^[+-]/, ''), v: Math.abs(toNumber(e.value)) }))).filter((a) => a.printed.replace(/[^\d]/g, '').replace(/^0+/, '').length >= 3);
  const typed = d.steps.flatMap((s) => [...s.expression.matchAll(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+/gi)].flatMap((m) => answers.filter((a) => a.v === Number(m[0])).map((a) => `The number ${m[0]} in the equation for ${s.id} equals the printed answer for ${a.id}. Make sure that it comes from the document as a coefficient.`)));

  const all = possibleSlips(d), step = Math.max(1, all.length / MOST_SLIPS), chosen = Array.from({ length: Math.min(all.length, MOST_SLIPS) }, (_, i) => all[Math.floor(i * step)]);
  const slips = chosen.flatMap(({ where, what, make }): Slip[] => {
    const c = compileDraft(make());
    // A mistake that the program refuses to run cannot slip through, and is not counted.
    return c.method ? [{ where, what, caught: c.cases.some((x: ReferenceCase) => verifyCase(c.method!, x).outcome !== 'passed') }] : [];
  });
  return {
    results: [...d.steps.map((s) => ({ id: s.id, name: s.name })), ...(d.curves ?? []).map((c) => ({ id: c.id, name: c.name }))].map((s) => ({ ...s, cover: compared.has(s.id) ? 'compared' as const : feeds.has(s.id) ? 'carried' as const : 'untested' as const })),
    wide, unreached, idle: method.parameters.filter((p) => !moves.has(p.id)).map((p) => p.id), slips, possible: all.length,
    fixed: [...[...compared].filter((id) => !moved.has(id)).map((id) => `The answer for ${id} stays the same when any input changes by 1%, so it may have been typed in instead of calculated.`), ...new Set(typed)],
  };
}
export const NOT_TRIED = 'Not tried: a wrong unit, an equation left out, two mistakes at once, and a mistake in the document itself.';
