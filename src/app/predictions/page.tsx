import DashboardShell from '@/components/layout/DashboardShell';
import PageHeader from '@/components/ui/PageHeader';
import PredictionTable from '@/features/predictions/PredictionTable';

export const metadata = { title: 'Sample predictions | RIVERSIGHT' };

export default function Page() {
  return (
    <DashboardShell>
      <div className="space-y-5">
        <PageHeader title="Sample predictions" description="Layouts for future model output. No model is connected." />
        <PredictionTable />
      </div>
    </DashboardShell>
  );
}
