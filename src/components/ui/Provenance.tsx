import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ProvenanceKind = 'simulated' | 'unverified' | 'imported';

const KIND = {
  simulated: { label: 'Simulated', hatch: 'hatch-simulated', text: 'text-simulated', edge: 'border-simulated/40' },
  imported: { label: 'Your data', hatch: 'bg-info/70', text: 'text-info', edge: 'border-info/40' },
  unverified: { label: 'Unverified', hatch: 'hatch-unverified', text: 'text-unverified', edge: 'border-unverified/40' },
} as const;

/** Small label for one value, panel or page. */
export function ProvenanceTag({ kind, children, className }: { kind: ProvenanceKind; children?: ReactNode; className?: string }) {
  const k = KIND[kind];
  return (
    <span className={cn('type-meta inline-flex items-center gap-2 whitespace-nowrap', k.text, className)}>
      <span aria-hidden className={cn('h-3 w-3 border', k.hatch, k.edge)} />{children ?? k.label}
    </span>
  );
}

/** Statement at the top of a page or panel about what its data is, or is not. */
export function ProvenanceNote({ kind, children, className }: { kind: ProvenanceKind; children: ReactNode; className?: string }) {
  const k = KIND[kind];
  return (
    <div role="note" className={cn('flex overflow-hidden rounded-panel border bg-surface', k.edge, className)}>
      <span aria-hidden className={cn('w-2.5 shrink-0', k.hatch)} />
      <p className="type-body max-w-[100ch] px-4 py-2.5 text-pretty text-ink-2"><strong className={cn('mr-1.5 font-semibold', k.text)}>{k.label}.</strong>{children}</p>
    </div>
  );
}
