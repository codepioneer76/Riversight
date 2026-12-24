import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface PaneProps { title: ReactNode; note?: ReactNode; actions?: ReactNode; pad?: boolean; className?: string; bodyClassName?: string; children: ReactNode }

/** A docked pane. Put panes in a PaneGrid: they share one-pixel rules, like the frames of a workstation, and have no gaps. */
export default function Pane({ title, note, actions, pad = true, className, bodyClassName, children }: PaneProps) {
  return (
    <section className={cn('flex min-w-0 flex-col bg-surface', className)}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-line px-4 py-1.5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h2 className="type-panel text-ink">{title}</h2>
          {note && <p className="type-caption text-ink-2">{note}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className={cn('min-w-0 flex-1', pad && 'p-4', bodyClassName)}>{children}</div>
    </section>
  );
}

export function PaneGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('grid grid-cols-1 gap-px bg-line', className)}>{children}</div>;
}
