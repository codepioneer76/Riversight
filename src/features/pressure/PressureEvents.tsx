import type { PressureEvent } from '@/lib/pressure/analysis';

export default function PressureEvents({ events }: { events: PressureEvent[] }) {
  if (events.length === 0) return <p className="type-body text-ink-2">No limit has been crossed yet.</p>;
  return (
    <ol tabIndex={0} aria-label="Events, newest first" className="max-h-[360px] space-y-2.5 overflow-y-auto pr-2">
      {[...events].reverse().map((e) => (
        <li key={`${e.step}-${e.text}`} className="type-td grid grid-cols-[4rem_1fr] gap-3">
          <span className="text-ink-muted">Step {e.step}</span>
          <span className={e.kind === 'peak' ? 'font-medium text-ink' : 'text-ink-2'}>{e.text}</span>
        </li>
      ))}
    </ol>
  );
}
