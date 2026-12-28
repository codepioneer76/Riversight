import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { mockStations } from './mockStations';
import { AS_DRAWN } from '@/lib/simulation/record';
import { PUBLISHED } from '@/lib/river-training/published';
import { useAlertLog, changeAlertLog } from './alertLogStore';
import { useAnalysis } from './analysisStore';
import { addBoard, addTile, changeTile, moveTile, openBoard, removeBoard, removeTile, useBoards } from './boardStore';
import { changeDecision, decisionStore, useDecisions } from './decisionStore';
import { useForecastSetup } from './forecastStore';
import { INCIDENT_LIMITS, addToIncident, allIncidents, changeIncident, incidentText, isDue, logIncident, openIncident, removeIncident, useIncidents } from './incidentStore';
import { mappingFor, optionsFrom, removeMapping, saveMapping, useMappings, type Mapping } from './mappingStore';
import { OFFICIAL, addDraft, allDrafts, changeDraft, removeDraft, selectMethod, useMethodInputs, useMethods } from './methodStore';
import { BLANK_SETUP, SKETCH, SKETCH_SETUP, usePressure } from './pressureStore';
import { useReachView } from './reachStore';
import { useReportSetup } from './reportStore';
import { allRules, bookFor, removeRule, ruleStore, saveRule, switchRule, useRules } from './ruleStore';
import { BUILT_IN_SCENARIOS, SCENARIO_FORMAT, importRiverScenarios, setRiverScenarios, useRiverScenarios } from './scenarioStore';
import { setSpurs, useSpurs } from './spurStore';
import { archiveStation, changeDemo, checkStation, deleteStation, findStation, listArchived, listStations, saveStation, stationStore, useStationBook } from './stationStore';
import { zoneRuleStore } from './zoneRuleStore';

/** A reader that throws loses everything that was saved, and the store hides that by beginning again. So it is noted here. */
const thrown = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/persistentStore', async (load) => {
  const real = await load<typeof import('@/lib/persistentStore')>();
  return { ...real, createPersistentStore: <T,>(key: string, initial: T, read: (x: unknown) => T) => real.createPersistentStore(key, initial, (x) => { try { return read(x); } catch (e) { thrown.push(`${key}: ${(e as Error).message} on ${JSON.stringify(x).slice(0, 200)}`); throw e; } }) };
});

/** What another tab does when it saves: the browser tells this one, which reads the value again. */
const saveElsewhere = (key: string, value: unknown) => act(() => { localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)); window.dispatchEvent(new StorageEvent('storage', { key })); });
const saved = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null') as unknown;
const use = <T,>(hook: () => T) => renderHook(hook).result;
beforeEach(() => localStorage.clear());
afterEach(() => act(() => { window.dispatchEvent(new StorageEvent('storage', { key: null })); }));

const rule = { id: 'r1', name: 'High', metric: 'waterLevel' as const, stationIds: null, side: 'above' as const, value: 9, severity: 'warning' as const, hold: 2, enabled: true, basis: 'Owner of the gauge' };
const station = { ...mockStations[0], id: 'own-1', name: 'My gauge', code: 'MY-01', own: true as const, basis: 'Read off a map', elevation: null };
const spur = { id: 's1', reachId: 'x', name: 'One', bank: 'left', chainage: 100, length: 50, angle: 90, crest: 12, crestWidth: 3 };
const mapping: Mapping = { id: 'm1', name: 'Logger A', time: 'when', fields: { level: { metric: 'waterLevel', unit: 'm' } }, format: 'iso', offset: 330, missing: ['-999'], duplicates: 'first', malformed: 'skip', sort: true };
const now = '2026-12-27T00:00:00.000Z';
const incident = { id: 'i1', title: 'Bank slip', status: 'open', severity: 'critical', owner: 'A', stationId: null, events: [{ id: 'e', stationId: 'STN-001', text: 'Level', time: now }], notes: [{ id: 'n', text: 'Seen', at: now, by: 'A' }], cause: '', outcome: '', reviewOn: '2026-12-28', createdAt: now, updatedAt: now };
const decision = { id: 'd1', title: 'Survey boat', question: 'Can it go?', rule: 'all', criteria: [{ id: 'c', subject: { kind: 'reading', stationId: 'STN-001', metric: 'lad', take: 'latest' }, side: 'atLeast', limit: '2', basis: 'Draught' }], records: [], note: '', createdAt: now, updatedAt: now };

