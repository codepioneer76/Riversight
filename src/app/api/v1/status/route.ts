import { okStored } from '@/lib/api/http';
import { isAllowed } from '@/server/access';
import { serverConfig } from '@/server/config';
import { answer } from '@/server/route';

export const dynamic = 'force-dynamic';
/** Whether storage is on, and whether this browser may use it. Says nothing else to a stranger. */
export function GET(request: Request) {
  return answer(request, () => { const c = serverConfig(); return okStored({ storage: c.state, allowed: c.state === 'ready' && isAllowed(request, c) }); });
}
