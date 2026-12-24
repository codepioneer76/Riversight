import type { CrossSectionPoint, DepthBand } from '@/types/bathymetry';

/** Geometry computed from the section itself (trapezoidal rule across the width). */
export function summariseSection(points: CrossSectionPoint[]) {
  if (points.length < 2) throw new Error('A cross-section needs at least two points.');
  let area = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].distance - points[i - 1].distance;
    if (dx <= 0) throw new Error('Cross-section distances must increase.');
    area += (dx * (points[i].depth + points[i - 1].depth)) / 2;
  }
  const depths = points.map((p) => p.depth);
  const channelWidth = points[points.length - 1].distance - points[0].distance;
  return {
    minDepth: Math.min(...depths),
    maxDepth: Math.max(...depths),
    avgDepth: area / channelWidth,
    channelWidth,
    flowArea: area,
  };
}

/** Share of the width whose segment mid-depth falls in each 1 m band. */
export function depthBands(points: CrossSectionPoint[]): DepthBand[] {
  const total = points[points.length - 1].distance - points[0].distance;
  const bands = Math.max(1, Math.floor(Math.max(...points.map((p) => p.depth))) + 1);
  const width = new Array<number>(bands).fill(0);
  for (let i = 1; i < points.length; i++) {
    const mid = (points[i].depth + points[i - 1].depth) / 2;
    width[Math.min(bands - 1, Math.floor(mid))] += points[i].distance - points[i - 1].distance;
  }
  return width.map((w, i) => ({ from: i, to: i + 1, percentage: (w / total) * 100 }));
}
