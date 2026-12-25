import { describe, expect, it } from 'vitest';
import { createBackup, labelOf, readBackup, restoreBackup, storedItems } from './backup';

/** Enough of Storage: keys are own properties, as in a browser. */
function fake(initial: Record<string, string>, room = Infinity) {
  const s = Object.assign(Object.create({
    getItem(k: string) { return Object.hasOwn(this, k) ? (this as unknown as Record<string, string>)[k] : null; },
    setItem(k: string, v: string) { if (v.length > room) throw new Error('full'); (this as unknown as Record<string, string>)[k] = v; },
    removeItem(k: string) { delete (this as unknown as Record<string, string>)[k]; },
  }), initial);
  return s as unknown as Storage;
}
describe('backup', () => {
  it('goes out and comes back, and leaves other sites’ keys alone', () => {
    const from = fake({ 'riversight.notes.v1': '[1]', other: 'x' }), file = readBackup(createBackup(from, '2', '2026-12-25T00:00:00Z'));
    if (!file.ok) throw new Error(file.error);
    const to = fake({ 'riversight.map.v1': '{}', other: 'y' });
    expect(restoreBackup(to, file.items)).toBe(true);
    expect({ ...to }).toEqual({ 'riversight.notes.v1': '[1]', other: 'y' });
  });
  it('keeps the old data when the new data does not fit', () => {
    const to = fake({ 'riversight.map.v1': '{}' }, 5);
    expect(restoreBackup(to, [['riversight.a', '1'], ['riversight.b', '123456789']])).toBe(false);
    expect({ ...to }).toEqual({ 'riversight.map.v1': '{}' });
  });
  it('refuses other files', () => { for (const t of ['x', '{}', '[]', 'null', '{"format":"riversight-backup-1","items":{"token":"a"}}', '{"format":"riversight-backup-1","items":{"riversight.a":1}}']) expect(readBackup(t).ok, t).toBe(false); });
  it('names what is stored', () => {
    expect(labelOf('riversight.river-training.scenarios.v1')).toBe('Engineering cases');
    expect(labelOf('riversight.methods.v1')).toBe('Typed-in methods');
    expect(storedItems(fake({ 'riversight.notes.v1': '12', z: '1' }))).toEqual([{ key: 'riversight.notes.v1', label: 'Research notes', bytes: 42 }]);
  });
});
