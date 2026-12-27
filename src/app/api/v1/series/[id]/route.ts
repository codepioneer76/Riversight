import { ApiError, okStored } from '@/lib/api/http';
import { senderOf, storageFor } from '@/server/access';
import { answer } from '@/server/route';

/** Deletes a series with all its readings. */
export function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return answer(request, async () => {
    const storage = storageFor(request), { id } = await params;
    const s = /^\d{1,9}$/.test(id) ? storage.series().find((x) => x.id === Number(id)) : undefined;
    if (!s || !storage.removeSeries(s.id)) throw new ApiError(404, 'NOT_FOUND', 'There is no such series.');
    storage.log({ at: Date.now(), action: 'Series deleted', station: s.station, sender: senderOf(request), result: `${s.metric}, ${s.count} readings` });
    return okStored({ removed: true });
  });
}
