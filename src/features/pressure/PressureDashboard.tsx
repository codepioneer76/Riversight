'use client';
import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import Notice from '@/components/ui/Notice';
import { mockPressureData as series } from '@/data/mockPressure';
import { computeTrend } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/formatters';
import { findEvents, findPulses, pressureBand, type PressureBand } from '@/lib/pressure/analysis';
import PressureChart from './PressureChart';
import PressureEvents from './PressureEvents';

const LAST = series.length - 1;
const STEP_MS = 900;
const events = findEvents(series);
const pulses = findPulses(series);

const BANDS: Record<PressureBand, { label: string; tone: string }> = {
  normal: { label: 'Normal', tone: 'text-accent-emerald' },
  warning: { label: 'Warning', tone: 'text-accent-amber' },
  high: { label: 'High', tone: 'text-orange-400' },
  alarm: { label: 'Alarm', tone: 'text-accent-red' },
};

export default function PressureDashboard() {
  const [playing, setPlaying] = useState(true);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setStep((s) => (s >= LAST ? 0 : s + 1)), STEP_MS);
    return () => clearInterval(id);
  }, [playing]);

  const played = useMemo(() => series.slice(0, step + 1).map((p) => p.pressure), [step]);
  const head = played[played.length - 1];
  const band = BANDS[pressureBand(head)];
  const pulse = pulses.find((p) => step > p.start && step < p.end);

  return (
    <div className="space-y-6">
      <Notice>
        This page replays 101 stored values from a sketch of pressure in a closed <strong>pipeline</strong>. It is not river
        data, a hydraulic model or a live feed. The limits have no cited source.
      </Notice>

      <GlassCard hover={false} className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="flex gap-2">
          <Control onClick={() => setPlaying(!playing)}>{playing ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}{playing ? 'Pause' : 'Play'}</Control>
          <Control onClick={() => setStep(0)}><RotateCcw size={14} aria-hidden />Restart</Control>
        </div>
        <label className="flex flex-1 min-w-60 items-center gap-3 text-sm text-text-secondary">
          Step
          <input type="range" min={0} max={LAST} value={step} onChange={(e) => { setPlaying(false); setStep(Number(e.target.value)); }} className="flex-1 accent-cyan-500" />
          <span className="font-mono text-text-primary w-20 text-right whitespace-nowrap">{step} / {LAST}</span>
        </label>
      </GlassCard>

      <dl className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Stat label="Head" value={`${formatNumber(head, 1)} m`} note={band.label} tone={band.tone} />
        <Stat label="Highest so far" value={`${formatNumber(Math.max(...played), 1)} m`} />
        <Stat label="Mean so far" value={`${formatNumber(played.reduce((a, b) => a + b, 0) / played.length, 1)} m`} />
        <Stat label="Direction" value={{ rising: 'Rising', falling: 'Falling', stable: 'Steady' }[computeTrend(played)]} note="Over five steps" />
        <Stat label="Time in pulse" value={pulse ? `${step - pulse.start} steps` : 'None'} />
      </dl>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <GlassCard hover={false} className="xl:col-span-2">
          <h2 className="font-semibold text-text-primary mb-4">Pressure head against step</h2>
          <PressureChart series={series} step={step} />
        </GlassCard>
        <GlassCard hover={false}>
          <h2 className="font-semibold text-text-primary mb-4">Events so far</h2>
          <PressureEvents events={events.filter((e) => e.step <= step)} />
        </GlassCard>
      </div>

      <GlassCard hover={false}>
        <h2 className="font-semibold text-text-primary">Comparison of the two pulses</h2>
        <p className="text-sm text-text-secondary mt-2 max-w-3xl leading-relaxed">
          The peaks are {pulses.map((p) => `${p.peakHead.toFixed(1)} m at step ${p.peakStep}`).join(' and ')}. The second is{' '}
          {formatNumber(pulses[1].peakHead / pulses[0].peakHead, 2)} times the first. This is a peak ratio, not a damping
          ratio, and the series alone does not show what caused either pulse.
        </p>
      </GlassCard>
    </div>
  );
}

function Control({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className="h-10 flex items-center gap-2 px-4 rounded-lg border border-border-glass bg-white/[0.04] text-sm font-medium text-text-primary hover:bg-white/[0.08]">{children}</button>;
}

function Stat({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: string }) {
  return (
    <GlassCard hover={false} padding="sm">
      <dt className="text-sm text-text-secondary">{label}</dt>
      <dd className="mt-2 text-2xl font-semibold text-text-primary">{value}</dd>
      {note && <dd className={cn('mt-1 text-xs', tone ?? 'text-text-tertiary')}>{note}</dd>}
    </GlassCard>
  );
}