/** Everything that is kept in local storage, with a value that is right. */
const BOOKS: Array<[key: string, hook: () => unknown, value: unknown]> = [
  ['riversight.alert-log.v1', useAlertLog, { actor: 'A', notify: true, shelves: [{ id: 's', stationId: 'STN-001', ruleId: null, from: 1, until: 2, reason: 'Cleaning', by: 'A', createdAt: now }], log: [{ id: 'l', at: now, action: 'shelved', what: 'x', by: 'A', reason: '' }] }],
  ['riversight.analysis.v1', useAnalysis, { metrics: ['lad'], compare: ['STN-002'], dropFlagged: true, period: 'week', pair: ['lad', 'turbidity'], reference: 'STN-001' }],
  ['riversight.boards.v1', useBoards, { list: [{ id: 'b', name: 'One', tiles: [{ id: 't', type: 'value', title: '', width: 3, stations: ['a'], metric: 'lad', modelId: '', text: '' }] }], open: 'b' }],
  ['riversight.decisions.v1', useDecisions, { decisions: [decision], scale: { likelihood: ['Rare'], consequence: ['Small'], classes: [{ name: 'Low', tone: 'ok' }], cells: [[0]], basis: 'Own' }, risks: [{ id: 'k', hazard: 'Scour', likelihood: 0, consequence: 0, grounds: 'Seen', response: '', owner: '' }] }],
  ['riversight.forecast.v1', useForecastSetup, { view: 'models', method: 'naive', every: 'day', split: 0.7, tuned: true, lags: 7, config: { window: 60, horizon: 6, order: 3, season: 24, holt: { level: 0.4, trend: 0.2, damping: 0.9 } } }],
  ['riversight.incidents.v1', useIncidents, [incident]],
  ['riversight.mappings.v1', useMappings, [mapping]],
  ['riversight.methods.v1', useMethods, { drafts: [PUBLISHED[0]()], activeId: PUBLISHED[0]().id }],
  ['riversight.pressure.v1', usePressure, { source: 'd1|2', setups: { 'd1|2': { baseline: '1', limits: [{ name: 'A', value: '5' }], mean: 9 } } }],
  ['riversight.reach.v1', useReachView, { reachId: 'x', stage: 4, fall: 0.2, station: 3, channelWidth: 70, draught: 1, clearance: 1 }],
  ['riversight.report.v1', useReportSetup, { title: 'T', author: 'A', remarks: 'R', sections: ['chart'], stationIds: ['STN-001'] }],
  ['riversight.rules.v1', useRules, { own: [rule], demoOff: [], quietHours: 6 }],
  ['riversight.river-scenarios.v1', useRiverScenarios, [{ id: 'own', name: 'Wet', shape: AS_DRAWN, notes: 'n', createdAt: now }]],
  ['riversight.spurs.v1', () => useSpurs('x'), [spur]],
  ['riversight.stations.v1', useStationBook, { own: [station], changes: { [mockStations[0].id]: { status: 'maintenance', off: ['lad'], edit: { name: 'Renamed' } } }, archived: [mockStations[1].id], log: [{ id: 'l', stationId: 'own-1', kind: 'repair', text: 'Cable', at: now }] }],
  ['riversight.zone-rule.v1', () => zoneRuleStore.getSnapshot(), { change: 'lowered', measure: 'mean', limit: '0.5', least: '100', basis: 'Own' }],
];
/** Every copy of a value in which one part, at any depth, has been replaced by something wrong. */
function* damaged(v: unknown, bad: unknown): Generator<unknown> {
  yield bad;
  if (Array.isArray(v)) for (let i = 0; i < v.length; i++) for (const d of damaged(v[i], bad)) yield v.with(i, d);
  else if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) { for (const d of damaged(x, bad)) yield { ...v, [k]: d }; const rest: Record<string, unknown> = { ...v }; delete rest[k]; yield rest; }
}
const plain = (x: unknown) => JSON.stringify(x);

