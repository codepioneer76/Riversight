interface StaffGaugeProps {
  label: string;
  value: number;
  max: number;
  unit: string;
  limits: Array<{ value: number; label: string }>;
}

const H = 264;
const TOP = 10;
const STAFF_X = 74;
const STAFF_W = 46;

/**
 * A staff gauge: the graduated board surveyors read water level from.
 * Long marks are whole units, medium are halves, short are tenths.
 */
export default function StaffGauge({ label, value, max, unit, limits }: StaffGaugeProps) {
  const y = (v: number) => TOP + H - (Math.min(max, Math.max(0, v)) / max) * H;
  const tenths = Array.from({ length: Math.round(max * 10) + 1 }, (_, i) => i);
  const right = STAFF_X + STAFF_W;
  return (
    <svg viewBox={`0 0 232 ${H + 22}`} className="h-auto w-full max-w-[232px]" role="img"
      aria-label={`${label}: ${value.toFixed(2)} ${unit} on a scale from 0 to ${max} ${unit}. ${limits.map((l) => `${l.label} limit ${l.value} ${unit}`).join(', ')}.`}>
      <rect x={STAFF_X} y={TOP} width={STAFF_W} height={H} fill="var(--rs-canvas)" stroke="var(--rs-line-strong)" />
      <rect x={STAFF_X + 1} y={TOP + 1} width={STAFF_W - 2} height={H - 2} fill="var(--rs-series-1)" opacity="0.4"
        style={{ transform: `scaleY(${Math.min(1, Math.max(0, value / max))})`, transformBox: 'fill-box', transformOrigin: 'bottom', transition: 'transform 600ms ease-out' }} />
      {tenths.map((t) => {
        const whole = t % 10 === 0;
        const len = whole ? 24 : t % 5 === 0 ? 16 : 8;
        return <line key={t} x1={right - len} x2={right} y1={y(t / 10)} y2={y(t / 10)} stroke="var(--rs-ink)" strokeWidth={whole ? 1.75 : 1} opacity={whole ? 1 : 0.65} />;
      })}
      {tenths.filter((t) => t % 10 === 0).map((t) => (
        <text key={t} x={STAFF_X + 11} y={y(t / 10)} dy={t === 0 ? -4 : t === max * 10 ? 14 : 5} textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--rs-ink)">{t / 10}</text>
      ))}
      {limits.map((l) => (
        <g key={l.label}>
          <line x1={right} x2={right + 14} y1={y(l.value)} y2={y(l.value)} stroke="var(--rs-ink-2)" strokeWidth="1.5" strokeDasharray="6 4" />
          <text x={right + 18} y={y(l.value)} dy="4" fontSize="12.5" fill="var(--rs-ink-2)">{l.label} {l.value}</text>
        </g>
      ))}
      <g style={{ transform: `translateY(${y(value)}px)`, transition: 'transform 600ms ease-out' }}>
        <path d={`M${STAFF_X - 12} -7L${STAFF_X - 1} 0L${STAFF_X - 12} 7Z`} fill="var(--rs-ink)" />
        <text x={STAFF_X - 17} dy="6" textAnchor="end" fontSize="18" fontWeight="600" fill="var(--rs-ink)" style={{ fontVariantNumeric: 'tabular-nums' }}>{value.toFixed(2)}</text>
      </g>
    </svg>
  );
}
