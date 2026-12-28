/**
 * A SYNTHETIC river reach for exercising the 3D, section, depth and hydraulics
 * tools. The shape is a drawing rule, not a morphological model: a sine-curved
 * centreline, a bed that is deeper on the outside of bends, two shallow
 * crossings and reproducible noise. It represents no real place.
 *
 * Elevations are relative to the reference water surface (stage 0 m), which is
 * treated as level along the reach.
 */
import { hashToUnit } from '@/lib/simulation/seededRandom';
import type { GroundPoint } from '@/lib/section/geometry';

export const REACH = { stations: 121, across: 41, spacing: 50, halfWidth: 180 } as const;

export interface ReachStation {
  index: number;
  /** Distance along the centreline, m. */
  chainage: number;
  x: number;
  y: number;
  /** Unit vector pointing to the right bank. */
  nx: number;
  ny: number;
  section: GroundPoint[];
  /** Evenly spaced points for drawing, when the survey is not evenly spaced. */
  mesh?: GroundPoint[];
  /** Distance across the section that lies on the centreline. Half the synthetic width unless given. */
  centre?: number;
  /** Longitude and latitude of each point of `section`, when the survey states them. */
  at?: Array<[number, number]>;
}

function bedElevation(i: number, u: number): number {
  const s = i / (REACH.stations - 1);
  const bend = Math.sin(s * Math.PI * 4);
  const crossing = Math.exp(-(((s - 0.255) / 0.03) ** 2)) * 2.4 + Math.exp(-(((s - 0.74) / 0.035) ** 2)) * 2.9;
  const centre = bend * 0.36;
  const depth = (5.4 + Math.abs(bend) * 2.6 - crossing) * (1 - Math.min(1, Math.abs((u - centre) / (0.86 - centre * Math.sign(u - centre)))) ** 2.4);
  const bar = Math.exp(-(((s - 0.52) / 0.05) ** 2) - ((u + 0.18) / 0.2) ** 2) * 3.6;
  const noise = (hashToUnit(`reach:${i}:${Math.round(u * 20)}`) - 0.5) * 0.35;
  const bank = Math.max(0, Math.abs(u) - 0.8) * 24;
  return Math.round((-depth + bar + noise + bank) * 100) / 100;
}

function build(): ReachStation[] {
  const { stations, across, spacing, halfWidth } = REACH;
  const out: ReachStation[] = [];
  let x = 0, y = 0;
  for (let i = 0; i < stations; i++) {
    const heading = Math.sin((i / (stations - 1)) * Math.PI * 4 + Math.PI / 2) * 0.85;
    if (i > 0) { x += Math.cos(heading) * spacing; y += Math.sin(heading) * spacing; }
    out.push({
      index: i, chainage: i * spacing, x, y, nx: Math.sin(heading), ny: -Math.cos(heading),
      section: Array.from({ length: across }, (_, j) => {
        const u = (j / (across - 1)) * 2 - 1;
        return { distance: (u + 1) * halfWidth, elevation: bedElevation(i, u) };
      }),
    });
  }
  return out;
}

export const syntheticReach: ReachStation[] = build();
export const REACH_LENGTH = (REACH.stations - 1) * REACH.spacing;
export const BED_RANGE = syntheticReach.reduce(
  ([lo, hi], s) => [Math.min(lo, ...s.section.map((p) => p.elevation)), Math.max(hi, ...s.section.map((p) => p.elevation))], [Infinity, -Infinity]);
