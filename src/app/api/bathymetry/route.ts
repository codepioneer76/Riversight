import { mockBathymetryProfiles } from '@/data/mockBathymetry';
import { handle, ok } from '@/lib/api/http';
import { readStation } from '@/lib/api/params';

export function GET(request: Request) {
  return handle(() => {
    const station = readStation(new URL(request.url).searchParams);
    const data = mockBathymetryProfiles.filter((p) => !station || p.stationId === station.id);
    return ok({ count: data.length, data });
  });
}
