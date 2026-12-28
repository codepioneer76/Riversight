'use client';
import { useState } from 'react';
import { ZoomOut } from 'lucide-react';
import Button from '@/components/ui/Button';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useTelemetryFrame } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { DAY } from '@/lib/simulation/record';

const INPUT = 'type-td h-8 rounded-control border border-line-strong bg-canvas px-2 text-ink aria-invalid:border-crit';
const local = (t: number) => { const d = new Date(t); return new Date(t - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };

/** Exact start and end of the shared range, for the record (days) or for imported data (dates). */
export default function RangeControls() {
  const { mode, from, to, archive } = useTelemetryFrame();
  if (mode === 'live') return null;
  const whole = from <= archive.start && to >= archive.end, wider = () => { const half = (to - from) / 2; telemetryStore.setRange(from - half, to + half); };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Edge key={`f${from}`} label="From" value={from} calendar={mode === 'data'} onSet={(t) => telemetryStore.setRange(Math.min(t, to - 60_000), to)} />
      <Edge key={`t${to}`} label="to" value={to} calendar={mode === 'data'} onSet={(t) => telemetryStore.setRange(from, Math.max(t, from + 60_000))} />
      <Button className="h-8 px-2.5" disabled={whole} onClick={wider}><ZoomOut size={14} aria-hidden />Wider</Button>
      <Button className="h-8 px-2.5" disabled={whole} onClick={() => telemetryStore.setRange(archive.start, archive.end)}>Whole series</Button>
    </div>
  );
}

/** Takes effect on Enter or when the field is left, so that half-typed dates do nothing. */
function Edge({ label, value, calendar, onSet }: { label: string; value: number; calendar: boolean; onSet: (t: number) => void }) {
  const shown = calendar ? local(value) : String(Number((value / DAY).toFixed(2)));
  const [text, setText] = useState(shown);
  const t = calendar ? new Date(text).getTime() : text.trim() === '' ? NaN : Number(text) * DAY;
  const apply = () => { if (text === shown) return; if (Number.isFinite(t)) onSet(t); else setText(shown); };
  return (
    <label className="type-metric flex items-center gap-1.5 text-ink-2">{label}{!calendar && ' day'}
      <input type={calendar ? 'datetime-local' : 'text'} inputMode={calendar ? undefined : 'decimal'} value={text} aria-invalid={Number.isFinite(t) ? undefined : true} onChange={(e) => setText(e.target.value)} onBlur={apply} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }} className={cn(INPUT, calendar ? 'w-[11.5rem]' : 'w-16')} />
    </label>
  );
}
