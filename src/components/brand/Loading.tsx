import { cn } from '@/lib/cn';

/** Loading identity: water rising on the staff gauge. Still when reduced motion is requested. */
export default function Loading({ label = 'Loading', className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn('grid place-items-center gap-3 py-16 text-ink-2', className)}>
      <svg width="44" height="56" viewBox="0 0 44 56" fill="none" aria-hidden>
        <rect x="4" y="4" width="22" height="48" fill="var(--rs-accent)" opacity="0.85" className="animate-stage" />
        <path d="M32 3v50M32 4h8M32 16h5M32 28h8M32 40h5M32 52h8" stroke="currentColor" strokeWidth="2" />
      </svg>
      <span className="type-caption">{label}</span>
    </div>
  );
}
