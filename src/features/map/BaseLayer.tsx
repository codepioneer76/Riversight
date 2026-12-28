'use client';
import { useEffect, useReducer, useRef, useState } from 'react';
import { RotateCw, WifiOff } from 'lucide-react';
import { Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import Button from '@/components/ui/Button';
import { BASEMAPS } from '@/config/siteConfig';

const FAILURES = 4;

/**
 * The background map. If the tile service cannot be reached it says so, offers to
 * try again and draws a coordinate grid, so the rest of the map stays usable.
 */
export function BaseLayer({ id, opacity, grid }: { id: string; opacity: number; grid: { visible: boolean; opacity: number } }) {
  const provider = BASEMAPS.find((b) => b.id === id) ?? BASEMAPS[0];
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const errors = useRef(0);
  const retry = () => { errors.current = 0; setFailed(false); setAttempt((n) => n + 1); };
  return (
    <>
      {provider.url && (
        <TileLayer key={`${provider.id}:${attempt}`} url={provider.url} attribution={provider.attribution} maxNativeZoom={provider.maxZoom} maxZoom={provider.maxZoom} opacity={opacity}
          eventHandlers={{
            tileload: () => { errors.current = 0; setFailed(false); },
            tileerror: () => { if (++errors.current >= FAILURES) setFailed(true); },
          }} />
      )}
      {(grid.visible || !provider.url || failed) && <Graticule opacity={grid.opacity} />}
      {provider.url && failed && (
        <div role="alert" className="absolute left-14 right-3 top-2.5 z-[1100] mx-auto flex w-fit max-w-[calc(100%-4.25rem)] items-center gap-3 rounded-control border border-line-strong bg-raised py-1 pl-3 pr-1 shadow-pop">
          <WifiOff size={16} aria-hidden className="shrink-0 text-warn" />
          <p className="type-meta min-w-0 text-ink"><strong className="font-semibold">{provider.label} cannot be reached.</strong> Showing a grid.</p>
          <Button className="h-8 px-2.5" onClick={retry}><RotateCw size={14} aria-hidden />Try again</Button>
        </div>
      )}
    </>
  );
}

const STEPS = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10];

/** Lines on the map, labels along its left and lower edges where they cover nothing. */
function Graticule({ opacity }: { opacity: number }) {
  const map = useMap();
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useMapEvents({ move: redraw, zoomend: redraw, resize: redraw });
  const bounds = map.getBounds(), size = map.getSize();
  const [w, e, s, n] = [bounds.getWest(), bounds.getEast(), bounds.getSouth(), bounds.getNorth()];
  const step = STEPS.find((d) => (e - w) / d <= 9) ?? 20;
  const at = (lo: number, hi: number) => Array.from({ length: Math.max(0, Math.floor(hi / step) - Math.ceil(lo / step) + 1) }, (_, i) => (Math.ceil(lo / step) + i) * step);
  const digits = Math.max(0, Math.ceil(-Math.log10(step)));
  const name = (v: number, plus: string, minus: string) => `${Math.abs(v).toFixed(digits)}° ${v < 0 ? minus : plus}`;
  const [pad, lat] = [(e - w) / 2, (n - s) / 2];
  const style = { color: 'var(--rs-line-strong)', weight: 1, opacity: 0.5 * opacity };
  const xs = at(w, e), ys = at(s, n);
  return (
    <>
      {xs.map((x) => <Polyline key={`x${x.toFixed(4)}`} positions={[[s - lat, x], [n + lat, x]]} interactive={false} pathOptions={style} />)}
      {ys.map((y) => <Polyline key={`y${y.toFixed(4)}`} positions={[[y, w - pad], [y, e + pad]]} interactive={false} pathOptions={style} />)}
      <div aria-hidden className="type-caption pointer-events-none absolute inset-0 z-[450] overflow-hidden text-ink-2" style={{ opacity }}>
        {ys.map((y) => { const top = map.latLngToContainerPoint([y, w]).y; return top > 90 && top < size.y - 50 && <span key={y} className="absolute left-2" style={{ top: top - 20 }}>{name(y, 'N', 'S')}</span>; })}
        {xs.map((x) => { const left = map.latLngToContainerPoint([s, x]).x; return left > 60 && left < size.x - 150 && <span key={x} className="absolute bottom-7" style={{ left: left + 5 }}>{name(x, 'E', 'W')}</span>; })}
      </div>
    </>
  );
}

/** Leaflet only notices window changes. Panes also change size when the inspector or sidebar opens. */
export function FitToPane() {
  const map = useMap();
  useEffect(() => {
    const o = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    o.observe(map.getContainer());
    return () => o.disconnect();
  }, [map]);
  return null;
}
