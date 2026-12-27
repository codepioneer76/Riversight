import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { PARTS, STATUS, checklist, read, total } from '../../scripts/checklist.mjs';

it('the completion checklist agrees with the list it is counted from', () => {
  const d = read();
  expect(readFileSync(new URL('../../docs/MASTER_COMPLETION_CHECKLIST.md', import.meta.url), 'utf8').replace(/\r/g, '')).toBe(checklist(d));
  expect(PARTS.reduce((s: number, p) => s + Number(p[2]), 0)).toBe(100);
  expect(new Set(d.requirements.map((r: { id: string }) => r.id)).size).toBe(238);
  // Nothing is called unfinished without saying what is left, and nothing is called finished without evidence.
  for (const r of d.requirements) { expect(STATUS[r.now as keyof typeof STATUS], r.id).toBeTruthy(); expect(r.now === 'C' ? r.evidence : r.left, r.id).toBeTruthy(); }
  // Everything open names what it waits for, and everything in the register of missing things is waited for.
  const register = readFileSync(new URL('../../docs/MISSING_REQUIREMENTS.md', import.meta.url), 'utf8'), known = [...register.matchAll(/^\| (M\d+) \|/gm)].map((m) => m[1]), needed = new Set(d.requirements.flatMap((r: { needs?: string[] }) => r.needs ?? []));
  for (const r of d.requirements as Array<{ id: string; now: string; needs?: string[] }>) expect(r.now === 'C' ? [] : (r.needs ?? []).filter((n) => known.includes(n)).length, r.id).toEqual(r.now === 'C' ? [] : r.needs?.length || -1);
  expect(known.filter((k) => !needed.has(k) && k !== 'M21')).toEqual([]);
  // The assignment has not begun, so the whole cannot be above three quarters.
  expect(d.requirements.filter((r: { area: string }) => r.area === 'R').every((r: { now: string }) => r.now === 'B')).toBe(true);
  expect(total(d)).toBeLessThan(75);
});
