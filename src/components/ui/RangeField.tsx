'use client';
import { useId, useState } from 'react';
import { cn } from '@/lib/cn';

interface RangeFieldProps { label: string; unit: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; className?: string }

/** A slider with an exact number box. Text that is not a number in range is marked and not applied. */
export default function RangeField({ label, unit, min, max, step, value, onChange, className }: RangeFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const decimals = (String(step).split('.')[1] ?? '').length;
  const parsed = draft === null || draft.trim() === '' ? NaN : Number(draft);
  const bad = draft !== null && !(parsed >= min && parsed <= max);
  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="type-metric min-w-0 text-ink-2">{label}</label>
        <span className="flex shrink-0 items-center gap-1.5">
          <input aria-label={`${label}, exact value`} inputMode="decimal" value={draft ?? value.toFixed(decimals)} aria-invalid={bad || undefined}
            onChange={(e) => { setDraft(e.target.value); const v = Number(e.target.value); if (e.target.value.trim() !== '' && v >= min && v <= max) onChange(v); }} onBlur={() => setDraft(null)}
            className={cn('type-td h-7 w-[4.5rem] rounded-control border bg-canvas px-2 text-right text-ink', bad ? 'border-crit' : 'border-line-strong/60')} />
          {unit && <span className="type-unit min-w-6 text-ink-2">{unit}</span>}
        </span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 block h-5 w-full" />
      {bad && <p role="alert" className="type-caption text-crit">Use a number from {min} to {max}.</p>}
    </div>
  );
}
