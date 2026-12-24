'use client';
import { useSyncExternalStore } from 'react';
import { createPersistentStore } from '@/lib/persistentStore';
import { REACH_LENGTH } from '@/lib/reach/syntheticReach';
import type { Spur } from '@/lib/reach/spur';

export const SPUR_LIMITS = { chainage: [0, REACH_LENGTH], length: [1, 300], angle: [30, 150], crest: [-6, 5], crestWidth: [0.5, 30] } as const;
export const MAX_SPURS = 30;
const NONE: Spur[] = [];

export function readSpur(x: unknown): Spur | null {
  if (typeof x !== 'object' || x === null) return null;
  const s = x as Record<string, unknown>;
  if (typeof s.id !== 'string' || typeof s.name !== 'string' || (s.bank !== 'left' && s.bank !== 'right')) return null;
  for (const [k, [lo, hi]] of Object.entries(SPUR_LIMITS)) { const v = s[k]; if (typeof v !== 'number' || !(v >= lo && v <= hi)) return null; }
  return { id: s.id, name: s.name.slice(0, 80), bank: s.bank, chainage: s.chainage as number, length: s.length as number, angle: s.angle as number, crest: s.crest as number, crestWidth: s.crestWidth as number };
}
const store = createPersistentStore<Spur[]>('riversight.spurs.v1', NONE, (x) => (Array.isArray(x) ? x.slice(0, MAX_SPURS).map(readSpur).filter((s): s is Spur => s !== null) : NONE));
export const useSpurs = () => useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
export const setSpurs = store.set;
