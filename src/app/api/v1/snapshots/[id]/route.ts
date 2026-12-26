import { ApiError, handle, okStored } from '@/lib/api/http';
import { storageFor } from '@/server/access';

type Context = { params: Promise<{ id: string }> };
const missing = () => new ApiError(404, 'NOT_FOUND', 'There is no such copy.');
export function GET(request: Request, { params }: Context) { return handle(async () => { const body = storageFor(request).snapshot((await params).id); if (body === null) throw missing(); return okStored({ body }); }); }
export function DELETE(request: Request, { params }: Context) { return handle(async () => { if (!storageFor(request).removeSnapshot((await params).id)) throw missing(); return okStored({ removed: true }); }); }
