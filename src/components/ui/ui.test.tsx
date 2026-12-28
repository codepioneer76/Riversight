import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Button from './Button';
import { SelectField, TextField } from './Field';
import RangeField from './RangeField';
import { ResizeHandle } from './Split';
import Status, { ThresholdStatus } from './Status';
import { Cell, RowHead, Table } from './Table';
import ToggleGroup from './ToggleGroup';

describe('form fields', () => {
  it('ties the label and the error to the box, so that a screen reader says both', () => {
    const { rerender } = render(<TextField label="Name" />);
    expect(screen.getByLabelText('Name').getAttribute('aria-invalid')).toBeNull();
    rerender(<TextField label="Name" error="Enter a name." />);
    const box = screen.getByRole('textbox', { name: 'Name' });
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(box.getAttribute('aria-describedby')!)!.textContent).toBe('Enter a name.');
  });
  it('gives two fields with the same label different ids', () => {
    render(<><SelectField label="Unit"><option>m</option></SelectField><SelectField label="Unit"><option>ft</option></SelectField></>);
    const [a, b] = screen.getAllByLabelText('Unit');
    expect(a.id).not.toBe(b.id);
  });
});

describe('slider with an exact box', () => {
  function Host({ spy }: { spy: (v: number) => void }) { const [v, set] = useState(5); return <RangeField label="Stage" unit="m" min={0} max={10} step={0.1} value={v} onChange={(x) => { set(x); spy(x); }} />; }
  it('applies a number in range and refuses one outside, with a reason', async () => {
    const spy = vi.fn(), user = userEvent.setup();
    render(<Host spy={spy} />);
    const box = screen.getByRole('textbox', { name: 'Stage, exact value' });
    await user.clear(box); await user.type(box, '7.5');
    expect(spy).toHaveBeenLastCalledWith(7.5);
    spy.mockClear();
    await user.clear(box); await user.type(box, '70');
    expect(screen.getByRole('alert').textContent).toBe('Use a number from 0 to 10.');
    // 7 was in range while typing; 70 never reaches the value.
    expect(spy.mock.calls.flat()).toEqual([7]);
    await user.tab();
    expect((box as HTMLInputElement).value).toBe('7.0');
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('does not take text for a number', async () => {
    const spy = vi.fn(), user = userEvent.setup();
    render(<Host spy={spy} />);
    await user.clear(screen.getByRole('textbox')); await user.type(screen.getByRole('textbox'), 'abc');
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('border between two panes', () => {
  const setup = (sized: 'before' | 'after') => { const spy = vi.fn(); render(<ResizeHandle label="Width" sized={sized} axis="x" size={300} min={200} max={310} initial={250} onSize={spy} />); return { spy, handle: screen.getByRole('separator', { name: 'Width' }) }; };
  it('moves with the arrow keys, stops at its limits and goes home', () => {
    const { spy, handle } = setup('before');
    fireEvent.keyDown(handle, { key: 'ArrowLeft' }); fireEvent.keyDown(handle, { key: 'ArrowRight' }); fireEvent.keyDown(handle, { key: 'Home' }); fireEvent.keyDown(handle, { key: 'a' });
    expect(spy.mock.calls).toEqual([[284, true], [310, true], [250, true]]);
    expect(handle.getAttribute('aria-valuenow')).toBe('300');
  });
  it('turns the keys round when the pane is on the other side', () => { const { spy, handle } = setup('after'); fireEvent.keyDown(handle, { key: 'ArrowLeft' }); expect(spy).toHaveBeenCalledWith(310, true); });
});

describe('states, buttons and tables', () => {
  it('says every state in words, not only by colour', () => {
    render(<>{(['normal', 'warning', 'critical', 'unknown', 'unset'] as const).map((s) => <ThresholdStatus key={s} state={s} />)}<Status tone="ok">Passed</Status></>);
    for (const word of ['Normal', 'Warning', 'Critical', 'No reading', 'No rule', 'Passed']) expect(screen.getByText(word)).toBeTruthy();
  });
  it('never submits a form unless asked to', () => { render(<><Button>Plain</Button><Button type="submit">Save</Button></>); expect([...screen.getAllByRole('button')].map((b) => (b as HTMLButtonElement).type)).toEqual(['button', 'submit']); });
  it('tells which toggles are on', async () => {
    const spy = vi.fn();
    render(<ToggleGroup label="Measures" options={[{ value: 'a', label: 'Level' }, { value: 'b', label: 'Depth' }]} selected={['b']} onToggle={spy} />);
    expect(screen.getByRole('button', { name: 'Depth', pressed: true })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Level', pressed: false }));
    expect(spy).toHaveBeenCalledWith('a');
  });
  it('gives a table a name, and lets the keyboard scroll it', () => {
    render(<Table caption="Readings" columns={[{ label: 'Station' }, { label: 'Open', hidden: true }]}><tr><RowHead>Assi</RowHead><Cell>5</Cell></tr></Table>);
    expect(screen.getByRole('table', { name: 'Readings' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Readings' }).tabIndex).toBe(0);
    expect(screen.getByRole('columnheader', { name: 'Open' })).toBeTruthy();
    expect(screen.getByRole('rowheader', { name: 'Assi' })).toBeTruthy();
  });
});
