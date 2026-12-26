import { okStored } from '@/lib/api/http';
import { readInteger } from '@/lib/api/params';
import { storageFor } from '@/server/access';
import { answer } from '@/server/route';

const LIMIT = 20_000;
/** What arrived since the caller last asked. */
export function GET(request: Request) {
  return answer(request, () => {
    const storage = storageFor(request), after = readInteger(new URL(request.url).searchParams, 'after', { default: 0, min: 0, max: 999_999_999 }), rows = storage.after(after, LIMIT);
    return okStored({ readings: rows.map((r) => [r.series, r.time, r.value]), seq: rows.at(-1)?.seq ?? after, more: rows.length === LIMIT });
  });
}
