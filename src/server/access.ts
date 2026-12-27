import { createHmac, timingSafeEqual } from 'node:crypto';
import { ApiError } from '@/lib/api/http';
import { serverConfig, type ServerConfig } from './config';
import { openStorage, type Storage } from './storage';

export const COOKIE = 'riversight_session', COOKIE_DAYS = 30;
/** What the browser keeps. It proves that the token was known, without holding it. */
export const sessionValue = (token: string) => createHmac('sha256', token).update('riversight-session-1').digest('hex');
const same = (a: string, b: string) => { const h = (s: string) => createHmac('sha256', 'compare').update(s).digest(); return timingSafeEqual(h(a), h(b)); };

const WINDOW = 60_000, TRIES = 10;
let failures: number[] = [];
/** Slows down guessing. A right token is never refused because of someone else's wrong ones. */
function refuse(request: Request, config: ServerConfig): never {
  const now = Date.now();
  failures = [...failures.filter((t) => now - t < WINDOW), now];
  // Written down, so that the owner can see that somebody tried. The guess itself is not kept, and a flood of guesses does not fill the log.
  if (failures.length <= TRIES && request.method !== 'GET') openStorage(config.folder).log({ at: now, action: 'Refused', station: '', sender: senderOf(request), result: 'No token, or a wrong one' });
  if (failures.length > TRIES) throw new ApiError(429, 'TOO_MANY_TRIES', 'Too many wrong tokens. Wait a minute.');
  throw new ApiError(401, 'NOT_ALLOWED', 'This needs the storage token of this server.');
}
export const resetTries = () => { failures = []; };

export function checkToken(given: string, config: ServerConfig, request: Request) { if (!same(given, config.token)) refuse(request, config); }

export function isAllowed(request: Request, config: ServerConfig): boolean {
  const bearer = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (bearer) return same(bearer, config.token);
  const cookie = request.headers.get('cookie')?.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  return cookie !== undefined && same(cookie, sessionValue(config.token));
}

/** A page on another site can make a browser send a request here. Such a request names its own origin, and is refused. */
export function checkOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (origin !== null && URL.parse(origin)?.host !== (request.headers.get('host') ?? new URL(request.url).host)) throw new ApiError(403, 'NOT_ALLOWED', 'Requests from another site are refused.');
}

const OFF: Record<string, string> = {
  off: 'Storage on this server is switched off. See docs/storage-and-api.md.',
  'no-token': 'Storage has no token, or one that is too short. See docs/storage-and-api.md.',
  'old-node': 'Storage needs Node.js 22.13 or later on this server.',
};
export function readyConfig(): ServerConfig {
  const c = serverConfig();
  if (c.state !== 'ready') throw new ApiError(503, 'STORAGE_OFF', OFF[c.state]);
  return c;
}
/** The storage, for a request that may use it. */
export function storageFor(request: Request): Storage {
  const c = readyConfig();
  if (request.method !== 'GET') checkOrigin(request);
  if (!isAllowed(request, c)) refuse(request, c);
  return openStorage(c.folder);
}
/** Who sent a request, as far as this can be known: one token serves everyone, so a name is only what the sender says. */
export function senderOf(request: Request): string {
  const name = (request.headers.get('x-riversight-sender') ?? '').replace(/[^\p{L}\p{N} ._:/@-]/gu, '').trim().slice(0, 60);
  return name || (request.headers.get('authorization') ? 'a script with the token' : 'a browser');
}

/** The body as JSON, within a size limit that is checked against what really arrived. */
export async function readJson(request: Request, max: number): Promise<unknown> {
  if (!/^application\/json\b/i.test(request.headers.get('content-type') ?? '')) throw new ApiError(415, 'INVALID_BODY', 'Send JSON, with the header Content-Type: application/json.');
  const tooLarge = new ApiError(413, 'INVALID_BODY', `The body is larger than ${Math.round(max / 1e6)} MB.`);
  if (Number(request.headers.get('content-length') ?? 0) > max) throw tooLarge;
  const parts: Uint8Array[] = [];
  let size = 0;
  if (request.body) for await (const p of request.body as unknown as AsyncIterable<Uint8Array>) { size += p.byteLength; if (size > max) throw tooLarge; parts.push(p); }
  try { return JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { throw new ApiError(400, 'INVALID_BODY', 'The body is not valid JSON.'); }
}
