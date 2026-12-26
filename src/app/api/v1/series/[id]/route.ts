import { ApiError, okStored } from '@/lib/api/http';
import { storageFor } from '@/server/access';
import { answer } from '@/server/route';

/** Deletes a series with all its readings. */
export function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return answer(request, async () => {
    const storage = storageFor(request), { id } = await params;
    if (!/^\d{1,9}$/.test(id) || !storage.removeSeries(Number(id))) throw new ApiError(404, 'NOT_FOUND', 'There is no such series.');
    return okStored({ removed: true });
  });
}
