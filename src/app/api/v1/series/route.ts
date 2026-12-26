import { handle, okStored } from '@/lib/api/http';
import { storageFor } from '@/server/access';

export function GET(request: Request) { return handle(() => { const s = storageFor(request); return okStored({ series: s.series(), bytes: s.bytes() }); }); }
