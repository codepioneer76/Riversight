import { mockStations } from '@/data/mockStations';
import { handle, ok } from '@/lib/api/http';

export function GET() {
  return handle(() => ok({ count: mockStations.length, data: mockStations }));
}
