import { useState, type PointerEvent } from 'react';

interface Plot { from: number; to: number; left: number; right: number; xs: number[]; onPick?: (x: number) => void; onZoom?: (from: number, to: number) => void }

/**
 * Clicking and dragging on a chart, worked out from where the pointer is. Recharts reports the point it last
 * highlighted, which on a touch screen or a fast click can be the one before.
 */
export function usePlotPointer({ from, to, left, right, xs, onPick, onZoom }: Plot) {
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null);
  /** The drawn value nearest to the pointer. */
  const at = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect(), share = (e.clientX - box.left - left) / (box.width - left - right);
    if (!(to > from) || share < -0.02 || share > 1.02) return null;
    const x = from + share * (to - from);
    return xs.reduce<number | null>((best, v) => (best === null || Math.abs(v - x) < Math.abs(best - x) ? v : best), null);
  };
  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => { if (e.button !== 0) return; const x = at(e); if (x !== null) setDrag({ a: x, b: x }); },
    onPointerMove: (e: PointerEvent<HTMLElement>) => { if (!drag || !onZoom) return; const x = at(e); if (x !== null && x !== drag.b) setDrag({ ...drag, b: x }); },
    onPointerUp: () => {
      if (!drag) return;
      setDrag(null);
      const [a, b] = [Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)];
      if (a !== b) onZoom?.(a, b); else onPick?.(a);
    },
    onPointerLeave: () => setDrag(null),
    onPointerCancel: () => setDrag(null),
  };
  return { drag: drag && drag.a !== drag.b ? drag : null, handlers: onPick || onZoom ? handlers : {} };
}
