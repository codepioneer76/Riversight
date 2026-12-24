import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface PanelProps {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Removes inner padding, for tables, maps and strips that run to the edge. */
  flush?: boolean;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

export default function Panel({ title, description, actions, flush, className, bodyClassName, children }: PanelProps) {
  return (
    <section className={cn('flex min-w-0 flex-col rounded-panel border border-line bg-surface shadow-panel', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line px-5 py-3">
          <div className="min-w-0">
            {title && <h2 className="type-panel text-ink">{title}</h2>}
            {description && <p className="type-caption text-ink-2">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={cn('min-w-0 flex-1', !flush && 'p-5', bodyClassName)}>{children}</div>
    </section>
  );
}
