import { STATION_CODE } from '@/lib/api/observations';
import { ApiError, okStored } from '@/lib/api/http';
import { readInteger } from '@/lib/api/params';
import { storageFor } from '@/server/access';
import { answer } from '@/server/route';

/** What devices last said about themselves, or with `station` the reports of one of them, newest first. */
export function GET(request: Request) {
  return answer(request, () => {
    const s = storageFor(request), p = new URL(request.url).searchParams, station = p.get('station');
    if (station !== null && !STATION_CODE.test(station)) throw new ApiError(400, 'INVALID_PARAMETER', 'station must be a station code.', 'station');
    return okStored({ reports: station === null ? s.health() : s.health(station, readInteger(p, 'limit', { default: 200, min: 1, max: 5000 })) });
  });
}
