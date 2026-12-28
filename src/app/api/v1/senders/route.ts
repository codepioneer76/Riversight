import { STATION_CODE } from '@/lib/api/observations';
import { ApiError, okStored } from '@/lib/api/http';
import { markOfKey, newKey, readJson, senderOf, storageFor } from '@/server/access';
import { answer } from '@/server/route';
import { StorageConflict } from '@/server/storage';

/** Everyone who has, or had, a key of their own. The keys themselves are not stored. */
export function GET(request: Request) { return answer(request, () => okStored({ senders: storageFor(request).senders() })); }

/** Makes a key for one sender. The answer is the only place where it ever appears. */
export function POST(request: Request) {
  return answer(request, async () => {
    const s = storageFor(request), b = (await readJson(request, 10_000)) as { name?: unknown; station?: unknown } | null, now = Date.now();
    const name = typeof b?.name === 'string' ? b.name.replace(/[^\p{L}\p{N} ._:/@-]/gu, '').trim() : '', station = b?.station ?? null;
    if (!name || name.length > 60) throw new ApiError(400, 'INVALID_BODY', 'Give the sender a name of up to 60 letters, digits and simple signs.', 'name');
    if (station !== null && !(typeof station === 'string' && STATION_CODE.test(station))) throw new ApiError(400, 'INVALID_BODY', 'station must be a station code, or null for any station.', 'station');
    const key = newKey();
    let id: number;
    try { id = s.addSender({ name, mark: markOfKey(key), station }, now); } catch (e) { if (e instanceof StorageConflict) throw new ApiError(409, 'CONFLICT', e.message); throw e; }
    s.log({ at: now, action: 'Key made for a sender', station: station ?? '', sender: senderOf(request), result: name });
    return okStored({ id, name, station, key }, { status: 201 });
  });
}
