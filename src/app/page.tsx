'use client';
import DashboardShell from '@/components/layout/DashboardShell';
import PageHeader from '@/components/ui/PageHeader';
import { ProvenanceNote } from '@/components/ui/Provenance';
import OverviewStrip from '@/features/dashboard/OverviewStrip';
import ReadingsTable from '@/features/dashboard/ReadingsTable';
import RiverMap from '@/features/gis/RiverMap';
import LADMonitor from '@/features/lad/LADMonitor';
import HotspotPanel from '@/features/sediment/HotspotPanel';
import { useTelemetry } from '@/hooks/useTelemetry';

const STATION_ID = 'STN-001';

export default function DashboardPage() {
  const { current, history } = useTelemetry(STATION_ID);

  return (
    <DashboardShell>
      <div className="space-y-5">
        <PageHeader title="Dashboard" description="The demonstration network, with readings for Varanasi Ghats Station." />
        <ProvenanceNote kind="simulated">
          Every reading, station, alert and sediment zone here is a demonstration. Status limits have no authoritative
          source, so do not use them for navigation or engineering decisions.
        </ProvenanceNote>
        <OverviewStrip current={current} />
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <RiverMap className="xl:col-span-7" height="420px" />
          <div className="xl:col-span-5"><ReadingsTable history={history} /></div>
          <div className="xl:col-span-7"><LADMonitor history={history} /></div>
          <div className="xl:col-span-5"><HotspotPanel /></div>
        </div>
      </div>
    </DashboardShell>
  );
}
