import { cn } from '@/lib/cn';

/**
 * RIVERSIGHT symbol: a river meander read against a staff gauge, the graduated
 * board used to measure water level. Drawn on a 32-unit grid.
 * public copies: src/app/icon.svg, favicon.ico, apple-icon.png.
 */
export const RIVER_PATH = 'M4.5 30C4.5 23 17 25.5 17 19.5S5 14.5 5 9 11 4.5 18 2.5';
export const STAFF_PATH = 'M27 3v26M27 5h-5M27 11h-3M27 17h-5M27 23h-3M27 28h-5';

// Not called Symbol: that would hide the built-in Symbol from compiled code in this file.
export default function BrandSymbol({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden className={cn('shrink-0', className)}>
      <path d={RIVER_PATH} stroke="var(--rs-accent)" strokeWidth="5" />
      <path d={STAFF_PATH} stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
