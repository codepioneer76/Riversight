/** Depth classes for the plan map and the 3D view, in metres. The last class is open-ended. */
export const DEPTH_LIMITS = [1, 2, 3, 4.5, 6] as const;
export const DEPTH_CLASSES = [
  { label: 'Dry', token: '--rs-land' },
  { label: '0 to 1', token: '--rs-depth-1' }, { label: '1 to 2', token: '--rs-depth-2' }, { label: '2 to 3', token: '--rs-depth-3' },
  { label: '3 to 4.5', token: '--rs-depth-4' }, { label: '4.5 to 6', token: '--rs-depth-5' }, { label: 'Over 6', token: '--rs-depth-6' },
] as const;

export function depthClass(depth: number): number {
  if (depth <= 0) return 0;
  const i = DEPTH_LIMITS.findIndex((l) => depth < l);
  return i < 0 ? DEPTH_CLASSES.length - 1 : i + 1;
}
