import AnalyticsDashboard from '@/features/analytics/AnalyticsDashboard';
import Workspace from '@/workspace/Workspace';

export const metadata = { title: 'Seasonal patterns | RIVERSIGHT' };

export default function Page() {
  return <Workspace title="Seasonal patterns" data={{ kind: 'simulated', text: 'Sample values that describe no real season, station or year.' }}><AnalyticsDashboard /></Workspace>;
}
