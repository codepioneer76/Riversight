import { okStored } from '@/lib/api/http';
import { readInteger } from '@/lib/api/params';
import { storageFor } from '@/server/access';
import { answer } from '@/server/route';
import { STORAGE_LIMITS } from '@/server/storage';

/** Every write and every refused write, newest first. */
export function GET(request: Request) { return answer(request, () => okStored({ writes: storageFor(request).writes(readInteger(new URL(request.url).searchParams, 'limit', { default: 200, min: 1, max: STORAGE_LIMITS.log })) })); }