describe('what is saved in the browser', () => {
  it.each(BOOKS)('%s is read as it was written', (key, hook, value) => {
    const stop = zoneRuleStore.subscribe(() => {}), r = use(hook), before = plain(r.current);
    saveElsewhere(key, value);
    expect(plain(renderHook(hook).result.current)).not.toBe(before);
    expect(plain(saved(key))).toBe(plain(value));
    stop();
  });
  it.each(BOOKS)('%s never breaks the program when a part of it is wrong', (key, hook, value) => {
    const stop = zoneRuleStore.subscribe(() => {}), faults = vi.spyOn(console, 'error').mockImplementation(() => {}), { rerender } = renderHook(hook);
    // A method has hundreds of parts. One in seven is enough here; its own tests cover the rest.
    let n = 0;
    for (const bad of [null, -1e9, 'x'.repeat(20_000), {}, [[]]]) for (const d of damaged(value, bad)) { if (key.includes('methods') && n++ % 7) continue; saveElsewhere(key, d); rerender(); }
    saveElsewhere(key, 'not JSON at all {'); rerender();
    expect(thrown).toEqual([]);
    expect(faults).not.toHaveBeenCalled();
    stop();
  });
  it('loses only the damaged item of a list, never its neighbours', () => {
    const lists: Array<[string, () => unknown[], unknown, unknown]> = [
      ['riversight.incidents.v1', useIncidents, incident, { ...incident, severity: 'mild' }], ['riversight.mappings.v1', useMappings, mapping, { ...mapping, format: 'none' }],
      ['riversight.spurs.v1', () => useSpurs('x'), spur, { ...spur, length: 1e9 }], ['riversight.river-scenarios.v1', () => useRiverScenarios().slice(BUILT_IN_SCENARIOS.length), { id: 'a', name: 'A', shape: AS_DRAWN }, { id: 'b', name: 'B', shape: { ...AS_DRAWN, flood: 99 } }],
    ];
    for (const [key, hook, good, bad] of lists) { const r = use(hook); saveElsewhere(key, [bad, good, null, 7]); expect(r.current).toHaveLength(1); }
  });
});

