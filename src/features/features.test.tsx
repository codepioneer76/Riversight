import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SELF_TEST_CASES, SELF_TEST_METHOD } from '@/lib/river-training/selfTest';
import { RIVER_TRAINING_METHODOLOGY, compileDraft, practiceDraft, verifyCase } from '@/lib/river-training';
import { telemetryStore } from '@/hooks/telemetryStore';
import { alertLogStore } from '@/data/alertLogStore';
import { allDatasets, datasetCollection } from '@/data/datasetStore';
import { newTile } from '@/lib/boards';
import type { LimitEvent } from '@/lib/events/detect';
import { EMPTY_LOG } from '@/lib/events/shelf';
import WorkspaceError from '@/app/(workspaces)/error';
import HandlingLog from './alerts/HandlingLog';
import ShelvePanel from './alerts/ShelvePanel';
import DockPanel from './command/DockPanel';
import EventList from './command/EventList';
import TileBody from './command/Tiles';
import ImportForm from './data/ImportForm';
import Readiness from './river-training/Readiness';
import VerificationTable from './river-training/VerificationTable';

vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }));
beforeEach(() => { localStorage.clear(); alertLogStore.set(EMPTY_LOG); });

describe('verification on screen', () => {
  const good = verifyCase(SELF_TEST_METHOD, SELF_TEST_CASES[0]);
  it('shows expected, calculated, both errors and the outcome', () => {
    render(<VerificationTable reports={[good]} />);
    expect(screen.getByText('1 passed, 0 failed, 0 not run')).toBeTruthy();
    const heads = within(screen.getAllByRole('table')[0]).getAllByRole('columnheader').map((h) => h.textContent);
    expect(heads).toEqual(['Result', 'Expected', 'Calculated', 'Absolute error', 'Relative error', 'Tolerance basis', 'Outcome']);
    expect(screen.getAllByText('Pass').length).toBe(good.comparisons.length);
  });
  it('shows a failure as a failure', () => {
    const c = SELF_TEST_CASES[0], wrong = verifyCase(SELF_TEST_METHOD, { ...c, expected: c.expected.map((e) => ({ ...e, value: e.value * 2 + 1 })) });
    render(<VerificationTable reports={[wrong]} />);
    expect(screen.getByText('0 passed, 1 failed, 0 not run')).toBeTruthy();
    expect(screen.queryByText('Pass')).toBeNull();
  });
  it('never claims a result where no example was entered', () => {
    render(<VerificationTable reports={[]} />);
    expect(screen.getByText('Not verified.')).toBeTruthy();
    expect(screen.queryByText(/passed/i)).toBeNull();
  });
});

describe('the state of the professor’s method', () => {
  const states = () => screen.getAllByRole('listitem').map((l) => l.textContent);
  it('is read from the program: nothing supplied, nothing approved', () => {
    const report = SELF_TEST_CASES.map((c) => verifyCase(RIVER_TRAINING_METHODOLOGY, { ...c, methodologyId: RIVER_TRAINING_METHODOLOGY.id }));
    expect(report.every((r) => r.outcome === 'not-run')).toBe(true);
    render(<Readiness active={{ draft: null, method: RIVER_TRAINING_METHODOLOGY, cases: [], problems: [] }} reports={[]} />);
    expect(states()).toEqual(['Engine self-checkPasses', 'Reference documentNot supplied', 'Equations0 entered', 'Published examples0 entered', 'ReproducedCannot run yet', 'ApprovedNo']);
  });
  it('stays unapproved for a method typed in by the user, even when its examples pass', () => {
    const draft = practiceDraft('p', '2026-01-01'), c = compileDraft(draft);
    if (!c.method) throw new Error('The practice method must compile.');
    render(<Readiness active={{ draft, method: c.method, cases: c.cases, problems: c.problems }} reports={c.cases.map((x) => verifyCase(c.method!, x))} />);
    expect(states().at(-1)).toBe('ApprovedNo');
  });
});

