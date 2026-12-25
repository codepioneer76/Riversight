'use client';
import { useEffect, useRef, useState } from 'react';
import { ImageUp, Undo2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import { cn } from '@/lib/cn';
import { calibrate, toNumber, type AxisMarks, type DraftTable, type Pixel } from '@/lib/river-training';

type Mark = 'xa' | 'xb' | 'ya' | 'yb';
const MARKS: Array<{ id: Mark; text: string }> = [{ id: 'xa', text: 'First mark on the across axis' }, { id: 'xb', text: 'Second mark on the across axis' }, { id: 'ya', text: 'First mark on the upright axis' }, { id: 'yb', text: 'Second mark on the upright axis' }];
const tidy = (v: number, per: number) => { const d = per > 0 ? Math.min(12, Math.max(0, 1 - Math.floor(Math.log10(per)))) : 6; return Number(v.toFixed(d)); };

/**
 * Reads a printed curve from a picture: mark two known places on each axis, then the points of the curve.
 * The picture stays in this page and is not saved or sent anywhere.
 */
export default function ChartReader({ table: t, onAdd }: { table: DraftTable; onAdd: (p: Array<{ z: number | null; x: number; y: number }>, uncertainty: string) => void }) {
  const [src, setSrc] = useState<string | null>(null), [error, setError] = useState('');
  const [marks, setMarks] = useState<Partial<Record<Mark, Pixel>>>({}), [values, setValues] = useState<Record<Mark, string>>({ xa: '', xb: '', ya: '', yb: '' });
  const [step, setStep] = useState<Mark | 'curve'>('xa'), [points, setPoints] = useState<Pixel[]>([]), [curve, setCurve] = useState('');
  const [zoom, setZoom] = useState(1), [size, setSize] = useState({ w: 1, h: 1 });
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  const take = (f: File | undefined) => { if (!f) return; if (!/^image\/(png|jpeg|webp|gif|bmp)$/.test(f.type)) return setError('Choose a PNG or JPEG picture. For a PDF page, take a screenshot first.'); setError(''); setSrc(URL.createObjectURL(f)); setMarks({}); setPoints([]); setStep('xa'); };

  const ready = MARKS.every((m) => marks[m.id]) ;
  const axis = (a: Mark, b: Mark, log: boolean): AxisMarks => ({ a: marks[a]!, b: marks[b]!, va: toNumber(values[a]), vb: toNumber(values[b]), log });
  const cal = ready ? calibrate(axis('xa', 'xb', t.x.log), axis('ya', 'yb', t.y.log)) : null;
  const z = toNumber(curve), read = cal?.ok ? points.map((p) => { const v = cal.read(p), e = cal.perPixel(p); return { x: tidy(v.x, e.x), y: tidy(v.y, e.y), e }; }) : [];
  const click = (e: React.MouseEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect(), p = { x: ((e.clientX - box.left) / box.width) * size.w, y: ((e.clientY - box.top) / box.height) * size.h };
    if (step === 'curve') return setPoints([...points, p]);
    setMarks({ ...marks, [step]: p });
    const next = MARKS.findIndex((m) => m.id === step) + 1;
    setStep(next < MARKS.length ? MARKS[next].id : 'curve');
  };
  const add = () => {
    const worst = read.reduce((a, p) => ({ x: Math.max(a.x, p.e.x), y: Math.max(a.y, p.e.y) }), { x: 0, y: 0 });
    onAdd(read.map((p) => ({ z: t.twoWay ? z : null, x: p.x, y: p.y })), `Read from a picture; one pixel is ${Number(worst.x.toPrecision(2))} across and ${Number(worst.y.toPrecision(2))} upright, and the mark may be a few pixels off`);
    setPoints([]);
  };
  const r = 5 / zoom;

  return (
    <div className="space-y-3 border-l-2 border-accent pl-4">
      <div className="flex flex-wrap items-center gap-3"><Button className="h-8" onClick={() => file.current?.click()}><ImageUp size={14} aria-hidden />{src ? 'Choose another picture' : 'Choose picture'}</Button><input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Picture of the chart" onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />
        {src && <label className="type-caption flex items-center gap-2 text-ink-2">Size<input type="range" min={0.5} max={4} step={0.25} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-32" /></label>}
        <span className="type-caption text-ink-2">The picture stays on this page. It is not saved or sent.</span></div>
      {error && <p role="alert" className="type-caption text-crit">{error}</p>}
      {src && <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="max-h-[520px] overflow-auto border border-line bg-canvas" tabIndex={0} role="region" aria-label="Picture of the chart">
          <div className="relative" style={{ width: `${zoom * 100}%` }}>
            {/* A local file that is never sent through the image optimiser. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="The chart to read" className="block w-full select-none" draggable={false} onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} onError={() => setError('This picture cannot be opened.')} />
            <svg viewBox={`0 0 ${size.w} ${size.h}`} className="absolute inset-0 size-full cursor-crosshair" onClick={click}>
              {(() => { const k = size.w / 800; return <>
                {([['xa', 'xb'], ['ya', 'yb']] as const).map(([a, b]) => marks[a] && marks[b] && <line key={a} x1={marks[a].x} y1={marks[a].y} x2={marks[b].x} y2={marks[b].y} stroke="var(--rs-info)" strokeWidth={1.5 * k} strokeDasharray={`${6 * k}`} />)}
                {MARKS.map((m) => marks[m.id] && <circle key={m.id} cx={marks[m.id]!.x} cy={marks[m.id]!.y} r={r * k * 1.2} fill="none" stroke="var(--rs-info)" strokeWidth={2.5 * k} />)}
                {points.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={r * k} fill="var(--rs-crit)" fillOpacity={0.55} stroke="var(--rs-crit)" strokeWidth={1.5 * k} />)}
              </>; })()}
            </svg>
          </div>
        </div>
        <div className="space-y-3">
          <p className="type-td font-medium text-ink" aria-live="polite">{step === 'curve' ? 'Click along the curve' : `Click: ${MARKS.find((m) => m.id === step)!.text.toLowerCase()}`}</p>
          <ol className="space-y-1.5">{MARKS.map((m) => <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-2"><button type="button" onClick={() => setStep(m.id)} className={cn('type-caption text-left', step === m.id ? 'font-semibold text-accent' : 'text-ink-2')}>{m.text}{marks[m.id] ? ', placed' : ''}</button><input aria-label={`Value at: ${m.text}`} placeholder="Value" inputMode="decimal" value={values[m.id]} onChange={(e) => setValues({ ...values, [m.id]: e.target.value })} className={cn(CONTROL, 'h-8 px-2')} /></li>)}</ol>
          {cal && !cal.ok && <p role="alert" className="type-caption text-crit">{cal.error}</p>}
          <button type="button" onClick={() => setStep('curve')} className={cn('type-caption', step === 'curve' ? 'font-semibold text-accent' : 'text-ink-2')}>Points on the curve: {points.length}</button>
          {t.twoWay && <label className="type-caption block text-ink-2">Value of {t.z.name || 'the curve'}<input inputMode="decimal" value={curve} onChange={(e) => setCurve(e.target.value)} className={cn(CONTROL, 'mt-0.5 h-8 px-2')} /></label>}
          {read.length > 0 && <ul className="type-caption max-h-40 divide-y divide-line overflow-y-auto text-ink">{read.map((p, i) => <li key={i} className="flex justify-between py-0.5"><span>{p.x}</span><span>{p.y}</span></li>)}</ul>}
          <div className="flex gap-2"><Button className="h-8" disabled={!points.length} onClick={() => setPoints(points.slice(0, -1))}><Undo2 size={14} aria-hidden />Undo</Button><Button className="h-8" variant="primary" disabled={!cal?.ok || !points.length || (t.twoWay && Number.isNaN(z))} onClick={add}>Add {points.length || ''} points</Button></div>
        </div>
      </div>}
    </div>
  );
}
