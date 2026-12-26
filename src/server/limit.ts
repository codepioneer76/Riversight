import { ApiError } from '@/lib/api/http';

const WINDOW = 60_000;
/** Requests in one minute. A browser that follows live readings asks for about 6. */
export const RATE = { client: 300, everyone: 3000, clients: 5000 } as const;
/** RIVERSIGHT_RATE_LIMIT sets the number for one client. 0 switches the limit off. */
export function rateLimit(env: Record<string, string | undefined> = process.env): number {
  const v = env.RIVERSIGHT_RATE_LIMIT?.trim(), n = Number(v);
  return v && Number.isInteger(n) && n >= 0 ? n : RATE.client;
}

let start = 0, total = 0;
const seen = new Map<string, number>();
export const resetLimits = () => { start = 0; total = 0; seen.clear(); };

/**
 * Counts requests in the memory of this one process. The last address in the list is the one that the nearest proxy
 * wrote. A client without a proxy in front can invent an address, so there is also a limit for everyone together.
 */
export function countRequest(request: Request, now = Date.now(), limit = rateLimit()) {
  if (limit === 0) return;
  if (now - start >= WINDOW) { start = now; total = 0; seen.clear(); }
  const client = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim().slice(0, 60) || 'unknown', n = (seen.get(client) ?? 0) + 1;
  total++;
  if (seen.has(client) || seen.size < RATE.clients) seen.set(client, n);
  if (n > limit || total > Math.max(RATE.everyone, limit)) throw new ApiError(429, 'TOO_MANY_REQUESTS', `Too many requests. Try again in ${Math.ceil((start + WINDOW - now) / 1000)} seconds.`);
}
