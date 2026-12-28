'use client';
import { useMemo } from 'react';
import { DEPTH_CLASSES, depthClass } from '@/lib/reach/depthScale';
import type { NavigationResult } from '@/lib/reach/navigation';
import { planPoint, spurAxis, spurGeometry, type Spur } from '@/lib/reach/spur';
import { levelAt, nearestStation, type Reach } from '@/lib/reach/reach';
import type { ReachStation } from '@/lib/reach/syntheticReach';

// Drawn with y downwards, so north stays up.
const xy = ([x, y]: [number, number]) => `${x.toFixed(1)} ${(-y).toFixed(1)}`;
const ends = (s: ReachStation): [number, number] => [s.section[0].distance, s.section[s.section.length - 1].distance];

interface PlanMapProps { reach: Reach; stage: number; fall: number; station: number; onStation: (i: number) => void; navigation?: NavigationResult | null; required?: number; spurs?: Spur[] }

/** Depth over the reach in plan. Click, drag or use the arrow keys to move the section line. */
export default function PlanMap({ reach: source, stage, fall, station, onStation, navigation, required = 0, spurs = [] }: PlanMapProps) {
  const reach = source.stations;
  // Line widths and labels are sized for the 6 km synthetic reach and scale with the drawing.
  const { k, X0, X1, Y0, Y1 } = useMemo(() => {
    const e = source.stations.flatMap((s) => ends(s).map((d) => planPoint(s, d)));
    const xs = e.map((p) => p[0]), ys = e.map((p) => -p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const scale = Math.max(x1 - x0, y1 - y0) / 5000, pad = 190 * scale;
    return { k: scale, X0: x0 - pad, X1: x1 + pad, Y0: y0 - pad, Y1: y1 + pad };
  }, [source]);
  const areas = useMemo(() => {
    const reach = source.stations;
    const d = DEPTH_CLASSES.map(() => '');
    for (let i = 1; i < reach.length; i++) for (let j = 1; j < (reach[i].mesh ?? reach[i].section).length; j++) {
      const [a, b] = [reach[i - 1], reach[i]];
      const [p, q] = [a.mesh ?? a.section, b.mesh ?? b.section];
      const c = [p[j - 1], p[j], q[j], q[j - 1]];
      const depth = (levelAt(reach, a, stage, fall) + levelAt(reach, b, stage, fall)) / 2 - c.reduce((t, p) => t + p.elevation, 0) / 4;
      d[depthClass(depth)] += `M${xy(planPoint(a, c[0].distance))}L${xy(planPoint(a, c[1].distance))}L${xy(planPoint(b, c[2].distance))}L${xy(planPoint(b, c[3].distance))}Z`;
    }
    return d;
  }, [source, stage, fall]);
  const s = reach[station];
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const m = e.currentTarget.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    onStation(reach.reduce((a, b) => (Math.hypot(b.x - p.x, -b.y - p.y) < Math.hypot(a.x - p.x, -a.y - p.y) ? b : a)).index);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const next = { ArrowRight: station + 1, ArrowUp: station + 1, ArrowLeft: station - 1, ArrowDown: station - 1, PageUp: station + 10, PageDown: station - 10, Home: 0, End: reach.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onStation(Math.min(reach.length - 1, Math.max(0, next)));
  };
  const every = Math.max(1, Math.ceil(reach.length / 7));
  const labels = source.synthetic ? reach.filter((r) => r.chainage % 1000 === 0) : reach.filter((_, i) => i % every === 0);
  return (
    <svg viewBox={`${X0} ${Y0} ${X1 - X0} ${Y1 - Y0}`} className="block h-auto w-full cursor-crosshair touch-none select-none" role="slider" tabIndex={0}
      aria-label="Section position along the reach" aria-valuemin={0} aria-valuemax={reach.length - 1} aria-valuenow={station} aria-valuetext={`Chainage ${s.chainage} metres`}
      onKeyDown={onKeyDown} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e); }} onPointerMove={(e) => { if (e.buttons === 1) pick(e); }}>
      {areas.map((d, i) => d && <path key={i} d={d} fill={`var(${DEPTH_CLASSES[i].token})`} stroke={`var(${DEPTH_CLASSES[i].token})`} strokeWidth={2.5 * k} />)}
      {navigation && <path d={`M${navigation.profile.map((p) => xy(planPoint(reach[p.index], p.from))).join('L')}M${navigation.profile.map((p) => xy(planPoint(reach[p.index], p.to))).join('L')}`} fill="none" stroke="var(--rs-surface)" strokeWidth={9 * k} />}
      {navigation && navigation.profile.slice(1).map((b, k) => {
        const a = navigation.profile[k];
        return (a.depth < required || b.depth < required) && <path key={b.index} d={`M${xy(planPoint(reach[k], a.from))}L${xy(planPoint(reach[k], a.to))}L${xy(planPoint(reach[k + 1], b.to))}L${xy(planPoint(reach[k + 1], b.from))}Z`} fill="var(--rs-crit)" stroke="var(--rs-crit)" strokeWidth={10 * k} />;
      })}
      {labels.map((r) => <text key={r.index} className="max-sm:hidden" x={planPoint(r, ends(r)[0] - 90 * k)[0]} y={-planPoint(r, ends(r)[0] - 90 * k)[1] + 34 * k} fontSize={104 * k} textAnchor="middle" fill="var(--rs-ink-2)">{source.synthetic ? `${r.chainage / 1000} km` : `${r.chainage} m`}</text>)}
      <path d={`M${xy(planPoint(s, ends(s)[0] - 30 * k))}L${xy(planPoint(s, ends(s)[1] + 30 * k))}`} stroke="var(--rs-surface)" strokeWidth={26 * k} /><path d={`M${xy(planPoint(s, ends(s)[0] - 30 * k))}L${xy(planPoint(s, ends(s)[1] + 30 * k))}`} stroke="var(--rs-series-2)" strokeWidth={14 * k} />
      {spurs.map((p) => { const g = spurGeometry(p, levelAt(reach, reach[nearestStation(reach, p.chainage)], stage, fall), reach); return g && <path key={p.id} d={`M${spurAxis(p, g).map(xy).join('L')}`} stroke="var(--rs-unverified)" strokeWidth={Math.max(34 * k, p.crestWidth)} fill="none"><title>{p.name}</title></path>; })}
    </svg>
  );
}