describe('events and shelving', () => {
  const event: LimitEvent = { id: 'e1', stationId: 'STN-001', metric: 'waterLevel', state: 'critical', previous: 'warning', value: 12.3, limit: 12, ruleId: 'r', timestamp: 0, acknowledged: false };
  it('offers to acknowledge an open event, and to resolve an acknowledged one', () => {
    const { rerender } = render(<EventList events={[event]} empty="None" />);
    expect(screen.getByRole('button', { name: /^Acknowledge: Water level reached critical/ })).toBeTruthy();
    rerender(<EventList events={[{ ...event, acknowledged: true }]} empty="None" />);
    expect(screen.queryByRole('button', { name: /^Acknowledge/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Resolve/ })).toBeTruthy();
    rerender(<EventList events={[{ ...event, shelved: true }]} empty="None" />);
    expect(screen.getByText(/Varanasi Ghats Station.*Shelved/)).toBeTruthy();
  });
  it('shelves only with a reason, and logs who did it', async () => {
    const user = userEvent.setup();
    alertLogStore.set({ ...EMPTY_LOG, actor: 'Shyam' });
    render(<ShelvePanel stationId="STN-001" metric="waterLevel" />);
    const button = screen.getByRole('button', { name: 'Shelve' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    await user.type(screen.getByLabelText('Reason'), 'Sensor under repair');
    await user.click(button);
    const { shelves, log } = alertLogStore.getSnapshot();
    expect(shelves).toMatchObject([{ scope: 'live', stationId: 'STN-001', metric: 'waterLevel', by: 'Shyam' }]);
    expect(shelves[0].until - shelves[0].from).toBe(86_400_000);
    expect(log).toMatchObject([{ action: 'shelved', reason: 'Sensor under repair', by: 'Shyam' }]);
    await user.click(screen.getByRole('button', { name: 'Return now' }));
    expect(alertLogStore.getSnapshot().log[0].action).toBe('returned');
  });
  it('leaves notices off when the browser refuses them', async () => {
    vi.stubGlobal('Notification', { permission: 'denied', requestPermission: async () => 'denied' });
    render(<HandlingLog />);
    await userEvent.selectOptions(screen.getByLabelText('Notices from the browser'), 'critical');
    expect((await screen.findByRole('alert')).textContent).toMatch(/did not allow notices/);
    expect(alertLogStore.getSnapshot().notify).toBe('off');
    vi.unstubAllGlobals();
  });
});

describe('panels and tiles', () => {
  it('can be moved, resized and removed without a mouse drag', async () => {
    const nudge = vi.fn(), width = vi.fn(), remove = vi.fn(), user = userEvent.setup();
    render(<DockPanel id="a" name="Map" title="Map" width={6} first last={false} dock={{ arranging: true, dragged: null, setDragged: () => {} }} onDropBefore={() => {}} onNudge={nudge} onWidth={width} onRemove={remove}>x</DockPanel>);
    expect((screen.getByRole('button', { name: 'Move Map earlier' }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Move Map later' }));
    await user.selectOptions(screen.getByLabelText('Width of Map'), 'Full width');
    await user.click(screen.getByRole('button', { name: 'Hide Map' }));
    expect([nudge.mock.calls, width.mock.calls, remove.mock.calls.length]).toEqual([[[1]], [[12]], 1]);
  });
  it('says so when a station is not in the view, instead of showing a value', () => {
    telemetryStore.setMode('record');
    const { container } = render(<TileBody tile={{ ...newTile('value', 't'), stations: ['gone'], metric: 'waterLevel' }} />);
    expect(container.textContent).toBe('This station is not in the view you have chosen.');
  });
  it('shows text as text', () => {
    const { container } = render(<TileBody tile={{ ...newTile('text', 't'), text: '<img src=x onerror=alert(1)>' }} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('importing a file', () => {
  const start = (kind: 'cross-section' | 'reach-survey', done = vi.fn()) => { render(<ImportForm initialKind={kind} onDone={done} onGeo={async () => null} />); return { done, user: userEvent.setup() }; };
  it('lists every fault with its row and keeps nothing', async () => {
    const { done, user } = start('cross-section');
    await user.click(screen.getByRole('textbox', { name: /Drop a file here/ }));
    await user.paste('distance,elevation\n0,3\n20,abc\n10,\n60,2');
    await user.type(screen.getByLabelText('Name'), 'Section'); await user.type(screen.getByLabelText('Source'), 'Test');
    await user.click(screen.getByRole('button', { name: 'Check and import' }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['Row 3: elevation: "abc" is not a number.', 'Row 4: elevation: "" is not a number.']);
    expect(done).not.toHaveBeenCalled();
    expect(allDatasets()).toEqual([]);
  });
  it('asks for a name and a source before it keeps anything', async () => {
    const { done, user } = start('cross-section');
    await user.click(screen.getByRole('textbox', { name: /Drop a file here/ })); await user.paste('distance,elevation\n0,3\n20,-1\n60,2');
    await user.click(screen.getByRole('button', { name: 'Check and import' }));
    expect(screen.getByText('Enter where the data comes from.')).toBeTruthy();
    expect(done).not.toHaveBeenCalled();
  });
  it('converts a survey in feet, writes that down and saves it in the database', async () => {
    const { done, user } = start('cross-section');
    await user.click(screen.getByRole('textbox', { name: /Drop a file here/ })); await user.paste('distance,elevation\n0,10\n100,-10\n200,10');
    await user.type(screen.getByLabelText('Name'), 'Section'); await user.type(screen.getByLabelText('Source'), 'Test');
    await user.selectOptions(screen.getByLabelText('Distance is in'), 'ft');
    await user.click(screen.getByRole('button', { name: 'Check and import' }));
    await waitFor(() => expect(done).toHaveBeenCalled());
    const d = allDatasets()[0];
    expect(d.rows).toEqual([[0, 10], [30.48, -10], [60.96, 10]]);
    expect(d.history[0].what).toBe('Added. Converted to metres: distance from ft (× 0.3048)');
    await datasetCollection.replace([]);
  });
});

it('a workspace that fails says what is safe and offers to try again', async () => {
  const reset = vi.fn();
  render(<WorkspaceError error={new Error('Broken on purpose')} reset={reset} />);
  expect(screen.getByRole('alert').textContent).toContain('Broken on purpose');
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(reset).toHaveBeenCalledOnce();
});
