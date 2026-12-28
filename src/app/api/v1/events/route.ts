import { okStored } from '@/lib/api/http';
import { readInteger } from '@/lib/api/params';
import { storageFor } from '@/server/access';
import { answer } from '@/server/route';
import { STORAGE_LIMITS } from '@/server/storage';

/** What the server noticed by itself, newest first, and which stations are silent now. */
export function GET(request: Request) {
  return answer(request, () => { const s = storageFor(request); return okStored({ events: s.events(readInteger(new URL(request.url).searchParams, 'limit', { default: 200, min: 1, max: STORAGE_LIMITS.events })), silent: [...s.silences()].map(([station, since]) => ({ station, since })) }); });
}
