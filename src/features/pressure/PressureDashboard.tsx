'use client';
import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import Button from '@/components/ui/Button';
import Panel from '@/components/ui/Panel';
import { ProvenanceNote } from '@/components/ui/Provenance';
import { Stat, StatStrip } from '@/components/ui/Stat';
import Status, { type Tone } from '@/components/ui/Status';
import { mockPressureData as series } from '@/data/mockPressure';
import { computeTrend } from '@/hooks/useTelemetry';
import { formatNumber } from '@/lib/formatters';
import { findEvents, findPulses, pressureBand, type PressureBand } from '@/lib/pressure/analysis';
import PressureChart from './PressureChart';
import PressureEvents from './PressureEvents';

const LAST = series.length - 1;
const STEP_MS = 900;
const events = findEvents(series);
const pulses = findPulses(series);

const BANDS: Record<PressureBand, [Tone, string]> = {
  normal: ['ok', 'Normal'], warning: ['warn', 'Warning'], high: ['warn', 'High'], alarm: ['crit', 'Alarm'],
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
  const [tone, band] = BANDS[pressureBand(head)];
  const pulse = pulses.find((p) => step > p.start && step < p.end);

  return (
    <div className="space-y-5">
      <ProvenanceNote kind="simulated">
        This page replays 101 stored values from a sketch of pressure in a closed <strong>pipeline</strong>. It is not river
        data, a hydraulic model or a live feed. The limits have no cited source.
      </ProvenanceNote>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex gap-2">
          <Button onClick={() => setPlaying(!playing)}>{playing ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}{playing ? 'Pause' : 'Play'}</Button>
          <Button onClick={() => setStep(0)}><RotateCcw size={14} aria-hidden />Restart</Button>
        </div>
        <label className="type-meta flex min-w-60 flex-1 items-center gap-3 text-ink-2">
          Step
          <input type="range" min={0} max={LAST} value={step} onChange={(e) => { setPlaying(false); setStep(Number(e.target.value)); }} className="flex-1" />
          <span className="w-20 whitespace-nowrap text-right text-ink">{step} of {LAST}</span>
        </label>
      </div>

      <StatStrip className="grid-cols-2 lg:grid-cols-5">
        <Stat label="Head" value={formatNumber(head, 1)} unit="m"><Status tone={tone}>{band}</Status></Stat>
        <Stat label="Highest so far" value={formatNumber(Math.max(...played), 1)} unit="m" />
        <Stat label="Mean so far" value={formatNumber(played.reduce((a, b) => a + b, 0) / played.length, 1)} unit="m" />
        <Stat label="Direction" value={{ rising: 'Rising', falling: 'Falling', stable: 'Steady' }[computeTrend(played)]}>Over five steps</Stat>
        <Stat label="Time in pulse" value={pulse ? step - pulse.start : 'None'} unit={pulse && 'steps'} />
      </StatStrip>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Panel title="Pressure head against step" className="xl:col-span-8"><PressureChart series={series} step={step} /></Panel>
        <Panel title="Events so far" className="xl:col-span-4"><PressureEvents events={events.filter((e) => e.step <= step)} /></Panel>
        <Panel title="Comparison of the two pulses" className="xl:col-span-12">
          <p className="type-body max-w-[80ch] text-ink-2">
            The peaks are {pulses.map((p) => `${p.peakHead.toFixed(1)} m at step ${p.peakStep}`).join(' and ')}. The second is{' '}
            {formatNumber(pulses[1].peakHead / pulses[0].peakHead, 2)} times the first. This is a peak ratio, not a damping
            ratio, and the series alone does not show what caused either pulse.
          </p>
        </Panel>
      </div>
    </div>
  );
}
