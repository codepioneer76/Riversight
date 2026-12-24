import { Suspense } from 'react';
import DashboardShell from '@/components/layout/DashboardShell';
import TelemetryView from '@/features/telemetry/TelemetryView';

export const metadata = { title: 'Telemetry | RIVERSIGHT' };

export default function TelemetryPage() {
  return (
    <DashboardShell>
      <Suspense>
        <TelemetryView />
      </Suspense>
    </DashboardShell>
  );
}
