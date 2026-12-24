import { Brain } from 'lucide-react';
import DashboardShell from '@/components/layout/DashboardShell';
import PageHeader from '@/components/ui/PageHeader';
import PredictionCards from '@/features/predictions/PredictionCards';

export const metadata = { title: 'Sample predictions | RIVERSIGHT' };

export default function Page() {
  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader icon={<Brain size={22} className="text-accent-cyan" aria-hidden />} title="Sample predictions" description="Layouts for future model output. No model is connected." />
        <PredictionCards />
      </div>
    </DashboardShell>
  );
}
