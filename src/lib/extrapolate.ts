/**
 * Straight line through the first and last of the given evenly spaced values,
 * continued `steps` further. Arithmetic only: it is not a forecast model.
 */
export function extrapolateLinear(values: number[], steps: number): number | null {
  if (values.length < 2) return null;
  const last = values[values.length - 1];
  const perStep = (last - values[0]) / (values.length - 1);
  return last + perStep * steps;
}
