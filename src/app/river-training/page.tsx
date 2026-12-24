import DashboardShell from '@/components/layout/DashboardShell';
import PageHeader from '@/components/ui/PageHeader';
import RiverTrainingWorkspace from '@/features/river-training/RiverTrainingWorkspace';

export const metadata = { title: 'River Training Works | RIVERSIGHT' };

export default function Page() {
  return (
    <DashboardShell>
      <div className="space-y-5">
        <PageHeader title="River Training Works" description="Workspace for the design methodology. The methodology itself has not been supplied yet." />
        <RiverTrainingWorkspace />
      </div>
    </DashboardShell>
  );
}
