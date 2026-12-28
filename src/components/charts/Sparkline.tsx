/** Shape of recent values only. The figure beside it carries the number. */
export default function Sparkline({ values: all, width = 132, height = 28 }: { values: number[]; width?: number; height?: number }) {
  const values = all.filter(Number.isFinite);
  if (values.length < 2) return null;
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const x = (i: number) => (i / (values.length - 1)) * (width - 8) + 2;
  const y = (v: number) => (max === min ? height / 2 : height - 4 - ((v - min) / (max - min)) * (height - 8));
  const last = values.length - 1;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline points={values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} fill="none" stroke="var(--rs-series-1)" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx={x(last)} cy={y(values[last])} r="2.5" fill="var(--rs-series-1)" />
    </svg>
  );
}
