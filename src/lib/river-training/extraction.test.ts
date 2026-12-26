import { describe, expect, it } from 'vitest';
import { toMarkdown } from '../report/document';
import { compileDraft, exportDraft, fingerprint, importDraft, practiceDraft, type MethodDraft } from './draft';
import { agreedMethod, compareExtractions, extractionReport, needsDecision, openItems, readExtraction, readerKit, renameSymbols, tally, type Extraction, type Item } from './extraction';
import { runCalculation } from './engine';
import { verificationDocument } from './verificationReport';
import { verifyCase } from './verification';

const NOW = '2026-12-26T00:00:00Z';
/** Rectangle arithmetic with a constant, a table, a condition and an assumption. Not engineering. */
function base(): MethodDraft {
  const d = practiceDraft('m', NOW);
  return {
    ...d,
    constants: [{ key: 'n1', id: 'k', name: 'Made-up factor', value: '0.50', unit: '1', locator: 'p. 3' }],
    assumptions: [{ key: 'h1', text: 'Both sides are straight.', locator: 'p. 1' }],
    tables: [{ key: 't1', id: 'F', name: 'Made-up table', locator: 'Table 1, p. 4', kind: 'table', x: { name: 'a/b', unit: '1', log: false }, y: { name: 'F', unit: '1', log: false }, z: { name: '', unit: '1', log: false }, twoWay: false, points: '0, 1\n5, 3', uncertainty: '' }],
    steps: [...d.steps, { key: 's4', id: 'w', name: 'Weighted area', unit: 'm²', locator: 'Eq. 4, p. 5', equation: 'w = k A F', expression: 'k*A*F(a/b)', solve: null }],
    conditions: [{ key: 'q1', title: 'Not too long', locator: 'p. 6', expression: 'a/b <= 4', severity: 'warn' }],
  };
}
const make = (a: MethodDraft, b: MethodDraft, more: Partial<Extraction> = {}): Extraction => ({ id: 'x', title: 'Rectangle', readerA: 'Claude', readerB: 'ChatGPT', a, b, links: [], resolutions: {}, createdAt: NOW, updatedAt: NOW, ...more });
const change = (f: (d: MethodDraft) => void) => { const d = structuredClone(base()); f(d); return d; };
const find = (items: Item[], label: string) => items.find((i) => i.label.startsWith(label))!;

describe('comparing two readings', () => {
  it('finds nothing to settle in identical readings, whatever their keys', () => {
    const other = change((d) => { d.id = 'other'; for (const l of [d.parameters, d.constants, d.steps, d.tables, d.conditions, d.cases, d.assumptions]) l.forEach((i, n) => { i.key = `z${n}`; }); d.assumptions[0].text = 'both sides are  straight.'; });
    const x = make(base(), other), items = compareExtractions(x);
    expect(items.map((i) => i.status)).toEqual(items.map(() => 'agree'));
    expect(items).toHaveLength(1 + 2 + 1 + 1 + 1 + 4 + 1 + 1);
    expect(openItems(x, items)).toEqual([]);
  });
  it('knows that a formula written another way gives the same result', () => {
    const items = compareExtractions(make(base(), change((d) => { d.steps[1].expression = '(a*a + b*b)^0.5'; d.steps[3].expression = 'F(a/b)*(A*k)'; })));
    expect(find(items, 'd,').status).toBe('agree');
    expect(find(items, 'd,').fields[0].note).toMatch(/equal at \d+ test points/);
    expect(find(items, 'w,').status).toBe('agree');
  });
  it('knows that a direct formula and one solved by iteration agree', () => {
    const items = compareExtractions(make(base(), change((d) => { Object.assign(d.steps[2], { expression: 'sqrt(A)', solve: null }); })));
    expect(find(items, 's,').status).toBe('wording');
    expect(find(items, 's,').fields[0].same).toBe(true);
  });
  it.each([
    ['a misread sign', (d: MethodDraft) => { d.steps[1].expression = 'sqrt(a^2 - b^2)'; }, 'd,', /the first gives/],
    ['a misread power', (d: MethodDraft) => { d.steps[1].expression = 'sqrt(a^2 + b^3)'; }, 'd,', /the first gives/],
  ])('catches %s and shows where', (_n, f, label, note) => {
    const i = find(compareExtractions(make(base(), change(f))), label);
    expect(i.status).toBe('differs');
    expect(i.fields[0].note).toMatch(note);
  });
  it('catches a small slip in a coefficient, a table point, a limit, a unit and an answer', () => {
    const items = compareExtractions(make(base(), change((d) => { d.constants[0].value = '0.05'; d.tables[0].points = '0, 1\n5, 8'; d.parameters[0].max = '10'; d.parameters[1].unit = 'ft'; d.cases[0].expected[0].value = '21'; d.conditions[0].expression = 'a/b <= 0.4'; d.reference.year = '2062'; })));
    for (const l of ['k,', 'F,', 'a,', 'b,', 'Sides', 'Not too', 'Practice']) expect(find(items, l).status, l).toBe('differs');
    expect(find(items, 'F,').fields[0].a).toContain('5/3');
  });
  it('treats 0.5 and 0.50, and one place written two ways, as the same', () => {
    const items = compareExtractions(make(base(), change((d) => { d.constants[0].value = '.5'; d.steps[3].locator = 'page 5 (Equation 4)'; d.tables[0].locator = 'p.4, table 1'; })));
    expect(items.every((i) => i.status === 'agree')).toBe(true);
    expect(find(compareExtractions(make(base(), change((d) => { d.tables[0].locator = 'Fig. 1, p. 4'; }))), 'F,').status).toBe('differs');
  });
  it('does not guess when it cannot calculate', () => {
    const i = find(compareExtractions(make(base(), change((d) => { d.steps[1].expression = 'sqrt(a^2 +'; }))), 'd,');
    expect(i.status).toBe('differs');
    expect(i.fields[0].note).toMatch(/could not be compared/);
  });
  it('lists what only one reader found', () => {
    const items = compareExtractions(make(base(), change((d) => { d.conditions = []; d.constants.push({ key: 'n2', id: 'j', name: 'Another', value: '2', unit: '1', locator: 'p. 9' }); })));
    expect(find(items, 'Not too').status).toBe('only-a');
    expect(find(items, 'j,').status).toBe('only-b');
  });
});

