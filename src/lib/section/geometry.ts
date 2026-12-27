/** A surveyed ground point: distance across the channel and ground elevation, both in metres. */
export interface GroundPoint { distance: number; elevation: number }

export interface SectionProperties {
  area: number;
  wettedPerimeter: number;
  topWidth: number;
  hydraulicRadius: number;
  hydraulicDepth: number;
  maxDepth: number;
  /** The water reaches an end of the survey, so area and width are too small. */
  overflowsSurvey: boolean;
}

export function checkSection(points: GroundPoint[]): string | null {
  if (points.length < 3) return 'A section needs at least three points.';
  if (points.some((p) => !Number.isFinite(p.distance) || !Number.isFinite(p.elevation))) return 'Every point needs a distance and an elevation.';
  if (points.some((p, i) => i > 0 && p.distance <= points[i - 1].distance)) return 'Distances must increase from one point to the next.';
  return null;
}

/**
 * Flow area, wetted perimeter and top width below a level water surface, for ground
 * joined by straight lines. This is exact plane geometry, not a hydraulic model.
 * Separate low points all fill, as if they were connected upstream.
 */
export function sectionProperties(points: GroundPoint[], waterLevel: number): SectionProperties {
  const problem = checkSection(points);
  if (problem) throw new Error(problem);
  let area = 0, wettedPerimeter = 0, topWidth = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const da = waterLevel - a.elevation, db = waterLevel - b.elevation;
    if (da <= 0 && db <= 0) continue;
    const dx = b.distance - a.distance;
    const slope = Math.hypot(dx, b.elevation - a.elevation) / dx;
    // Share of this segment that is under water.
    const wet = da > 0 && db > 0 ? dx : (dx * Math.max(da, db)) / Math.abs(da - db);
    area += (wet * (Math.max(0, da) + Math.max(0, db))) / 2;
    topWidth += wet;
    wettedPerimeter += wet * slope;
  }
  const maxDepth = Math.max(0, waterLevel - Math.min(...points.map((p) => p.elevation)));
  return {
    area, wettedPerimeter, topWidth, maxDepth,
    hydraulicRadius: wettedPerimeter > 0 ? area / wettedPerimeter : 0,
    hydraulicDepth: topWidth > 0 ? area / topWidth : 0,
    overflowsSurvey: waterLevel > points[0].elevation || waterLevel > points[points.length - 1].elevation,
  };
}

export function elevationAt(points: GroundPoint[], x: number): number | null {
  if (x < points[0].distance || x > points[points.length - 1].distance) return null;
  const i = Math.max(1, points.findIndex((p) => p.distance >= x));
  const a = points[i - 1], b = points[i];
  return a.elevation + ((b.elevation - a.elevation) * (x - a.distance)) / (b.distance - a.distance);
}

/** Areas of rise and fall between two surveys, over the distance both cover. */
export function sectionChange(before: GroundPoint[], after: GroundPoint[]): { deposition: number; erosion: number; from: number; to: number; /** Greatest rise and greatest fall of the bed at one place, m. */ rise: number; fall: number } | null {
  const from = Math.max(before[0].distance, after[0].distance);
  const to = Math.min(before[before.length - 1].distance, after[after.length - 1].distance);
  if (to <= from) return null;
  const xs = [...new Set([from, to, ...before, ...after].map((p) => (typeof p === 'number' ? p : p.distance)))].filter((x) => x >= from && x <= to).sort((a, b) => a - b);
  let deposition = 0, erosion = 0, rise = 0, fall = 0;
  for (let i = 1; i < xs.length; i++) {
    const d = [xs[i - 1], xs[i]].map((x) => elevationAt(after, x)! - elevationAt(before, x)!);
    const dx = xs[i] - xs[i - 1];
    rise = Math.max(rise, ...d); fall = Math.max(fall, -d[0], -d[1]);
    if (d[0] * d[1] >= 0) {
      const s = ((d[0] + d[1]) / 2) * dx;
      if (s > 0) deposition += s; else erosion -= s;
    } else {
      const cross = (dx * Math.abs(d[0])) / (Math.abs(d[0]) + Math.abs(d[1]));
      const [s0, s1] = [(d[0] * cross) / 2, (d[1] * (dx - cross)) / 2];
      deposition += Math.max(0, s0) + Math.max(0, s1);
      erosion += Math.max(0, -s0) + Math.max(0, -s1);
    }
  }
  return { deposition, erosion, from, to, rise, fall };
}
