import { Suspense } from 'react';
import TelemetryExplorer from '@/features/telemetry/TelemetryExplorer';

export const metadata = { title: 'Telemetry explorer | RIVERSIGHT' };

// The query string is known only in the browser.
export default function Page() {
  return <Suspense><TelemetryExplorer /></Suspense>;
}