describe('different symbols', () => {
  const renamed = () => change((d) => { d.constants[0].id = 'eta'; d.constants[0].locator = 'p. 33'; d.steps[3].expression = 'eta*A*F(a/b)'; });
  it('follows a link made by the user', () => {
    const before = compareExtractions(make(base(), renamed()));
    expect([find(before, 'k,').status, find(before, 'eta,').status]).toEqual(['only-a', 'only-b']);
    const items = compareExtractions(make(base(), renamed(), { links: [{ kind: 'constant', a: 'n1', b: 'n1' }] }));
    expect(find(items, 'w,').status).toBe('agree');
    expect(find(items, 'k,').fields[0]).toMatchObject({ name: 'Symbol', matters: false });
  });
  it('matches the only item at one place without help', () => expect(find(compareExtractions(make(base(), change((d) => { d.constants[0].id = 'eta'; d.steps[3].expression = 'eta*A*F(a/b)'; }))), 'k,').status).toBe('wording'));
  it('changes whole symbols only', () => { expect(renameSymbols('k*kk + sqrt(k) + 1e5*e', { k: 'eta', e: 'x' })).toBe('eta*kk + sqrt(eta) + 1e5*x'); expect(renameSymbols('a - b', { a: 'b', b: 'a' })).toBe('b - a'); });
});

