import { ApiError, okStored } from '@/lib/api/http';
import { senderOf, storageFor } from '@/server/access';
import { answer } from '@/server/route';

/** Ends a key. It stops working at once, and the sender stays in the list and in the log. */
export function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return answer(request, async () => {
    const s = storageFor(request), raw = (await params).id, id = /^\d{1,9}$/.test(raw) ? Number(raw) : 0, sender = s.senders().find((x) => x.id === id), now = Date.now();
    if (!sender || !s.endSender(id, now)) throw new ApiError(404, 'NOT_FOUND', 'There is no such sender, or its key has ended already.');
    s.log({ at: now, action: 'Key of a sender ended', station: sender.station ?? '', sender: senderOf(request), result: sender.name });
    return okStored({ ended: true });
  });
}
