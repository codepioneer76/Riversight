import { okStored } from '@/lib/api/http';
import { storageFor } from '@/server/access';
import { answer } from '@/server/route';

export function GET(request: Request) { return answer(request, () => { const s = storageFor(request); return okStored({ series: s.series(), bytes: s.bytes() }); }); }
