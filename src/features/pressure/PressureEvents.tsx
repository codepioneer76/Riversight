import { cn } from '@/lib/cn';
import type { PressureBand, PressureEvent } from '@/lib/pressure/analysis';

const DOT: Record<PressureBand, string> = { normal: 'bg-emerald-400', warning: 'bg-amber-400', high: 'bg-orange-400', alarm: 'bg-red-400' };

export default function PressureEvents({ events }: { events: PressureEvent[] }) {
  if (events.length === 0) return <p className="text-sm text-text-secondary">No limit has been crossed yet.</p>;
  return (
    <ol tabIndex={0} aria-label="Events, newest first" className="max-h-[340px] overflow-y-auto space-y-3 pr-2">
      {[...events].reverse().map((e) => (
        <li key={`${e.step}-${e.text}`} className="flex items-baseline gap-3 text-sm">
          <span aria-hidden className={cn('w-2 h-2 rounded-full shrink-0', DOT[e.band])} />
          <span className="flex-1 text-text-primary">{e.text}</span>
          <span className="font-mono text-text-tertiary">{e.step}</span>
        </li>
      ))}
    </ol>
  );
}
