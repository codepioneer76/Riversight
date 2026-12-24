import { Map } from 'lucide-react';
import DashboardShell from '@/components/layout/DashboardShell';
import PageHeader from '@/components/ui/PageHeader';
import RiverMap from '@/features/gis/RiverMap';

export const metadata = { title: 'GIS map | RIVERSIGHT' };

export default function Page() {
  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader icon={<Map size={22} className="text-accent-cyan" aria-hidden />} title="GIS map" description="Demonstration stations, an illustrative river line and sample sediment zones." />
        <RiverMap height="calc(100vh - 260px)" />
      </div>
    </DashboardShell>
  );
}
