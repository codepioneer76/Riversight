'use client';
import { useMemo } from 'react';
import { DEPTH_CLASSES, depthClass } from '@/lib/reach/depthScale';
import type { NavigationResult } from '@/lib/reach/navigation';
import { planPoint, spurAxis, spurGeometry, type Spur } from '@/lib/reach/spur';
import { syntheticReach as reach } from '@/lib/reach/syntheticReach';

// Drawn with y downwards, so north stays up.
const xy = ([x, y]: [number, number]) => `${x.toFixed(1)} ${(-y).toFixed(1)}`;
const edge = reach.flatMap((s) => [planPoint(s, 0), planPoint(s, 360)]);
const PAD = 190;
const X0 = Math.min(...edge.map((p) => p[0])) - PAD, X1 = Math.max(...edge.map((p) => p[0])) + PAD;
const Y0 = Math.min(...edge.map((p) => -p[1])) - PAD, Y1 = Math.max(...edge.map((p) => -p[1])) + PAD;

interface PlanMapProps { stage: number; station: number; onStation: (i: number) => void; navigation?: NavigationResult | null; required?: number; spurs?: Spur[] }

/** Depth over the synthetic reach in plan. Click, drag or use the arrow keys to move the section line. */
export default function PlanMap({ stage, station, onStation, navigation, required = 0, spurs = [] }: PlanMapProps) {
  const areas = useMemo(() => {
    const d = DEPTH_CLASSES.map(() => '');
    for (let i = 1; i < reach.length; i++) for (let j = 1; j < reach[i].section.length; j++) {
      const [a, b] = [reach[i - 1], reach[i]];
      const c = [a.section[j - 1], a.section[j], b.section[j], b.section[j - 1]];
      const depth = stage - c.reduce((t, p) => t + p.elevation, 0) / 4;
      d[depthClass(depth)] += `M${xy(planPoint(a, c[0].distance))}L${xy(planPoint(a, c[1].distance))}L${xy(planPoint(b, c[2].distance))}L${xy(planPoint(b, c[3].distance))}Z`;
    }
    return d;
  }, [stage]);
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
  return (
    <svg viewBox={`${X0} ${Y0} ${X1 - X0} ${Y1 - Y0}`} className="block h-auto w-full cursor-crosshair touch-none select-none" role="slider" tabIndex={0}
      aria-label="Section position along the synthetic reach" aria-valuemin={0} aria-valuemax={reach.length - 1} aria-valuenow={station} aria-valuetext={`Chainage ${s.chainage} metres`}
      onKeyDown={onKeyDown} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e); }} onPointerMove={(e) => { if (e.buttons === 1) pick(e); }}>
      {areas.map((d, i) => d && <path key={i} d={d} fill={`var(${DEPTH_CLASSES[i].token})`} stroke={`var(${DEPTH_CLASSES[i].token})`} strokeWidth="2.5" />)}
      {navigation && <path d={`M${navigation.profile.map((p) => xy(planPoint(reach[p.index], p.from))).join('L')}M${navigation.profile.map((p) => xy(planPoint(reach[p.index], p.to))).join('L')}`} fill="none" stroke="var(--rs-surface)" strokeWidth="9" />}
      {navigation && navigation.profile.slice(1).map((b, k) => {
        const a = navigation.profile[k];
        return (a.depth < required || b.depth < required) && <path key={b.index} d={`M${xy(planPoint(reach[k], a.from))}L${xy(planPoint(reach[k], a.to))}L${xy(planPoint(reach[k + 1], b.to))}L${xy(planPoint(reach[k + 1], b.from))}Z`} fill="var(--rs-crit)" stroke="var(--rs-crit)" strokeWidth="10" />;
      })}
      {reach.filter((r) => r.chainage % 1000 === 0).map((r) => <text key={r.index} className="max-sm:hidden" x={planPoint(r, -90)[0]} y={-planPoint(r, -90)[1] + 34} fontSize="104" textAnchor="middle" fill="var(--rs-ink-2)">{r.chainage / 1000} km</text>)}
      <path d={`M${xy(planPoint(s, -30))}L${xy(planPoint(s, 390))}`} stroke="var(--rs-surface)" strokeWidth="26" /><path d={`M${xy(planPoint(s, -30))}L${xy(planPoint(s, 390))}`} stroke="var(--rs-series-2)" strokeWidth="14" />
      {spurs.map((p) => { const g = spurGeometry(p, stage); return g && <path key={p.id} d={`M${spurAxis(p, g).map(xy).join('L')}`} stroke="var(--rs-unverified)" strokeWidth={Math.max(34, p.crestWidth)} fill="none"><title>{p.name}</title></path>; })}
    </svg>
  );
}