describe('stations', () => {
  it('are added, changed, set aside, brought back and deleted with their log', () => {
    act(() => { saveStation(station); saveStation({ ...station, name: 'Renamed gauge' }); });
    expect(findStation('own-1')?.name).toBe('Renamed gauge');
    act(() => { stationStore.set((b) => ({ ...b, log: [{ id: 'l', stationId: 'own-1', kind: 'note', text: 'x', at: now }] })); archiveStation('own-1', true); });
    expect(listStations(stationStore.getSnapshot()).some((s) => s.id === 'own-1')).toBe(false);
    expect(listArchived(stationStore.getSnapshot()).map((s) => s.id)).toEqual(['own-1']);
    act(() => { archiveStation('own-1', false); deleteStation('own-1'); });
    expect(stationStore.getSnapshot()).toMatchObject({ own: [], archived: [], log: [] });
    expect(findStation('own-1')).toBeUndefined();
  });
  it('that came with the program forget a change that puts them back as they were, and one of them always stays', () => {
    const s = mockStations[0];
    act(() => { changeDemo(s.id, { status: 'maintenance', edit: { name: 'Other' }, off: [s.sensors[0]] }); });
    expect(findStation(s.id)).toMatchObject({ name: 'Other', status: 'maintenance', sensors: s.sensors.slice(1) });
    act(() => { changeDemo(s.id, { status: s.status as 'active', edit: { name: s.name }, off: [] }); });
    expect(stationStore.getSnapshot().changes).toEqual({});
    expect(mockStations.map((x) => archiveStation(x.id, true)).filter((ok) => !ok)).toHaveLength(1);
    act(() => mockStations.forEach((x) => archiveStation(x.id, false)));
    saveElsewhere('riversight.stations.v1', { archived: mockStations.map((x) => x.id) });
    const stop = stationStore.subscribe(() => {}); saveElsewhere('riversight.stations.v1', { archived: mockStations.map((x) => x.id) });
    expect(listStations(stationStore.getSnapshot())).toHaveLength(1); stop();
    act(() => { stationStore.set({ own: [], changes: {}, archived: [], log: [] }); });
  });
  it('are refused with a reason for each part that is wrong', () => {
    expect(checkStation({ ...station, sensors: ['lad'] }, mockStations)).toEqual({});
    expect(Object.keys(checkStation({ ...station, name: ' ', code: 'a', latitude: 91, longitude: NaN, elevation: 1e5, sensors: [] }, []))).toEqual(['name', 'code', 'latitude', 'longitude', 'elevation', 'sensors']);
    expect(Object.keys(checkStation({ ...station, name: mockStations[0].name.toUpperCase(), code: mockStations[0].code }, mockStations))).toEqual(['name', 'code']);
  });
});

describe('incidents', () => {
  const event = (n: number, stationId = 'STN-001') => ({ id: `e${n}`, stationId, text: `Event ${n}`, time: now });
  it('collect events once each, keep a log with names, and fall due on their day', () => {
    act(() => { changeAlertLog({ actor: ' Shyam ' }); });
    let id = '';
    act(() => { id = openIncident('Level above the limit', 'warning', [event(1)])!; });
    act(() => { expect(addToIncident(id, [event(1), event(2, 'STN-002')])).toBe(1); expect(addToIncident(id, [event(1)])).toBe(0); expect(addToIncident('none', [event(3)])).toBe(0); });
    const get = () => allIncidents().find((i) => i.id === id)!;
    expect(get()).toMatchObject({ stationId: null, notes: [{ text: '1 event added.' }] });
    act(() => { logIncident(get(), { status: 'resolved', cause: 'Rain', outcome: 'Watched' }, 'Closed'); });
    expect(get().notes[0]).toMatchObject({ text: 'Closed', by: 'Shyam' });
    expect(incidentText(get(), (s) => s)).toMatch(/Status: Resolved\. Severity: warning\. Responsible: nobody yet[\s\S]*Cause: Rain[\s\S]*Event 2/);
    act(() => { changeIncident(id, { reviewOn: '2026-12-27', status: 'open' }); });
    expect([isDue(get(), '2026-12-26'), isDue(get(), '2026-12-27'), isDue({ ...get(), status: 'resolved' }, '2026-12-28')]).toEqual([false, true, false]);
    act(() => removeIncident(id) as unknown as void);
    expect(allIncidents().some((i) => i.id === id)).toBe(false);
  });
  it('say when they hold only the first of many events, and stop at their greatest number', () => {
    act(() => { openIncident('Many', 'warning', Array.from({ length: INCIDENT_LIMITS.events + 5 }, (_, i) => event(i))); });
    expect(allIncidents()[0].events).toHaveLength(INCIDENT_LIMITS.events);
    expect(allIncidents()[0].notes[0].text).toContain(`first ${INCIDENT_LIMITS.events} of the ${INCIDENT_LIMITS.events + 5}`);
    act(() => { while (allIncidents().length < INCIDENT_LIMITS.incidents) openIncident('x', 'warning', []); });
    expect(openIncident('One more', 'warning', [])).toBeNull();
  });
});

