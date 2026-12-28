export interface Summary { count: number; min: number; max: number; mean: number; sd: number; p10: number; median: number; p90: number }

/** Linear interpolation between order statistics (the usual spreadsheet method). */
export function percentile(sorted: number[], p: number): number {
  const k = (sorted.length - 1) * p;
  const i = Math.floor(k);
  return sorted[i] + (sorted[Math.min(i + 1, sorted.length - 1)] - sorted[i]) * (k - i);
}

/** Sample statistics (n − 1). Null for an empty series. */
export function summarise(values: number[]): Summary | null {
  const n = values.length;
  if (n === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
  return { count: n, min: s[0], max: s[n - 1], mean, sd, p10: percentile(s, 0.1), median: percentile(s, 0.5), p90: percentile(s, 0.9) };
}

/** Pearson correlation. Null when it is undefined. */
export function correlation(x: number[], y: number[]): number | null {
  const n = Math.min(x.length, y.length);
  if (n < 3) return null;
  const mx = x.slice(0, n).reduce((a, b) => a + b, 0) / n, my = y.slice(0, n).reduce((a, b) => a + b, 0) / n;
  let xy = 0, xx = 0, yy = 0;
  for (let i = 0; i < n; i++) { xy += (x[i] - mx) * (y[i] - my); xx += (x[i] - mx) ** 2; yy += (y[i] - my) ** 2; }
  return xx === 0 || yy === 0 ? null : xy / Math.sqrt(xx * yy);
}
