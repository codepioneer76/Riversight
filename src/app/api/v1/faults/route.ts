import { ApiError, okStored } from '@/lib/api/http';
import { readJson, senderOf, storageFor } from '@/server/access';
import { answer } from '@/server/route';

const MOST = 50, text = (v: unknown, most: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= most;

/** Faults of the program that browsers sent here because their users switched it on, newest first. */
export function GET(request: Request) { return answer(request, () => okStored({ faults: storageFor(request).faults() })); }

/** Takes faults: a message, the path of the page and the version. Nothing that was typed or measured belongs in them. */
export function POST(request: Request) {
  return answer(request, async () => {
    const s = storageFor(request), b = (await readJson(request, 100_000)) as { browser?: unknown; faults?: unknown } | null, now = Date.now();
    const list = Array.isArray(b?.faults) ? (b.faults as Array<Record<string, unknown> | null>) : [];
    if (!text(b?.browser, 60) || !list.length || list.length > MOST || !list.every((f) => text(f?.message, 400) && text(f?.page, 200) && !/[?#]/.test(f!.page as string) && text(f?.version, 40) && Number.isInteger(f?.times) && Number(f!.times) > 0 && Number(f!.times) < 1e6)) throw new ApiError(400, 'INVALID_BODY', `Send "browser" and "faults", up to ${MOST}, each with message, page (a path only), version and times.`);
    for (const f of list) s.addFault({ message: f!.message as string, page: f!.page as string, version: f!.version as string, browser: b!.browser as string, times: Number(f!.times) }, now);
    return okStored({ kept: list.length }, { status: 201 });
  });
}
export function DELETE(request: Request) { return answer(request, () => { const s = storageFor(request), n = s.clearFaults(); s.log({ at: Date.now(), action: 'List of faults cleared', station: '', sender: senderOf(request), result: `${n} removed` }); return okStored({ removed: n }); }); }
