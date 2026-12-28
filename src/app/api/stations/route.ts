import { mockStations } from '@/data/mockStations';
import { ok } from '@/lib/api/http';
import { answer } from '@/server/route';

export function GET(request: Request) {
  return answer(request, () => ok({ count: mockStations.length, data: mockStations }));
}
