'use client';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useWorkspace } from '@/workspace/workspaceStore';

interface HandleProps { label: string; /** Which side of the handle the sized pane is on. */ sized: 'before' | 'after'; axis: 'x' | 'y'; size: number; min: number; max: number; initial: number; onSize: (px: number, done: boolean) => void; className?: string }

/** Drag, or use the arrow keys. Double-click or Home restores the original size. */
export function ResizeHandle({ label, sized, axis, size, min, max, initial, onSize, className }: HandleProps) {
  const start = useRef<{ at: number; size: number } | null>(null);
  const sign = sized === 'before' ? 1 : -1;
  const clamp = (v: number) => Math.round(Math.min(max, Math.max(min, v)));
  const at = (e: React.PointerEvent) => clamp(start.current!.size + sign * ((axis === 'x' ? e.clientX : e.clientY) - start.current!.at));
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { [axis === 'x' ? 'ArrowRight' : 'ArrowDown']: 16, [axis === 'x' ? 'ArrowLeft' : 'ArrowUp']: -16 }[e.key];
    if (step === undefined && e.key !== 'Home') return;
    e.preventDefault();
    onSize(step === undefined ? initial : clamp(size + sign * step), true);
  };
  return (
    <div role="separator" tabIndex={0} aria-label={label} aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'} aria-valuemin={min} aria-valuemax={max} aria-valuenow={size} onKeyDown={onKeyDown} onDoubleClick={() => onSize(initial, true)}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId); start.current = { at: axis === 'x' ? e.clientX : e.clientY, size }; }}
      onPointerMove={(e) => { if (start.current) onSize(at(e), false); }} onPointerUp={(e) => { if (start.current) { onSize(at(e), true); start.current = null; } }}
      className={cn('group relative z-10 hidden shrink-0 touch-none bg-line outline-none lg:block', axis === 'x' ? 'w-px cursor-col-resize' : 'h-px cursor-row-resize', className)}>
      <span aria-hidden className={cn('absolute transition-colors group-hover:bg-accent/70 group-focus-visible:bg-accent group-active:bg-accent', axis === 'x' ? '-inset-x-[3px] inset-y-0' : 'inset-x-0 -inset-y-[3px]')} />
    </div>
  );
}

/** Size of one pane: live while dragging, saved when the drag ends. */
export function usePaneSize(id: string, initial: number) {
  const { sizes, update } = useWorkspace();
  const [drag, setDrag] = useState<number | null>(null);
  const onSize = (px: number, done: boolean) => { if (done) { setDrag(null); update({ sizes: { ...sizes, [id]: px } }); } else setDrag(px); };
  return [drag ?? sizes[id] ?? initial, onSize] as const;
}

interface SplitProps { id: string; label: string; axis: 'x' | 'y'; sized: 'before' | 'after'; initial: number; min: number; max: number; before: ReactNode; after: ReactNode; className?: string }

/** Two panes with a movable border. The other pane takes the rest. Below 1024 px they stack at their natural size. */
export default function Split({ id, label, axis, sized, initial, min, max, before, after, className }: SplitProps) {
  const [size, onSize] = usePaneSize(id, initial);
  const shown = Math.min(max, Math.max(min, size));
  const style = { '--pane': `${shown}px` } as CSSProperties;
  const box = (isSized: boolean) => cn('flex min-h-0 min-w-0 flex-col', isSized ? cn('shrink-0', axis === 'x' ? 'lg:w-(--pane) lg:max-w-[70%]' : 'lg:h-(--pane) lg:max-h-[75%]') : 'flex-1');
  return (
    <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col max-lg:gap-px max-lg:bg-line', axis === 'x' && 'lg:flex-row', className)} style={style}>
      <div className={box(sized === 'before')}>{before}</div>
      <ResizeHandle {...{ label, sized, axis, min, max, initial, onSize }} size={shown} />
      <div className={box(sized === 'after')}>{after}</div>
    </div>
  );
}
