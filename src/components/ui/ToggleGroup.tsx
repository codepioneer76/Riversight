import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface ToggleGroupProps<T extends string> {
  label: string;
  options: ReadonlyArray<{ value: T; label: ReactNode }>;
  /** One value for a single choice, or several for on/off toggles. */
  selected: readonly T[];
  onToggle: (value: T) => void;
}

export default function ToggleGroup<T extends string>({ label, options, selected, onToggle }: ToggleGroupProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = selected.includes(o.value);
        return (
          <button key={o.value} type="button" aria-pressed={on} onClick={() => onToggle(o.value)} className={cn(
            'type-meta h-9 rounded-control border px-3 transition-colors',
            on ? 'border-accent bg-accent/12 font-medium text-ink' : 'border-line text-ink-2 hover:bg-interactive hover:text-ink',
          )}>{o.label}</button>
        );
      })}
    </div>
  );
}
