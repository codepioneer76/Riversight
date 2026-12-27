/**
 * Geometry of a wall projecting from a bank, as sketched by the user. It answers
 * only "what shape is this and how much of the section does it cover?" It does not
 * predict flow, scour or stability, and it gives no design guidance.
 */
import { elevationAt, sectionProperties, type GroundPoint } from '@/lib/section/geometry';
import { nearestStation } from './reach';
import { REACH, type ReachStation } from './syntheticReach';

export interface Spur {
  id: string;
  /** The reach it is sketched on. */
  reachId: string;
  name: string;
  bank: 'left' | 'right';
  chainage: number;
  length: number;
  /** Angle to the bank on the downstream side, degrees. 90 is square to the bank; more than 90 points upstream. */
  angle: number;
  /** Crest elevation, m above the reference water surface. */
  crest: number;
  crestWidth: number;
}

export interface SpurGeometry {
  station: ReachStation;
  /** Distances across the section where the crest meets the bank, and where the wall ends. */
  root: number;
  tip: number;
  projection: number;
  areaOpen: number;
  areaCovered: number;
  widthOpen: number;
  widthCovered: number;
  /** Water over the crest, m. Negative when the crest is dry. */
  overCrest: number;
}

/** First place, coming from the bank, where the ground falls below the crest. */
function rootOf(points: GroundPoint[], bank: Spur['bank'], crest: number): number | null {
  const p = bank === 'left' ? points : [...points].reverse();
  if (p[0].elevation < crest) return p[0].distance;
  const i = p.findIndex((q) => q.elevation < crest);
  if (i < 0) return null;
  const [a, b] = [p[i - 1], p[i]];
  return a.distance + ((b.distance - a.distance) * (a.elevation - crest)) / (a.elevation - b.elevation);
}

/** Null when the crest is below the whole section or the wall would reach past the far side of the survey. */
export function spurGeometry(spur: Spur, stage: number, reach: ReachStation[]): SpurGeometry | null {
  const station = reach[nearestStation(reach, spur.chainage)];
  const ground = station.section;
  const root = rootOf(ground, spur.bank, spur.crest);
  if (root === null) return null;
  const projection = spur.length * Math.sin((spur.angle * Math.PI) / 180);
  const tip = root + (spur.bank === 'left' ? projection : -projection);
  const [from, to] = [Math.min(root, tip), Math.max(root, tip)];
  if (from < ground[0].distance || to > ground[ground.length - 1].distance) return null;

  // Ground raised to the crest between root and tip, with near-vertical ends.
  const e = 1e-6;
  const at = (x: number) => ({ distance: x, elevation: elevationAt(ground, x)! });
  const raise = (p: GroundPoint) => ({ distance: p.distance, elevation: Math.max(p.elevation, spur.crest) });
  // Where the ground passes through the crest it needs a point of its own. Without it, the line from a raised point to higher ground would cover too much.
  const through = ground.slice(1).flatMap((q, i) => { const p = ground[i], [u, v] = [p.elevation - spur.crest, q.elevation - spur.crest]; return u * v < 0 ? [{ distance: p.distance + ((q.distance - p.distance) * u) / (u - v), elevation: spur.crest }] : []; });
  const inner = [...ground, ...through].filter((p) => p.distance > from + e && p.distance < to - e).sort((p, q) => p.distance - q.distance);
  const raised = [...ground.filter((p) => p.distance < from), at(from), ...[at(from + e), ...inner, at(to - e)].map(raise), at(to), ...ground.filter((p) => p.distance > to)];
  const [before, after] = [sectionProperties(ground, stage), sectionProperties(raised, stage)];
  return {
    station, root, tip, projection, overCrest: stage - spur.crest,
    areaOpen: after.area, areaCovered: before.area - after.area, widthOpen: after.topWidth, widthCovered: before.topWidth - after.topWidth,
  };
}

/** Plan position of a point at a distance across a section. */
export const planPoint = (s: ReachStation, across: number): [number, number] => { const d = across - (s.centre ?? REACH.halfWidth); return [s.x + s.nx * d, s.y + s.ny * d]; };

/** The wall's two ends in plan. The downstream direction is square to the section. */
export function spurAxis(spur: Spur, g: SpurGeometry): [[number, number], [number, number]] {
  const along = spur.length * Math.cos((spur.angle * Math.PI) / 180);
  const s = g.station, root = planPoint(s, g.root), square = planPoint(s, g.tip);
  return [root, [square[0] - s.ny * along, square[1] + s.nx * along]];
}
