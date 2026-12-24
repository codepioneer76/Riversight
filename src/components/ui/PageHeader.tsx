import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  description: string;
  icon?: ReactNode;
  actions?: ReactNode;
}

export default function PageHeader({ title, description, icon, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2.5">{icon}{title}</h1>
        <p className="text-sm text-text-secondary mt-1 max-w-3xl">{description}</p>
      </div>
      {actions}
    </div>
  );
}
