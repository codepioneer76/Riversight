import { describe, expect, it } from 'vitest';
import { NO_SCALE, cautions, classify, conclude, describe as say, fitCells, judge, readDecision, readRisk, readScale, type Criterion, type Decision, type Found, type RiskScale } from './decisions';

const typed = (value: string): Criterion => ({ id: value, subject: { kind: 'typed', name: 'Bank height', value, unit: 'm', source: 'Field note' }, side: 'atLeast', limit: '3', basis: 'Site specification, clause 4' });
const look = (nature: 'observed' | 'simulated' = 'observed') => (s: Criterion['subject']): Found => (s.kind === 'typed' && Number.isFinite(Number(s.value)) ? { ok: true, name: s.name, value: Number(s.value), unit: s.unit, nature, from: s.source } : { ok: false, name: 'Something', why: 'There is no value.' });

describe('criteria', () => {
  it('hold at the limit itself, on either side', () => {
    expect(judge(typed('3'), look()).outcome).toBe('met');
    expect(judge(typed('2.99'), look()).outcome).toBe('not-met');
    expect(judge({ ...typed('3'), side: 'atMost' }, look()).outcome).toBe('met');
    expect(judge({ ...typed('3.01'), side: 'atMost' }, look()).outcome).toBe('not-met');
  });
  it('are not judged without a value, a limit or a source for the limit', () => {
    expect(judge(typed('x'), look())).toMatchObject({ outcome: 'unknown', why: 'There is no value.' });
    expect(judge({ ...typed('3'), limit: '' }, look())).toMatchObject({ outcome: 'unknown', why: 'The criterion has no limit yet.' });
    expect(judge({ ...typed('3'), basis: ' ' }, look())).toMatchObject({ outcome: 'unknown', why: 'Nothing says where the limit comes from.' });
  });
  it.each([['all', 'ok ok', 'met'], ['all', 'ok no', 'not-met'], ['all', 'ok ?', 'unknown'], ['all', 'no ?', 'not-met'], ['any', 'no no', 'not-met'], ['any', 'no ok', 'met'], ['any', 'no ?', 'unknown'], ['any', 'ok ?', 'met'], ['all', '', 'unknown']] as const)('%s of [%s] gives %s', (rule, values, want) => {
    expect(conclude(rule, values.split(' ').filter(Boolean).map((v) => judge(typed(v === 'ok' ? '5' : v === 'no' ? '1' : 'x'), look())))).toBe(want);
  });
  it('are written out with the value, the limit and both sources, and with a caution for simulated values', () => {
    expect(say(judge(typed('5'), look()))).toBe('Bank height: 5 m, must be at least 3. Met. Value: Field note. Limit: Site specification, clause 4.');
    expect(cautions([judge(typed('5'), look()), judge(typed('5'), look('simulated'))])).toEqual(['1 of 2 values is simulated, so this says nothing about a real river.']);
    expect(cautions([judge(typed('5'), look())])).toEqual([]);
  });
});

describe('risk', () => {
  const scale: RiskScale = { likelihood: ['Rare', 'Likely'], consequence: ['Small', 'Large'], classes: [{ name: 'Accept', tone: 'ok' }, { name: 'Act', tone: 'crit' }], cells: [[0, -1], [0, 1]], basis: 'Department manual, table 3' };
  const r = { likelihood: 1, consequence: 1, grounds: 'Two failures in ten years' };
  it('comes only from the table that the user filled in', () => {
    expect(classify(scale, r)).toEqual({ ok: true, name: 'Act', tone: 'crit' });
    expect(classify(scale, { ...r, likelihood: 0 })).toEqual({ ok: false, why: 'The scale leaves this combination open.' });
    expect(classify(NO_SCALE, r).ok).toBe(false);
    expect(classify({ ...scale, basis: '' }, r)).toMatchObject({ why: 'The scale does not say where it comes from.' });
    expect(classify(scale, { ...r, grounds: '' })).toMatchObject({ why: 'Say why these levels were chosen.' });
    expect(classify(scale, { ...r, consequence: -1 })).toMatchObject({ why: 'Choose a likelihood and a consequence.' });
  });
  it('keeps the table in step with its levels', () => {
    expect(fitCells({ ...scale, consequence: ['Small', 'Large', 'Huge'] }).cells).toEqual([[0, -1, -1], [0, 1, -1]]);
    expect(fitCells({ ...scale, classes: scale.classes.slice(0, 1) }).cells).toEqual([[0, -1], [0, -1]]);
  });
});

it('saved decisions and scales come back the same, and damaged ones are repaired or dropped', () => {
  const d: Decision = { id: 'a', question: 'Repair the bank?', rule: 'any', ifMet: 'Yes', ifNot: 'No', updatedAt: 'now', criteria: [typed('5'), { ...typed('6'), subject: { kind: 'reading', stationId: 's', metric: 'waterLevel', take: 'highest' } }, { ...typed('7'), subject: { kind: 'run', runId: 'r', outputId: 'o' } }, { ...typed('8'), subject: { kind: 'depth' } }], records: [{ at: 'now', by: 'A', decided: 'B', outcome: 'met', lines: ['c'] }] };
  expect(readDecision(JSON.parse(JSON.stringify(d)))).toEqual(d);
  expect(readDecision({ ...d, criteria: [{ id: 1 }, { id: 'x', subject: { kind: 'reading', stationId: 's', metric: 'nonsense' } }], records: [{ outcome: 'constructor' }] })).toMatchObject({ criteria: [], records: [] });
  expect(readDecision(null)).toBeNull();
  expect(readScale({ likelihood: ['a'], consequence: ['b'], classes: [{ name: 'c', tone: 'nope' }], cells: [[7]] })).toEqual({ likelihood: ['a'], consequence: ['b'], basis: '', classes: [{ name: 'c', tone: 'info' }], cells: [[-1]] });
  expect(readRisk({ id: 'r', likelihood: 99 })).toMatchObject({ likelihood: -1, hazard: '' });
  expect(readRisk({})).toBeNull();
});
