'use client';
import { Check, CircleCheck } from 'lucide-react';
import { ThresholdStatus } from '@/components/ui/Status';
import { findStation } from '@/data/stationStore';
import { telemetryStore } from '@/hooks/telemetryStore';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS } from '@/lib/constants';
import type { LimitEvent } from '@/lib/events/detect';
import { formatTimestamp } from '@/lib/formatters';

export function describeEvent(e: LimitEvent): string {
  const m = SENSOR_METRICS.find((x) => x.key === e.metric)!;
  const what = e.state === 'normal' ? 'returned to normal' : e.previous === 'critical' ? 'eased to warning' : `reached ${e.state}`;
  return `${m.shortLabel} ${what}: ${e.value.toFixed(m.decimals)} ${m.unit}, limit ${e.limit}`;
}

export default function EventList({ events, onSelect, empty }: { events: LimitEvent[]; onSelect?: (e: LimitEvent) => void; empty: React.ReactNode }) {
  if (events.length === 0) return <div className="type-body p-4 text-ink-2">{empty}</div>;
  return (
    <ul className="divide-y divide-line">
      {events.map((e) => (
        <li key={e.id} className={cn('flex items-start gap-2 px-4 py-2', !e.acknowledged && 'bg-interactive/45')}>
          <button type="button" onClick={() => onSelect?.(e)} disabled={!onSelect} className="min-w-0 flex-1 text-left disabled:cursor-default">
            <span className="flex items-center justify-between gap-3"><ThresholdStatus state={e.state} /><span className="type-caption text-ink-muted">{formatTimestamp(e.timestamp)}</span></span>
            <span className="type-meta block text-ink">{describeEvent(e)}</span>
            <span className="type-caption block text-ink-2">{findStation(e.stationId)?.name}{e.repeats ? `. Again ${e.repeats} time${e.repeats === 1 ? '' : 's'} soon after` : ''}{e.resolved ? '. Resolved' : ''}</span>
          </button>
          {!e.acknowledged && <button type="button" title="Acknowledge" aria-label={`Acknowledge: ${describeEvent(e)}`} onClick={() => telemetryStore.acknowledge([e.id])} className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-control border border-line-strong/60 text-ink-2 hover:bg-interactive hover:text-ink"><Check size={15} /></button>}
          {e.acknowledged && !e.resolved && e.state !== 'normal' && <button type="button" title="Resolve" aria-label={`Resolve: ${describeEvent(e)}`} onClick={() => telemetryStore.resolve([e.id])} className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ok"><CircleCheck size={15} /></button>}
        </li>
      ))}
    </ul>
  );
}
