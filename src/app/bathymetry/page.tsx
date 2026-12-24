import DashboardShell from '@/components/layout/DashboardShell';
import PageHeader from '@/components/ui/PageHeader';
import DepthProfile from '@/features/bathymetry/DepthProfile';

export const metadata = { title: 'Bathymetry | RIVERSIGHT' };

export default function Page() {
  return (
    <DashboardShell>
      <div className="space-y-5">
        <PageHeader title="Bathymetry" description="Sample cross-sections, with geometry calculated from the plotted points." />
        <DepthProfile />
      </div>
    </DashboardShell>
  );
}
