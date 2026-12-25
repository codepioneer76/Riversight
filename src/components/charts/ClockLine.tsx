'use client';
import { useCursor } from '@/hooks/useTelemetry';

interface ClockLineProps { from: number; to: number; /** Space around the plot, in pixels. */ left: number; right: number; top: number; bottom: number }

/** The shared clock over a chart. It is a layer of its own, so a chart is not redrawn each time the clock moves. */
export default function ClockLine({ from, to, left, right, top, bottom }: ClockLineProps) {
  const t = useCursor();
  if (!(to > from) || t < from || t > to) return null;
  return <span aria-hidden data-clock className="pointer-events-none absolute w-px bg-ink" style={{ top, bottom, left: `calc(${left}px + (100% - ${left + right}px) * ${(t - from) / (to - from)})` }} />;
}
