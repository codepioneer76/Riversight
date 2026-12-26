import { mockBathymetryProfiles } from '@/data/mockBathymetry';
import { ok } from '@/lib/api/http';
import { readStation } from '@/lib/api/params';
import { answer } from '@/server/route';

export function GET(request: Request) {
  return answer(request, () => {
    const station = readStation(new URL(request.url).searchParams);
    const data = mockBathymetryProfiles.filter((p) => !station || p.stationId === station.id);
    return ok({ count: data.length, data });
  });
}
