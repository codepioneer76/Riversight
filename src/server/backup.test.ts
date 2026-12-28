/** The command that copies the server's file, run as its owner would run it, while the file is open. Then the copy is put in place of a lost one. */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, expect, it } from 'vitest';
import type { Submission } from '@/lib/api/observations';
import { STORAGE_LIMITS, Storage } from './storage';

const root = mkdtempSync(path.join(tmpdir(), 'riversight-copy-')), T0 = Date.parse('2026-07-01T00:00:00Z');
afterAll(() => rmSync(root, { recursive: true, force: true }));
const open = (folder: string) => { mkdirSync(folder, { recursive: true }); return new Storage(path.join(folder, 'riversight.db')); };
const batch = (from: number, n: number): Submission => ({ station: 'OWN-1', source: 'Test logger', nature: 'observed', units: new Map([['waterLevel', 'm']]), health: null, readings: Array.from({ length: n }, (_, i) => ({ metric: 'waterLevel' as const, time: T0 + (from + i) * 60_000, value: 5 + i / 100 })) });
const run = (folder: string, to: string) => { try { return { code: 0, said: execFileSync(process.execPath, ['--no-warnings', 'scripts/backup-storage.mjs', to], { env: { ...process.env, RIVERSIGHT_DATA_DIR: folder }, encoding: 'utf8', stdio: 'pipe' }) }; } catch (e) { const x = e as { status: number; stderr: string }; return { code: x.status, said: x.stderr }; } };

it('copies an open file, and the copy brings back what was there', () => {
  const folder = path.join(root, 'data'), copy = path.join(root, 'copies', 'one.db'), s = open(folder);
  s.add(batch(0, 500), T0);
  const first = run(folder, copy);
  expect(first).toMatchObject({ code: 0, said: expect.stringContaining('500 readings of 1 series') });
  // What is written afterwards is not in the copy, and the site goes on writing.
  s.add(batch(500, 20), T0); s.close();

  const lost = path.join(root, 'new-disk'); open(lost).close();
  for (const end of ['', '-wal', '-shm']) rmSync(path.join(lost, `riversight.db${end}`), { force: true });
  copyFileSync(copy, path.join(lost, 'riversight.db'));
  const back = open(lost), [info] = back.series();
  expect(info).toMatchObject({ station: 'OWN-1', metric: 'waterLevel', count: 500 });
  expect(back.readings(info.id, { from: 0, to: T0 * 2, limit: 1000 })).toEqual(batch(0, 500).readings.map((r) => [r.time, r.value]));
  back.add(batch(500, 1), T0); expect(back.series()[0].count).toBe(501); back.close();
});
it('writes over nothing, and says why it cannot copy', () => {
  const there = path.join(root, 'mine.db'); writeFileSync(there, 'mine');
  expect(run(path.join(root, 'data'), there)).toMatchObject({ code: 1, said: expect.stringContaining('exists already') });
  expect(run(path.join(root, 'nowhere'), path.join(root, 'x.db'))).toMatchObject({ code: 1, said: expect.stringContaining('Nothing has been stored yet') });
  expect(existsSync(path.join(root, 'x.db'))).toBe(false);
});
it('keeps fifty copies of browsers, and not one more', () => {
  const s = open(path.join(root, 'many')), keep = (i: number) => s.addSnapshot({ id: `c${i}`, name: `Copy ${i}`, version: 'x', body: '{}' }, T0 + i);
  for (let i = 0; i < STORAGE_LIMITS.snapshots; i++) keep(i);
  expect(s.snapshots()).toHaveLength(50); expect(() => keep(50)).toThrow(/At most 50 copies/); expect(s.snapshots()).toHaveLength(50); s.close();
});
