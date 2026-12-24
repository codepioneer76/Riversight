import { describe, expect, it } from 'vitest';
import {
  RIVER_TRAINING_METHODOLOGY, buildReport, createScenario, exportScenario, importScenario, parseDatum, runCalculation, verifyCase,
} from '..';
import { SELF_TEST_CASES, SELF_TEST_METHOD } from '../selfTest';

const base = createScenario('Test | reach', 'id-1', '2026-12-24T00:00:00.000Z');
const scenario = { ...base, data: [{ id: 'd1', name: 'Width', value: 120.5, unit: 'm' as const, source: 'Survey <b>1</b>' }] };

describe('site data entry', () => {
  it('accepts a complete value', () => {
    expect(parseDatum({ name: ' Width ', value: ' 1.5e2 ', unit: 'm', source: 'Survey' }, 'x')).toEqual({ ok: true, datum: { id: 'x', name: 'Width', value: 150, unit: 'm', source: 'Survey' } });
  });
  it.each(['', '1,5', 'abc', '1e999', '0x10', 'Infinity'])('rejects %j as a number', (value) => {
    expect(parseDatum({ name: 'a', value, unit: 'm', source: 's' }, 'x')).toMatchObject({ ok: false, errors: { value: expect.any(String) } });
  });
  it('requires a source', () => {
    expect(parseDatum({ name: 'a', value: '1', unit: 'm', source: ' ' }, 'x')).toMatchObject({ ok: false, errors: { source: expect.any(String) } });
  });
});

describe('scenario files', () => {
  it('round-trips', () => expect(importScenario(exportScenario(scenario))).toEqual({ ok: true, scenario }));
  it('rejects damaged or foreign files', () => {
    const file = JSON.parse(exportScenario(scenario));
    const bad = (change: (f: typeof file) => void) => { const f = structuredClone(file); change(f); return importScenario(JSON.stringify(f)).ok; };
    expect(importScenario('{').ok).toBe(false);
    expect(importScenario('null').ok).toBe(false);
    expect(bad((f) => { f.schema = 99; })).toBe(false);
    expect(bad((f) => { f.scenario.data[0].unit = 'toString'; })).toBe(false);
    expect(bad((f) => { f.scenario.data[0].value = '5'; })).toBe(false);
    expect(bad((f) => { f.scenario.data.push(f.scenario.data[0]); })).toBe(false);
  });
});

describe('report', () => {
  const common = { scenario, dataChangedAt: scenario.updatedAt, appVersion: 'test', attribution: 'Student research project.' };
  it('says plainly that nothing was calculated or verified', () => {
    const text = buildReport({ ...common, methodology: RIVER_TRAINING_METHODOLOGY, result: runCalculation(RIVER_TRAINING_METHODOLOGY, {}), verification: [] });
    expect(text).toContain('Not performed. The reference methodology has not been supplied.');
    expect(text).toContain('No published examples have been entered.');
    expect(text).toContain('not an approved river design');
    expect(text.startsWith('**RIVERSIGHT** research report')).toBe(true);
    expect(text.trimEnd().endsWith('Student research project.')).toBe(true);
    expect(text).toContain('Test \\| reach');
    expect(text).toContain('Survey &lt;b>1&lt;/b>');
  });
  it('includes the full trace and warns when a method is not approved', () => {
    const c = SELF_TEST_CASES[0];
    const text = buildReport({ ...common, methodology: SELF_TEST_METHOD, result: runCalculation(SELF_TEST_METHOD, c.inputs), verification: [verifyCase(SELF_TEST_METHOD, c)] });
    expect(text).toContain('still under review');
    expect(text).toContain('A = 16 m²');
    expect(text).toContain('1 passed, 0 failed, 0 not run.');
  });
});
