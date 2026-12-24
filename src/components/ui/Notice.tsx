import type { ReactNode } from 'react';
import { FlaskConical, Info } from 'lucide-react';
import { cn } from '@/lib/cn';

interface NoticeProps {
  children: ReactNode;
  tone?: 'simulated' | 'info';
  className?: string;
}

/** A visible statement about where data comes from or what a feature does not do. */
export default function Notice({ children, tone = 'simulated', className }: NoticeProps) {
  const Icon = tone === 'simulated' ? FlaskConical : Info;
  return (
    <div role="note" className={cn(
      'flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm leading-relaxed text-text-secondary',
      tone === 'simulated' ? 'border-amber-500/25 bg-amber-500/[0.07]' : 'border-border-glass bg-white/[0.03]',
      className,
    )}>
      <Icon size={16} aria-hidden className={cn('mt-0.5 shrink-0', tone === 'simulated' ? 'text-amber-400' : 'text-accent-cyan')} />
      <div>{children}</div>
    </div>
  );
}
