'use client';
import Link from 'next/link';
import { ProvenanceTag } from '@/components/ui/Provenance';
import { Stat, StatStrip } from '@/components/ui/Stat';
import { ThresholdStatus } from '@/components/ui/Status';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { getSampleAlerts, summariseAlerts } from '@/data/mockAlerts';
import { mockStations } from '@/data/mockStations';
import { calculateDemoRiverIndex } from '@/data/mockTelemetry';
import { evaluateMetric } from '@/lib/thresholds/evaluate';
import type { TelemetryReading } from '@/types/telemetry';

const active = mockStations.filter((s) => s.status === 'active').length;
const open = summariseAlerts(getSampleAlerts(0).filter((a) => !a.resolved));

export default function OverviewStrip({ current }: { current: TelemetryReading | null }) {
  return (
    <StatStrip className="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label="Least Available Depth" value={current ? current.lad.toFixed(2) : '–'} unit="m">
        <span className="flex flex-wrap items-center gap-x-3">
          <ThresholdStatus state={current ? evaluateMetric('lad', current.lad) : 'unknown'} />
          Demo warning below {DEMO_THRESHOLDS.lad.warning} m
        </span>
      </Stat>
      <Stat label="Stations simulated" value={active} unit={`of ${mockStations.length}`}>
        {mockStations.filter((s) => s.status !== 'active').map((s) => `${s.name} is under ${s.status}`).join(', ')}
      </Stat>
      <Stat label="Open sample alerts" value={open.total}>
        {open.critical} critical, {open.warning} warning. <Link href="/alerts" className="text-accent underline underline-offset-2">View alerts</Link>
      </Stat>
      <Stat label="Demonstration river index" value={current ? calculateDemoRiverIndex(current) : '–'} unit="of 100">
        <ProvenanceTag kind="unverified">Unverified, not a recognised index</ProvenanceTag>
      </Stat>
    </StatStrip>
  );
}