describe('the agreed method', () => {
  const settle = (x: Extraction, choose: (i: Item) => 'a' | 'b' | 'omit'): Extraction => ({ ...x, resolutions: Object.fromEntries(compareExtractions(x).filter(needsDecision).map((i) => [i.id, { choice: i.status === 'only-a' && choose(i) !== 'omit' ? 'a' : i.status === 'only-b' && choose(i) !== 'omit' ? 'b' : choose(i), basis: 'p. 5 read again', by: 'Shyam', at: NOW, mark: i.mark }])) });
  const wrong = change((d) => { d.steps[1].expression = 'sqrt(a^2 - b^2)'; d.conditions = []; });
  it('is not made while anything is open', () => expect(agreedMethod(make(base(), wrong), 'n', NOW)).toBeNull());
  it('holds what was chosen, runs, and reproduces the example', () => {
    const d = agreedMethod(settle(make(base(), wrong), () => 'a'), 'n', NOW)!, c = compileDraft(d);
    expect(d.version).toBe('1.0.0');
    expect(c.problems.filter((p) => p.level === 'error')).toEqual([]);
    expect(c.method!.status).toBe('under-review');
    expect(verifyCase(c.method!, c.cases[0]).outcome).toBe('passed');
    expect(d.conditions).toHaveLength(1);
  });
  it('leaves out what was left out', () => expect(agreedMethod(settle(make(base(), wrong), (i) => (i.kind === 'condition' ? 'omit' : 'a')), 'n', NOW)!.conditions).toEqual([]));
  it('uses one symbol throughout when a renamed item is taken from the second reading', () => {
    const b = change((d) => { d.constants[0].id = 'eta'; d.constants[0].value = '0.6'; d.steps[3].expression = 'eta*A*F(a/b)'; });
    const d = agreedMethod(settle(make(base(), b), () => 'b'), 'n', NOW)!;
    expect(d.constants[0].id).toBe('eta');
    expect(d.steps.find((s) => s.id === 'w')!.expression).toBe('eta*A*F(a/b)');
    expect(compileDraft(d).method).not.toBeNull();
  });
  it('forgets a decision when a reading changes afterwards', () => {
    const x = settle(make(base(), wrong), () => 'a'), later = { ...x, b: { ...x.b, steps: x.b.steps.map((s) => (s.id === 'd' ? { ...s, expression: 'sqrt(a^2 + 2*b^2)' } : s)) } };
    expect(tally(later, compareExtractions(later)).open).toBe(1);
  });
  it('reports every decision with its basis', () => {
    const t = toMarkdown(extractionReport(settle(make(base(), wrong), () => 'a'), 'test'));
    expect(t).toContain('As read by Claude'); expect(t).toContain('p. 5 read again'); expect(t).toContain('Shyam');
    expect(toMarkdown(extractionReport(make(base(), wrong), 'test'))).toContain('OPEN');
  });
  it('survives saving, and refuses damaged records', () => { const x = settle(make(base(), wrong), () => 'a'); expect(readExtraction(JSON.parse(JSON.stringify(x)))).toEqual(x); expect(readExtraction({ id: 'x', a: base() })).toBeNull(); });
});

describe('the reader kit', () => {
  it('holds an example that this program can read', () => {
    const kit = readerKit(exportDraft(practiceDraft('example', NOW))), json = /```json\n([\s\S]+?)\n```/.exec(kit)![1], r = importDraft(json);
    expect(r.ok && compileDraft(r.draft).method).toBeTruthy();
  });
});

describe('constants and assumptions', () => {
  it('appear in the trace with their page', () => { const m = compileDraft(base()).method!, r = runCalculation(m, { a: { value: 3, unit: 'm' }, b: { value: 4, unit: 'm' } }); expect(r.trace[0]).toMatchObject({ title: 'Made-up factor (constant)', result: { value: 0.5 }, source: { locator: 'p. 3' } }); });
  it('are refused without a source or a number', () => { const p = compileDraft(change((d) => { d.constants[0].locator = ''; d.constants[0].value = 'half'; d.assumptions[0].locator = ''; })).problems.map((q) => q.where); expect(p).toEqual(['Constant k', 'Constant k', 'Assumption 1']); });
  it('leave the mark of older methods unchanged', () => { const d = practiceDraft('m', NOW); expect(fingerprint(d)).toBe(fingerprint({ ...d, constants: [], assumptions: [] })); expect(fingerprint(base())).not.toBe(fingerprint(change((x) => { x.constants[0].value = '0.51'; }))); });
});

describe('the verification report', () => {
  const doc = (d: MethodDraft) => { const c = compileDraft(d); return toMarkdown(verificationDocument({ method: c.method!, cases: c.cases, mark: fingerprint(d), producedAt: NOW, appVersion: 'test', author: '' })); };
  it('shows every answer, both errors, the tolerance and the steps', () => { const t = doc(base()); expect(t).toContain('1 of 1 solved examples reproduced'); expect(t).toContain('Written to three decimals'); expect(t).toContain('k = 0.5'); expect(t).toMatch(/3\.464102/); expect(t).toContain('Both sides are straight'); expect(t).toContain('not show that a design is safe'); });
  it('says plainly when an answer does not match, and carries what was found', () => {
    const off = change((d) => { d.cases[0].expected[0].value = '13'; });
    expect(doc(off)).toContain('OUTSIDE'); expect(doc(off)).toContain('has not been explained yet');
    expect(doc(change((d) => { d.cases[0].expected[0].value = '13'; d.cases[0].notes = 'The page prints 13. Suspected misprint for 12.'; }))).toContain('Suspected misprint for 12');
  });
  it('does not claim anything without examples', () => expect(doc(change((d) => { d.cases = []; }))).toContain('Not verified: no solved examples'));
});
