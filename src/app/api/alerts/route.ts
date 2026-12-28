import { getSampleAlerts, summariseAlerts } from '@/data/mockAlerts';
import { ok } from '@/lib/api/http';
import { answer } from '@/server/route';

export function GET(request: Request) {
  return answer(request, () => {
    const data = getSampleAlerts(Date.now());
    return ok({ stats: summariseAlerts(data), data });
  });
}
