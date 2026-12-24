'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { AlertTriangle, Anchor, Radio } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import GaugeChart from '@/components/charts/GaugeChart';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { getSampleAlerts, summariseAlerts } from '@/data/mockAlerts';
import { mockStations } from '@/data/mockStations';
import { calculateDemoRiverIndex } from '@/data/mockTelemetry';
import { cn } from '@/lib/cn';
import { evaluateMetric, type ThresholdState } from '@/lib/thresholds/evaluate';
import type { TelemetryReading } from '@/types/telemetry';

const LAD = DEMO_THRESHOLDS.lad;
const DEPTH: Record<ThresholdState, { label: string; detail: string; tone: string }> = {
  normal: { label: 'Normal', detail: `At or above ${LAD.warning} m`, tone: 'text-accent-emerald' },
  warning: { label: 'Warning', detail: `Below ${LAD.warning} m`, tone: 'text-accent-amber' },
  critical: { label: 'Critical', detail: `Below ${LAD.critical} m`, tone: 'text-accent-red' },
  unknown: { label: 'Loading', detail: 'Waiting for a reading', tone: 'text-text-secondary' },
};

export default function OverviewPanel({ current }: { current: TelemetryReading | null }) {
  const depth = DEPTH[current ? evaluateMetric('lad', current.lad) : 'unknown'];
  const active = mockStations.filter((s) => s.status === 'active').length;
  const alerts = summariseAlerts(getSampleAlerts(0).filter((a) => !a.resolved));

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <GlassCard hover={false} className="flex flex-col items-center">
        <h2 className="text-sm text-text-secondary mb-2 self-start">Demonstration river index</h2>
        <GaugeChart value={current ? calculateDemoRiverIndex(current) : 0} max={100} label="Not a recognised index" unit="/ 100" size={150} decimals={0} />
      </GlassCard>

      <Tile icon={<Radio size={18} className="text-accent-cyan" />} label="Stations simulated" value={`${active} of ${mockStations.length}`}>
        {mockStations.filter((s) => s.status !== 'active').map((s) => `${s.name} is shown as under ${s.status}.`).join(' ')}
      </Tile>

      <Tile icon={<AlertTriangle size={18} className="text-accent-amber" />} label="Open sample alerts" value={String(alerts.total)}>
        {alerts.critical} critical, {alerts.warning} warning. <Link href="/alerts" className="text-accent-cyan hover:underline">View alerts</Link>
      </Tile>

      <Tile icon={<Anchor size={18} className={depth.tone} />} label="Depth against demo limit" value={depth.label} valueClass={depth.tone}>
        {depth.detail}. Not a navigation clearance.
      </Tile>
    </div>
  );
}

function Tile({ icon, label, value, valueClass, children }: { icon: ReactNode; label: string; value: string; valueClass?: string; children: ReactNode }) {
  return (
    <GlassCard hover={false}>
      <div className="flex items-center gap-2 text-sm text-text-secondary">{icon}<h2>{label}</h2></div>
      <p className={cn('text-3xl font-semibold mt-4', valueClass ?? 'text-text-primary')}>{value}</p>
      <p className="text-sm text-text-secondary mt-3 leading-relaxed">{children}</p>
    </GlassCard>
  );
}
