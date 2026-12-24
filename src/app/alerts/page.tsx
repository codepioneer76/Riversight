import { Bell } from 'lucide-react';
import DashboardShell from '@/components/layout/DashboardShell';
import PageHeader from '@/components/ui/PageHeader';
import AlertCenter from '@/features/alerts/AlertCenter';

export const metadata = { title: 'Alerts | RIVERSIGHT' };

export default function Page() {
  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader icon={<Bell size={22} className="text-accent-cyan" aria-hidden />} title="Alerts" description="Filter and acknowledge sample alerts." />
        <AlertCenter />
      </div>
    </DashboardShell>
  );
}
