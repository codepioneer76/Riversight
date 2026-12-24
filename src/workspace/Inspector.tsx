'use client';
import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';
import { useWorkspace } from './workspaceStore';

export const InspectorSlot = createContext<HTMLElement | null>(null);

/** Shows details of the current selection in the pane at the side. Each workspace supplies its own. */
export function Inspector({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children: ReactNode }) {
  const slot = useContext(InspectorSlot);
  const { inspectorOpen } = useWorkspace();
  if (!slot) return null;
  return createPortal(
    <div className={cn(!inspectorOpen && 'lg:hidden')}>
      <div className="sticky top-0 z-10 border-b border-line bg-chrome px-4 py-3">
        <h2 className="type-panel text-ink">{title}</h2>
        {subtitle && <p className="type-caption text-ink-2">{subtitle}</p>}
      </div>
      <div className="divide-y divide-line">{children}</div>
    </div>,
    slot,
  );
}

export function InspectorSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="px-4 py-3.5">
      {title && <h3 className="type-th mb-2 text-ink-muted">{title}</h3>}
      {children}
    </section>
  );
}

export function PropertyList({ items }: { items: Array<[label: ReactNode, value: ReactNode, unit?: string]> }) {
  return (
    <dl className="space-y-1.5">
      {items.map(([label, value, unit], i) => (
        <div key={i} className="flex items-baseline justify-between gap-4">
          <dt className="type-metric text-ink-2">{label}</dt>
          <dd className="type-td text-right font-medium text-ink">{value}{unit && <span className="type-unit ml-1 font-normal text-ink-2">{unit}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
