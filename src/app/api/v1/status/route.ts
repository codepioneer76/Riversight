import { handle, okStored } from '@/lib/api/http';
import { isAllowed } from '@/server/access';
import { serverConfig } from '@/server/config';

export const dynamic = 'force-dynamic';
/** Whether storage is on, and whether this browser may use it. Says nothing else to a stranger. */
export function GET(request: Request) {
  return handle(() => { const c = serverConfig(); return okStored({ storage: c.state, allowed: c.state === 'ready' && isAllowed(request, c) }); });
}
