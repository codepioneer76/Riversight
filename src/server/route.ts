import { handle } from '@/lib/api/http';
import { countRequest } from './limit';

/** How every route answers: requests are counted first, and every failure gets the same shape. */
export const answer = (request: Request, fn: () => Response | Promise<Response>) => handle(() => { countRequest(request); return fn(); });
