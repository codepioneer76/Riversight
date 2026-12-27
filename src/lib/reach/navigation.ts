/**
 * Least available depth along a reach, found geometrically: at each section, the
 * best position for a channel of the required width is the one whose shallowest
 * point is deepest. The reach is controlled by its worst section.
 * Bends, squat, waves and currents are not considered.
 */
import { elevationAt, type GroundPoint } from '@/lib/section/geometry';
import type { ReachStation } from './syntheticReach';

export interface ChannelPosition { depth: number; from: number; to: number }

/** Highest ground between two distances, including the interpolated ends. */
function highest(points: GroundPoint[], from: number, to: number): number {
  let top = Math.max(elevationAt(points, from)!, elevationAt(points, to)!);
  for (const p of points) if (p.distance > from && p.distance < to) top = Math.max(top, p.elevation);
  return top;
}

export function bestChannel(points: GroundPoint[], width: number, waterLevel: number): ChannelPosition | null {
  const start = points[0].distance, end = points[points.length - 1].distance;
  if (!(width > 0) || width > end - start) return null;
  // The best window has an edge at a ground point, or its two edges at equal height.
  const starts = new Set<number>([start, end - width]);
  for (const p of points) for (const s of [p.distance, p.distance - width]) if (s >= start && s <= end - width) starts.add(s);
  const sorted = [...starts].sort((a, b) => a - b);
  let best: ChannelPosition | null = null;
  const consider = (from: number) => {
    const depth = waterLevel - highest(points, from, from + width);
    if (!best || depth > best.depth + 1e-9) best = { depth, from, to: from + width };
  };
  const gap = (s: number) => elevationAt(points, s)! - elevationAt(points, s + width)!;
  sorted.forEach((s, i) => {
    consider(s);
    if (i === 0) return;
    const [g0, g1] = [gap(sorted[i - 1]), gap(s)];
    if (g0 * g1 < 0) consider(sorted[i - 1] + ((s - sorted[i - 1]) * g0) / (g0 - g1));
  });
  return best;
}

export interface DepthProfilePoint extends ChannelPosition { index: number; chainage: number }

export interface NavigationResult {
  profile: DepthProfilePoint[];
  controlling: DepthProfilePoint;
  /** Lengths of reach, m, where the depth is below the requirement. */
  shortfalls: Array<{ from: number; to: number; least: number }>;
  /** Share of sections that meet the requirement, 0 to 1. */
  available: number;
}

export function analyseNavigation(reach: ReachStation[], width: number, required: number, stage: number, fall = 0): NavigationResult | null {
  const profile: DepthProfilePoint[] = [];
  for (const s of reach) {
    const c = bestChannel(s.section, width, stage - (fall * (s.chainage - reach[0].chainage)) / 1000);
    if (!c) return null;
    profile.push({ index: s.index, chainage: s.chainage, ...c });
  }
  const controlling = profile.reduce((a, b) => (b.depth < a.depth ? b : a));
  const shortfalls: NavigationResult['shortfalls'] = [];
  let open: NavigationResult['shortfalls'][number] | null = null;
  for (const p of profile) {
    if (p.depth < required) {
      if (open) { open.to = p.chainage; open.least = Math.min(open.least, p.depth); }
      else shortfalls.push((open = { from: p.chainage, to: p.chainage, least: p.depth }));
    } else open = null;
  }
  return { profile, controlling, shortfalls, available: profile.filter((p) => p.depth >= required).length / profile.length };
}
