'use client';
import DashboardShell from '@/components/layout/DashboardShell';
import Notice from '@/components/ui/Notice';
import PageHeader from '@/components/ui/PageHeader';
import OverviewPanel from '@/features/dashboard/OverviewPanel';
import QuickStats from '@/features/dashboard/QuickStats';
import RiverMap from '@/features/gis/RiverMap';
import LADMonitor from '@/features/lad/LADMonitor';
import HotspotPanel from '@/features/sediment/HotspotPanel';
import { useTelemetry } from '@/hooks/useTelemetry';

const STATION_ID = 'STN-001';

export default function DashboardPage() {
  const { current, history } = useTelemetry(STATION_ID);

  return (
    <DashboardShell>
      <div className="space-y-8">
        <PageHeader title="Dashboard" description="Overview of the demonstration network, with readings for Varanasi Ghats Station." />
        <Notice>
          Every reading, station attribute, alert and sediment zone on this page is simulated. Status colours use
          demonstration limits with no authoritative source. Do not use them for navigation or engineering decisions.
        </Notice>
        <OverviewPanel current={current} />
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-text-primary">Simulated readings</h2>
          <QuickStats history={history} />
        </section>
        <RiverMap height="380px" />
        <LADMonitor history={history} />
        <HotspotPanel />
      </div>
    </DashboardShell>
  );
}