describe('methods and their inputs', () => {
  it('are added, chosen, changed and removed, and the professor’s empty method comes back', () => {
    const r = use(useMethods), d = PUBLISHED[0]();
    expect(r.current).toMatchObject({ activeId: OFFICIAL, active: { draft: null, cases: [] } });
    act(() => { expect(addDraft(d)).toBe(true); });
    expect(r.current.active).toMatchObject({ draft: { id: d.id }, problems: expect.any(Array) });
    expect(r.current.active.method?.steps.length).toBe(d.steps.length + d.constants.length);
    act(() => { changeDraft(d.id, { title: 'Renamed' }); selectMethod(OFFICIAL); });
    expect([allDrafts()[0].title, r.current.active.draft]).toEqual(['Renamed', null]);
    act(() => { selectMethod(d.id); removeDraft(d.id); });
    expect(r.current).toMatchObject({ drafts: [], activeId: OFFICIAL });
    act(() => { for (let i = 0; i < 25; i++) addDraft({ ...d, id: `d${i}` }); });
    expect(allDrafts()).toHaveLength(20);
  });
  it('inputs belong to one case and one method', () => {
    const a = use(() => useMethodInputs('case-1', 'm')), b = use(() => useMethodInputs('case-2', 'm'));
    act(() => { a.current[1]({ Q: { value: '20000', unit: 'm³/s' } }); });
    expect([a.current[0], b.current[0]]).toEqual([{ Q: { value: '20000', unit: 'm³/s' } }, {}]);
    saveElsewhere('riversight.method-inputs.v1', { 'case-1|m': { Q: { value: '5', unit: 'furlong' }, V: { value: '3', unit: 'm/s' }, W: 4 } });
    expect(a.current[0]).toEqual({ V: { value: '3', unit: 'm/s' } });
  });
});

describe('rules', () => {
  it('of the user judge real data alone, and never the ones that came with the program', () => {
    act(() => { saveRule(rule); saveRule({ ...rule, value: 10 }); });
    const s = () => ruleStore.getSnapshot();
    expect(s().own).toMatchObject([{ value: 10 }]);
    const demo = allRules(s()).find((r) => r.id !== rule.id)!;
    act(() => { switchRule(demo, false); switchRule(s().own[0], false); });
    expect(allRules(s()).filter((r) => !r.enabled).map((r) => r.id)).toEqual([rule.id, demo.id]);
    expect(plain(bookFor(s(), 'imported'))).not.toContain(demo.id);
    act(() => { switchRule(demo, true); removeRule(rule.id); });
    expect(s()).toMatchObject({ own: [], demoOff: [] });
  });
});

describe('boards', () => {
  it('are made, copied, arranged and removed', () => {
    const r = use(useBoards);
    act(() => { addBoard('  '); }); const id = r.current.open;
    expect(r.current.list[0].name).toBe('New board');
    act(() => { addTile(id, 'value'); addTile(id, 'chart'); });
    const [a, b] = r.current.list[0].tiles;
    act(() => { changeTile(id, a.id, { title: 'Level' }); moveTile(id, b.id, a.id); });
    expect(r.current.list[0].tiles.map((t) => t.title)).toEqual(['', 'Level']);
    act(() => { addBoard('Copy', r.current.list[0]); });
    expect(r.current.list[1].tiles.map((t) => t.id)).not.toContain(a.id);
    act(() => { removeTile(id, a.id); openBoard(id); removeBoard(id); });
    expect(r.current).toMatchObject({ open: '', list: [{ name: 'Copy' }] });
    act(() => { while (addBoard('x')); });
    expect(addBoard('One more')).toBe(false);
  });
});

