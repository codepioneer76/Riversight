import { Suspense } from 'react';
import ScenarioViews from '@/features/scenarios/ScenarioViews';

export const metadata = { title: 'Scenarios | RIVERSIGHT' };

export default function Page() {
  return <Suspense><ScenarioViews /></Suspense>;
}
