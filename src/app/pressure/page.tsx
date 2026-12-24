import DashboardShell from '@/components/layout/DashboardShell';
import PageHeader from '@/components/ui/PageHeader';
import PressureDashboard from '@/features/pressure/PressureDashboard';

export const metadata = { title: 'Pressure replay | RIVERSIGHT' };

export default function Page() {
  return (
    <DashboardShell>
      <div className="space-y-5">
        <PageHeader title="Pressure replay" description="Playback and threshold analysis of a fixed pipeline pressure series." />
        <PressureDashboard />
      </div>
    </DashboardShell>
  );
}
