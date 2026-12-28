/** Change between two surveys of the same reach, by plane geometry and the trapezoidal rule along the river. */
import { sectionChange } from '@/lib/section/geometry';
import type { Reach } from './reach';

export interface ChangePoint { chainage: number; /** Areas of ground gained and lost at this section, m². */ risen: number; lowered: number; from: number; to: number; /** Greatest rise and fall of the bed at one place of the section, m. */ rise: number; fall: number }
export interface ReachChange {
  points: ChangePoint[];
  /** Volumes between the first and last shared section, m³. */
  risen: number;
  lowered: number;
  /** Sections of either survey with no partner at the same chainage. */
  unmatched: number;
  /** Shared chainages where the two sections do not overlap across the river. */
  apart: number;
}

/** Compares sections at the same chainage only. Nothing is interpolated between sections. */
export function reachChange(before: Reach, after: Reach): ReachChange {
  const old = new Map(before.stations.map((s) => [s.chainage, s])), points: ChangePoint[] = [];
  let apart = 0, shared = 0;
  for (const s of after.stations) {
    const o = old.get(s.chainage);
    if (!o) continue;
    shared++;
    const c = sectionChange(o.section, s.section);
    if (c) points.push({ chainage: s.chainage, risen: c.deposition, lowered: c.erosion, from: c.from, to: c.to, rise: c.rise, fall: c.fall }); else apart++;
  }
  const volume = (k: 'risen' | 'lowered') => points.slice(1).reduce((v, p, i) => v + ((points[i][k] + p[k]) / 2) * (p.chainage - points[i].chainage), 0);
  return { points, risen: volume('risen'), lowered: volume('lowered'), unmatched: before.stations.length + after.stations.length - 2 * shared, apart };
}
