import { BarChart3 } from 'lucide-react';
import DashboardShell from '@/components/layout/DashboardShell';
import PageHeader from '@/components/ui/PageHeader';
import AnalyticsDashboard from '@/features/analytics/AnalyticsDashboard';

export const metadata = { title: 'Analytics | RIVERSIGHT' };

export default function Page() {
  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader icon={<BarChart3 size={22} className="text-accent-cyan" aria-hidden />} title="Analytics" description="Reproducible sample series for testing charts and comparisons." />
        <AnalyticsDashboard />
      </div>
    </DashboardShell>
  );
}