describe('smaller settings', () => {
  it('a decision changes with its time', () => {
    saveElsewhere('riversight.decisions.v1', {}); act(() => { decisionStore.set({ decisions: [decision as never], scale: decisionStore.getSnapshot().scale, risks: [] }); changeDecision('d1', { question: 'New' }); });
    expect(decisionStore.getSnapshot().decisions[0]).toMatchObject({ question: 'New' }); expect(decisionStore.getSnapshot().decisions[0].updatedAt).not.toBe(now);
  });
  it('a pressure series of the user begins without limits; only the stored sketch has some', () => {
    const r = use(usePressure);
    expect([r.current.source, r.current.setup]).toEqual([SKETCH, SKETCH_SETUP]);
    act(() => { r.current.choose('d1|1'); }); expect(r.current.setup).toEqual(BLANK_SETUP);
    act(() => { r.current.change({ baseline: '3' }); }); expect(r.current.setup).toEqual({ ...BLANK_SETUP, baseline: '3' });
    act(() => { r.current.restore(); }); expect(r.current.setup).toEqual(BLANK_SETUP);
  });
  it('a forecast setup changes in parts and is restored', () => {
    const r = use(useForecastSetup), first = plain(r.current);
    act(() => { r.current.change({ lags: 3 }); r.current.configure({ horizon: 9 }); });
    expect(r.current).toMatchObject({ lags: 3, config: { horizon: 9 } });
    act(() => { r.current.restore(); }); expect(plain(r.current)).toBe(first);
  });
  it('analysis and report choices change in parts', () => {
    const a = use(useAnalysis), p = use(useReportSetup);
    act(() => { a.current.change({ dropFlagged: true }); p.current.change({ author: 'S' }); });
    expect([a.current.dropFlagged, p.current.author]).toEqual([true, 'S']);
  });
  it('a file mapping is found by its columns', () => {
    const r = use(useMappings);
    act(() => { saveMapping(mapping); saveMapping({ ...mapping, id: 'm2' }); });
    expect(r.current.map((m) => m.id)).toEqual(['m2']);
    expect(mappingFor(['level', 'when', 'battery'], r.current)?.id).toBe('m2');
    expect(mappingFor(['level', 'time'], r.current)).toBeUndefined();
    expect(optionsFrom(mapping, ['battery', 'level', 'when'])).toMatchObject({ time: 2, use: [1], offset: 330 });
    act(() => { removeMapping('m2'); }); expect(r.current).toEqual([]);
  });
  it('the water level is set as read at the chosen section', () => {
    const r = use(useReachView);
    act(() => { r.current.setView({ station: 10, fall: 0.1 }); });
    act(() => { r.current.setHere(r.current.here + 0.3); });
    const { stage, here } = r.current;
    expect(here).toBeLessThan(stage);
    saveElsewhere('riversight.reach.v1', { fall: 99, station: -4 }); expect([r.current.fall, r.current.station]).toEqual([10, 0]);
  });
  it('river scenarios come from a file with new ids, or are refused with a reason', () => {
    const file = (x: unknown) => importRiverScenarios(JSON.stringify(x)), one = { id: 'drawn', name: 'Wet', shape: AS_DRAWN };
    const ok = file({ format: SCENARIO_FORMAT, scenarios: [one, { name: 'No shape' }] });
    expect(ok).toMatchObject({ ok: true, list: [{ name: 'Wet' }] });
    act(() => { if (ok.ok) setRiverScenarios(ok.list); }); expect(use(useRiverScenarios).current).toHaveLength(BUILT_IN_SCENARIOS.length + 1);
    expect([importRiverScenarios('x'), file({ scenarios: [] }), file({ format: SCENARIO_FORMAT, scenarios: [{}] })].map((r) => r.ok)).toEqual([false, false, false]);
  });
  it('spurs belong to their reach', () => {
    act(() => { setSpurs([spur as never, { ...spur, id: 's2', reachId: 'y' } as never]); });
    expect(use(() => useSpurs('y')).current.map((s) => s.id)).toEqual(['s2']);
  });
});
