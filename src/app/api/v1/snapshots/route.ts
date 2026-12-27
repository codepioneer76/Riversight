import { readBackup } from '@/lib/backup';
import { ApiError, okStored } from '@/lib/api/http';
import { readJson, senderOf, storageFor } from '@/server/access';
import { StorageConflict } from '@/server/storage';
import { answer } from '@/server/route';

const MAX = 80_000_000;
export function GET(request: Request) { return answer(request, () => okStored({ snapshots: storageFor(request).snapshots() })); }

/** Keeps a copy of everything in one browser, in the same form as a backup file. */
export function POST(request: Request) {
  return answer(request, async () => {
    const storage = storageFor(request), b = (await readJson(request, MAX)) as { name?: unknown; version?: unknown; body?: unknown } | null;
    if (typeof b?.name !== 'string' || !b.name.trim() || b.name.length > 120) throw new ApiError(400, 'INVALID_BODY', 'Give the copy a name of up to 120 characters.');
    if (typeof b.body !== 'string' || !readBackup(b.body).ok) throw new ApiError(400, 'INVALID_BODY', 'The copy is not a RIVERSIGHT backup.');
    const id = crypto.randomUUID();
    try { storage.addSnapshot({ id, name: b.name.trim(), version: typeof b.version === 'string' ? b.version.slice(0, 40) : '', body: b.body }, Date.now()); } catch (e) { if (e instanceof StorageConflict) throw new ApiError(409, 'CONFLICT', e.message); throw e; }
    storage.log({ at: Date.now(), action: 'Copy of a browser kept', station: '', sender: senderOf(request), result: b.name.trim() });
    return okStored({ id }, { status: 201 });
  });
}
