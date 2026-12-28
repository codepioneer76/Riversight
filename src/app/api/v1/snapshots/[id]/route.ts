import { ApiError, okStored } from '@/lib/api/http';
import { senderOf, storageFor } from '@/server/access';
import { answer } from '@/server/route';

type Context = { params: Promise<{ id: string }> };
const missing = () => new ApiError(404, 'NOT_FOUND', 'There is no such copy.');
export function GET(request: Request, { params }: Context) { return answer(request, async () => { const body = storageFor(request).snapshot((await params).id); if (body === null) throw missing(); return okStored({ body }); }); }
export function DELETE(request: Request, { params }: Context) { return answer(request, async () => { const s = storageFor(request), { id } = await params; if (!s.removeSnapshot(id)) throw missing(); s.log({ at: Date.now(), action: 'Copy of a browser deleted', station: '', sender: senderOf(request), result: id }); return okStored({ removed: true }); }); }
