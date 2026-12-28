/** One sieve: opening in millimetres and percentage by mass that is finer. */
export interface SievePoint { size: number; finer: number }

export function checkGradation(points: SievePoint[]): string | null {
  if (points.length < 2) return 'Enter at least two sieves.';
  if (points.some((p) => !(p.size > 0))) return 'Sieve sizes must be greater than zero.';
  if (points.some((p) => !(p.finer >= 0 && p.finer <= 100))) return 'Percent finer must be between 0 and 100.';
  const s = [...points].sort((a, b) => a.size - b.size);
  if (s.some((p, i) => i > 0 && p.size === s[i - 1].size)) return 'Each sieve size can appear only once.';
  if (s.some((p, i) => i > 0 && p.finer < s[i - 1].finer)) return 'Percent finer cannot fall as the sieve size increases.';
  return null;
}

/**
 * Size (mm) at which `percent` of the sample is finer, by linear interpolation on
 * the logarithm of size. Null outside the measured range: it never extrapolates.
 */
export function percentileSize(points: SievePoint[], percent: number): number | null {
  const s = [...points].sort((a, b) => a.size - b.size);
  for (let i = 0; i < s.length; i++) {
    if (s[i].finer === percent) return s[i].size;
    if (i > 0 && s[i - 1].finer < percent && percent < s[i].finer) {
      const t = (percent - s[i - 1].finer) / (s[i].finer - s[i - 1].finer);
      return Math.exp(Math.log(s[i - 1].size) + t * (Math.log(s[i].size) - Math.log(s[i - 1].size)));
    }
  }
  return null;
}

/** Coefficients of uniformity and curvature, as used in soil classification. */
export function gradationSummary(points: SievePoint[]) {
  const d = Object.fromEntries([10, 16, 30, 50, 60, 84, 90].map((p) => [p, percentileSize(points, p)])) as Record<10 | 16 | 30 | 50 | 60 | 84 | 90, number | null>;
  return {
    d,
    uniformity: d[60] && d[10] ? d[60] / d[10] : null,
    curvature: d[30] && d[10] && d[60] ? d[30] ** 2 / (d[10] * d[60]) : null,
  };
}
