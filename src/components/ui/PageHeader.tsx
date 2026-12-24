import type { ReactNode } from 'react';

export default function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="min-w-0">
        <h1 className="type-workspace text-ink">{title}</h1>
        <p className="type-body mt-1 max-w-[75ch] text-ink-2">{description}</p>
      </div>
      {actions}
    </div>
  );
}
