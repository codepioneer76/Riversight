import DashboardShell from '@/components/layout/DashboardShell';
import PageHeader from '@/components/ui/PageHeader';
import AnalyticsDashboard from '@/features/analytics/AnalyticsDashboard';

export const metadata = { title: 'Analytics | RIVERSIGHT' };

export default function Page() {
  return (
    <DashboardShell>
      <div className="space-y-5">
        <PageHeader title="Analytics" description="Reproducible sample series for testing charts and comparisons." />
        <AnalyticsDashboard />
      </div>
    </DashboardShell>
  );
}
