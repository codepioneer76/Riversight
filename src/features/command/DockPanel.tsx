'use client';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, GripVertical, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PANEL_WIDTHS } from '@/workspace/workspaceStore';

/** Written out so that Tailwind finds them. */
const SPAN: Record<number, string> = { 3: 'xl:col-span-3', 4: 'xl:col-span-4', 6: 'xl:col-span-6', 8: 'xl:col-span-8', 9: 'xl:col-span-9', 12: 'xl:col-span-12' };
const WIDTH_NAMES: Record<number, string> = { 3: 'Quarter', 4: 'Third', 6: 'Half', 8: 'Two thirds', 9: 'Three quarters', 12: 'Full width' };
export interface Dock { arranging: boolean; dragged: string | null; setDragged: (id: string | null) => void }

interface DockPanelProps {
  id: string; name: string; dock: Dock; first: boolean; last: boolean; width: number;
  title: ReactNode; note?: ReactNode; actions?: ReactNode; bodyClass?: string; children: ReactNode;
  /** A scrolling list takes the height of the pane beside it instead of setting it. */
  follows?: boolean;
  onDropBefore: (id: string) => void; onNudge: (by: -1 | 1) => void; onWidth: (w: number) => void; onRemove: () => void; removeWord?: string;
}
/** One movable panel of the command center or of a board. */
export default function DockPanel({ id, name, dock: { arranging, dragged, setDragged }, first, last, width, title, note, actions, bodyClass, children, follows, onDropBefore, onNudge, onWidth, onRemove, removeWord = 'Hide' }: DockPanelProps) {
  return (
    <section aria-label={name} draggable={arranging} onDragStart={(e) => { setDragged(id); e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => setDragged(null)} onDragOver={(e) => { if (dragged) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (dragged) onDropBefore(dragged); }}
      className={cn('flex min-w-0 flex-col bg-surface', SPAN[width], follows && 'max-h-[460px] xl:max-h-none xl:min-h-[240px] xl:[contain:size]', dragged === id && 'opacity-50', dragged && dragged !== id && 'outline-1 -outline-offset-1 outline-dashed outline-line-strong')}>
      <div className={cn('flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line px-4 py-1', arranging && 'cursor-grab bg-interactive/50')}>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">{arranging && <GripVertical size={14} aria-hidden className="self-center text-ink-2" />}<h2 className="type-panel text-ink">{title}</h2>{note && <p className="type-caption text-ink-2">{note}</p>}</div>
        {arranging ? (
          <div className="flex min-w-0 items-center">
            <IconButton label={`Move ${name} earlier`} disabled={first} onClick={() => onNudge(-1)}><ChevronLeft size={16} /></IconButton>
            <IconButton label={`Move ${name} later`} disabled={last} onClick={() => onNudge(1)}><ChevronRight size={16} /></IconButton>
            <select aria-label={`Width of ${name}`} value={width} onChange={(e) => onWidth(Number(e.target.value))} className="type-caption mx-1 h-8 w-28 min-w-0 shrink rounded-control border border-line-strong/60 bg-canvas px-1.5 text-ink">{PANEL_WIDTHS.map((w) => <option key={w} value={w}>{WIDTH_NAMES[w]}</option>)}</select>
            <IconButton label={`${removeWord} ${name}`} onClick={onRemove}><X size={16} /></IconButton>
          </div>
        ) : actions}
      </div>
      <div className={cn('min-h-0 min-w-0 flex-1', bodyClass)}>{children}</div>
    </section>
  );
}
const IconButton = ({ label, ...rest }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" aria-label={label} title={label} className="grid size-8 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink disabled:opacity-35" {...rest} />;
