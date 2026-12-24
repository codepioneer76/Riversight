import { getSampleAlerts, summariseAlerts } from '@/data/mockAlerts';
import { handle, ok } from '@/lib/api/http';

export function GET() {
  return handle(() => {
    const data = getSampleAlerts(Date.now());
    return ok({ stats: summariseAlerts(data), data });
  });
}
