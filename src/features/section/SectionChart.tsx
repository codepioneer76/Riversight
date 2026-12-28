'use client';
import { useId, useState } from 'react';
import { useSize } from '@/hooks/useSize';
import { elevationAt, type GroundPoint } from '@/lib/section/geometry';

interface SectionChartProps {
  points: GroundPoint[];
  waterLevel: number;
  /** Lets the water line be dragged. */
  onWaterLevel?: (v: number) => void;
  compare?: { points: GroundPoint[]; name: string } | null;
  channel?: { from: number; to: number; depth: number } | null;
  wall?: { from: number; to: number; crest: number } | null;
  height?: number;
  name: string;
}

const M = { top: 14, right: 16, bottom: 40, left: 54 };
function ticks(lo: number, hi: number, n: number): number[] {
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((k) => k * p).find((k) => k >= raw)!;
  return Array.from({ length: Math.floor(hi / step + 1e-9) - Math.ceil(lo / step - 1e-9) + 1 }, (_, i) => Number(((Math.ceil(lo / step - 1e-9) + i) * step).toFixed(6)));
}

/** Ground and water in a cross-section. Move over it to read values; drag the water line to change the level. */
export default function SectionChart({ points, waterLevel, onWaterLevel, compare, channel, wall, height = 320, name }: SectionChartProps) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [at, setAt] = useState<number | null>(null);
  const clip = useId();
  const every = [...points, ...(compare?.points ?? [])];
  const [x0, x1] = [Math.min(...every.map((p) => p.distance)), Math.max(...every.map((p) => p.distance))];
  const lo = Math.min(...every.map((p) => p.elevation)), hi = Math.max(waterLevel, wall?.crest ?? -Infinity, ...every.map((p) => p.elevation));
  const pad = (hi - lo) * 0.07 || 1, y0 = lo - pad, y1 = hi + pad;
  const W = Math.max(1, width - M.left - M.right), H = height - M.top - M.bottom;
  const X = (d: number) => M.left + ((d - x0) / (x1 - x0)) * W;
  const Y = (e: number) => M.top + H - ((e - y0) / (y1 - y0)) * H;
  const path = (p: GroundPoint[]) => p.map((q, i) => `${i ? 'L' : 'M'}${X(q.distance).toFixed(1)} ${Y(q.elevation).toFixed(1)}`).join('');
  const ground = `${path(points)}L${X(points[points.length - 1].distance)} ${M.top + H}L${X(points[0].distance)} ${M.top + H}Z`;
  const air = `${path(points)}L${X(points[points.length - 1].distance)} ${M.top}L${X(points[0].distance)} ${M.top}Z`;
  const here = at === null ? null : elevationAt(points, at);
  const other = at === null || !compare ? null : elevationAt(compare.points, at);
  const exaggeration = (H / (y1 - y0)) / (W / (x1 - x0));

  const level = (clientY: number, svg: SVGSVGElement) => {
    const e = y0 + ((M.top + H - (clientY - svg.getBoundingClientRect().top)) / H) * (y1 - y0);
    onWaterLevel?.(Math.round(Math.min(Math.max(...points.map((p) => p.elevation)), Math.max(lo, e)) * 10) / 10);
  };
  return (
    <div ref={ref} style={{ height }} className="relative w-full">
      {width > 0 && (
        <svg width={width} height={height} data-picture role="img" aria-label={`${name}: ground from ${lo.toFixed(1)} to ${Math.max(...points.map((p) => p.elevation)).toFixed(1)} metres, water level ${waterLevel.toFixed(2)} metres`} className="touch-pan-y select-none"
          onPointerMove={(e) => { const x = x0 + ((e.clientX - e.currentTarget.getBoundingClientRect().left - M.left) / W) * (x1 - x0); setAt(x >= x0 && x <= x1 ? x : null); }} onPointerLeave={() => setAt(null)}>
          <clipPath id={clip}><path d={air} /></clipPath>
          {ticks(y0, y1, 5).map((t) => <g key={t}><line x1={M.left} x2={M.left + W} y1={Y(t)} y2={Y(t)} stroke="var(--rs-grid)" /><text x={M.left - 8} y={Y(t)} dy="4" textAnchor="end" fontSize="12" fill="var(--rs-ink-muted)">{t}</text></g>)}
          <rect clipPath={`url(#${clip})`} x={M.left} width={W} y={Y(waterLevel)} height={Math.max(0, M.top + H - Y(waterLevel))} fill="var(--rs-series-1)" fillOpacity="0.3" />
          <path d={ground} fill="var(--rs-land)" fillOpacity="0.42" />
          {channel && <rect x={X(channel.from)} width={X(channel.to) - X(channel.from)} y={Y(waterLevel)} height={Math.max(0, Y(waterLevel - channel.depth) - Y(waterLevel))} fill="var(--rs-series-2)" fillOpacity="0.22" stroke="var(--rs-series-2)" strokeWidth="1.5" />}
          {wall && <path clipPath={`url(#${clip})`} d={`M${X(wall.from)} ${Y(wall.crest)}H${X(wall.to)}V${M.top + H}H${X(wall.from)}Z`} fill="var(--rs-ink)" fillOpacity="0.55" />}
          {compare && <path d={path(compare.points)} fill="none" stroke="var(--rs-series-3)" strokeWidth="2" strokeDasharray="6 4" />}
          <path d={path(points)} fill="none" stroke="var(--rs-ink)" strokeWidth="2" strokeLinejoin="round" />
          <line x1={M.left} x2={M.left + W} y1={Y(waterLevel)} y2={Y(waterLevel)} stroke="var(--rs-series-1)" strokeWidth="2" clipPath={`url(#${clip})`} />
          <line x1={M.left} x2={M.left + W} y1={M.top + H} y2={M.top + H} stroke="var(--rs-line-strong)" />
          {ticks(x0, x1, Math.max(3, Math.floor(W / 90))).map((t) => <text key={t} x={X(t)} y={M.top + H + 17} textAnchor="middle" fontSize="12" fill="var(--rs-ink-muted)">{t}</text>)}
          <text x={M.left + W / 2} y={height - 4} textAnchor="middle" fontSize="12" fill="var(--rs-ink-2)">{width < 420 ? `Distance across, m (heights ×${exaggeration.toFixed(0)})` : `Distance across, m. Heights drawn ${exaggeration.toFixed(0)} times larger than widths.`}</text>
          <text transform={`translate(13 ${M.top + H / 2}) rotate(-90)`} textAnchor="middle" fontSize="12" fill="var(--rs-ink-2)">Elevation, m</text>
          {here !== null && at !== null && <g pointerEvents="none"><line x1={X(at)} x2={X(at)} y1={M.top} y2={M.top + H} stroke="var(--rs-line-strong)" /><circle cx={X(at)} cy={Y(here)} r="4" fill="var(--rs-ink)" stroke="var(--rs-surface)" strokeWidth="2" /></g>}
          {onWaterLevel && (
            <g className="cursor-ns-resize touch-none" onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={(e) => { if (e.buttons === 1) level(e.clientY, e.currentTarget.ownerSVGElement!); }}>
              <rect x={M.left} width={W} y={Y(waterLevel) - 9} height="18" fill="transparent" /><path d={`M${M.left + W + 2} ${Y(waterLevel)}l11 -7v14Z`} fill="var(--rs-series-1)" />
            </g>
          )}
        </svg>
      )}
      {here !== null && at !== null && (
        <p className="type-caption pointer-events-none absolute top-1 rounded-control border border-line-strong bg-raised px-2.5 py-1.5 text-ink shadow-pop" style={X(at) > width / 2 ? { right: width - X(at) + 10 } : { left: X(at) + 10 }}>
          {at.toFixed(1)} m across<br />Ground {here.toFixed(2)} m<br />{waterLevel > here ? `Depth ${(waterLevel - here).toFixed(2)} m` : 'Dry'}
          {other !== null && <><br />{compare!.name}: {other.toFixed(2)} m</>}
        </p>
      )}
    </div>
  );
}
