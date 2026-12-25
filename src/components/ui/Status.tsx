import { Check, CircleSlash, Info, OctagonAlert, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { ThresholdState } from '@/lib/thresholds/evaluate';

export type Tone = 'ok' | 'warn' | 'crit' | 'info' | 'unavailable';

export const TONE_TEXT: Record<Tone, string> = { ok: 'text-ok', warn: 'text-warn', crit: 'text-crit', info: 'text-info', unavailable: 'text-unavailable' };
const ICONS: Record<Tone, React.ElementType> = { ok: Check, warn: TriangleAlert, crit: OctagonAlert, info: Info, unavailable: CircleSlash };

/** State is always shown by icon and words together, never by colour alone. */
export default function Status({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  const Icon = ICONS[tone];
  return (
    <span className={cn('type-meta inline-flex items-center gap-1.5 whitespace-nowrap font-medium', TONE_TEXT[tone], className)}>
      <Icon size={14} strokeWidth={2.25} aria-hidden className="shrink-0" />{children}
    </span>
  );
}

const THRESHOLD: Record<ThresholdState, [Tone, string]> = {
  normal: ['ok', 'Normal'], warning: ['warn', 'Warning'], critical: ['crit', 'Critical'], unknown: ['unavailable', 'No reading'], unset: ['info', 'No rule'],
};

export function ThresholdStatus({ state }: { state: ThresholdState }) {
  const [tone, label] = THRESHOLD[state];
  return <Status tone={tone}>{label}</Status>;
}
