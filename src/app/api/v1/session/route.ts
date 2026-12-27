import { ApiError, okStored } from '@/lib/api/http';
import { COOKIE, COOKIE_DAYS, checkOrigin, checkToken, readJson, readyConfig, sessionValue } from '@/server/access';
import { answer } from '@/server/route';

/** Behind a proxy that ends HTTPS, the request itself arrives as HTTP. */
const secure = (r: Request) => new URL(r.url).protocol === 'https:' || r.headers.get('x-forwarded-proto')?.split(',')[0].trim() === 'https';
const cookie = (request: Request, value: string, days: number) => `${COOKIE}=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${days * 86_400}${secure(request) ? '; Secure' : ''}`;

/** Exchanges the token for a cookie that scripts on the page cannot read. */
export function POST(request: Request) {
  return answer(request, async () => {
    const c = readyConfig();
    checkOrigin(request);
    const body = (await readJson(request, 10_000)) as { token?: unknown } | null;
    if (typeof body?.token !== 'string') throw new ApiError(400, 'INVALID_BODY', 'Send the token.');
    checkToken(body.token.trim(), c, request);
    return okStored({ allowed: true }, { headers: { 'Set-Cookie': cookie(request, sessionValue(c.token), COOKIE_DAYS) } });
  });
}
export function DELETE(request: Request) {
  return answer(request, () => { checkOrigin(request); return okStored({ allowed: false }, { headers: { 'Set-Cookie': cookie(request, '', 0) } }); });
}
