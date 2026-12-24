import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Related figures in one ruled strip, instead of a row of separate cards. */
export function StatStrip({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn('grid gap-px overflow-hidden rounded-panel border border-line bg-line shadow-panel', className)}>{children}</dl>;
}

export function Stat({ label, value, unit, children }: { label: string; value: ReactNode; unit?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col bg-surface px-5 py-4">
      <dt className="type-metric text-ink-2">{label}</dt>
      <dd className="type-value mt-1 text-ink">{value}{unit && <span className="type-unit ml-1.5 text-ink-2">{unit}</span>}</dd>
      {children && <dd className="type-caption mt-1.5 text-ink-2">{children}</dd>}
    </div>
  );
}
