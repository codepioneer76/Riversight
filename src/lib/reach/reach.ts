/** One reach as the 3D, plan, section and depth tools see it: the synthetic one, or a survey the user imported. */
import type { Dataset } from '@/lib/datasets/dataset';
import { elevationAt, type GroundPoint } from '@/lib/section/geometry';
import { BED_RANGE, REACH, REACH_LENGTH, syntheticReach, type ReachStation } from './syntheticReach';

export interface Reach {
  id: string;
  name: string;
  source: string;
  /** Height reference in the user's words. Empty when not stated. */
  datum: string;
  synthetic: boolean;
  stations: ReachStation[];
  length: number;
  /** Distance between sections when it is the same everywhere, else null. */
  spacing: number | null;
  bed: [number, number];
  /** Water levels that make sense here, and the level to begin with. */
  stage: [number, number];
  start: number;
  /** Greatest section width, m. */
  width: number;
  /** Whether every point has a place on the map. */
  placed: boolean;
}

export const SYNTHETIC_ID = 'synthetic';
export const SYNTHETIC: Reach = {
  id: SYNTHETIC_ID, name: 'Synthetic reach', source: 'Drawing rule in src/lib/reach/syntheticReach.ts', datum: 'Water surface of the drawing, 0 m', synthetic: true,
  stations: syntheticReach, length: REACH_LENGTH, spacing: REACH.spacing, bed: [BED_RANGE[0], BED_RANGE[1]], stage: [-3, 4], start: 0, width: 2 * REACH.halfWidth, placed: false,
};

/** The section at evenly spaced points, so that neighbouring sections can be joined into a surface. Only for drawing. */
function mesh(section: GroundPoint[]): GroundPoint[] {
  const a = section[0].distance, b = section[section.length - 1].distance;
  return Array.from({ length: REACH.across }, (_, j) => { const distance = j === REACH.across - 1 ? b : a + ((b - a) * j) / (REACH.across - 1); return { distance, elevation: elevationAt(section, distance)! }; });
}

const cache = new WeakMap<Dataset, Reach>();
/** Sections in order downstream. The centreline is drawn straight, also when the survey has positions; those are for the map. */
export function surveyReach(d: Dataset): Reach {
  const known = cache.get(d);
  if (known) return known;
  const by = new Map<number, GroundPoint[]>();
  const at = new Map<number, Array<[number, number]>>(), placed = d.columns.length === 5;
  if (placed) for (const r of d.rows) { const p: [number, number] = [r[3], r[4]], s = at.get(r[0]); if (s) s.push(p); else at.set(r[0], [p]); }
  for (const [chainage, distance, elevation] of d.rows) { const s = by.get(chainage); if (s) s.push({ distance, elevation }); else by.set(chainage, [{ distance, elevation }]); }
  const sorted = [...by].sort((a, b) => a[0] - b[0]);
  const stations = sorted.map(([chainage, section], index): ReachStation => ({
    index, chainage, x: chainage - sorted[0][0], y: 0, nx: 0, ny: -1, section, mesh: mesh(section), centre: (section[0].distance + section[section.length - 1].distance) / 2, ...(placed && { at: at.get(chainage) }),
  }));
  const all = d.rows.map((r) => r[2]);
  let [lo, hi] = [Infinity, -Infinity];
  for (const e of all) { lo = Math.min(lo, e); hi = Math.max(hi, e); }
  const banks = stations.map((s) => Math.min(s.section[0].elevation, s.section[s.section.length - 1].elevation));
  const top = Math.ceil(Math.max(...banks) * 10) / 10, bottom = Math.floor(lo * 10) / 10;
  const gaps = stations.slice(1).map((s, i) => s.chainage - stations[i].chainage);
  const reach: Reach = {
    id: d.id, name: d.name, source: d.source, datum: d.datum, synthetic: false, placed, stations, length: stations[stations.length - 1].x, bed: [lo, hi],
    spacing: gaps.every((g) => Math.abs(g - gaps[0]) < 1e-6) ? gaps[0] : null,
    stage: [bottom, Math.max(top, bottom + 0.1)], start: Math.max(bottom, Math.floor(Math.min(...banks) * 10) / 10), width: Math.max(...stations.map((s) => s.section[s.section.length - 1].distance - s.section[0].distance)),
  };
  cache.set(d, reach);
  return reach;
}

/** Water level at a section. The level is given at the first section, and falls evenly by some metres in each kilometre. A real river always falls; how much must be measured. */
export const levelAt = (stations: readonly ReachStation[], s: Pick<ReachStation, 'chainage'>, stage: number, fall: number) => stage - (fall * (s.chainage - stations[0].chainage)) / 1000;
/** Index of the section closest to a chainage. */
export const nearestStation = (stations: ReachStation[], chainage: number) => stations.reduce((best, s, i) => (Math.abs(s.chainage - chainage) < Math.abs(stations[best].chainage - chainage) ? i : best), 0);
