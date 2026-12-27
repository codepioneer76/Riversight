import { SUBMISSION_LIMITS, readSubmission, readTime } from '@/lib/api/observations';
import { ApiError, okStored } from '@/lib/api/http';
import { readInteger } from '@/lib/api/params';
import { toCsv } from '@/lib/datasets/csv';
import { readJson, storageFor, storageForReadings } from '@/server/access';
import { STORAGE_LIMITS, StorageConflict, type AddResult } from '@/server/storage';
import { deliver, judgeStation } from '@/server/watch';
import { answer } from '@/server/route';

/** Takes readings from a logger, a gateway or a script. */
export function POST(request: Request) {
  return answer(request, async () => {
    const { storage, caller } = storageForReadings(request), now = Date.now(), r = readSubmission(await readJson(request, 2_000_000), now);
    const note = (station: string, result: string) => storage.log({ at: now, action: 'Readings sent', station, sender: caller.name, proven: caller.proven, result });
    if (!r.ok) note('', `Refused: ${r.problems.length} faults, the first ${r.problems[0].at}`);
    if (!r.ok) throw new ApiError(400, 'INVALID_BODY', `Nothing was stored. ${r.problems.length} ${r.problems.length === 1 ? 'fault' : 'faults'} found${r.problems.length === SUBMISSION_LIMITS.problems ? ', and maybe more' : ''}.`, undefined, r.problems);
    const { station, units } = r.submission;
    const only = caller.sender?.station;
    if (only && only !== station) { note(station, `Refused: this key is for ${only}`); throw new ApiError(403, 'NOT_ALLOWED', `This key may send readings of ${only} only.`, 'station'); }
    let done: AddResult;
    try { done = storage.add(r.submission, now); } catch (e) { if (e instanceof StorageConflict) { note(station, `Refused: ${e.message}`); throw new ApiError(409, 'CONFLICT', e.message); } throw e; }
    if (r.submission.health) storage.addHealth({ ...r.submission.health, station, received: now, sender: caller.name });
    note(station, `${done.added} stored, ${done.repeated} already there, ${done.conflicts.length} in conflict${r.submission.health ? ', with a report of the device' : ''}`);
    // The readings are safe by now. A fault in judging them must not make the sender believe otherwise.
    if (done.added) try { judgeStation(storage, station, units.keys(), now); void deliver(storage, now); } catch (e) { console.error('Readings were stored but could not be judged', e); }
    return okStored({ ...done }, { status: 201 });
  });
}

const moment = (p: URLSearchParams, name: string, fallback: number) => {
  const raw = p.get(name);
  if (raw === null) return fallback;
  const t = readTime(/^\d+$/.test(raw) ? Number(raw) : raw);
  if (t === null) throw new ApiError(400, 'INVALID_PARAMETER', `${name} must be a time with its time zone, or milliseconds since 1970.`, name);
  return t;
};
/** The newest readings of one series in a period, oldest first, as JSON or CSV. */
export function GET(request: Request) {
  return answer(request, () => {
    const storage = storageFor(request), p = new URL(request.url).searchParams, id = readInteger(p, 'series', { default: 0, min: 1, max: 999_999_999 });
    const series = storage.series().find((s) => s.id === id);
    if (!series) throw new ApiError(404, 'NOT_FOUND', 'There is no such series. List them with /api/v1/series.', 'series');
    // The mark is taken first: a reading that arrives in between is then sent twice rather than missed.
    const seq = storage.newestSeq(), rows = storage.readings(id, { from: moment(p, 'from', -8.64e15), to: moment(p, 'to', 8.64e15), limit: readInteger(p, 'limit', { default: STORAGE_LIMITS.readings, min: 1, max: STORAGE_LIMITS.readings }) });
    if (p.get('format') === 'csv') return new Response(toCsv(['time', `${series.metric} (${series.unit})`], rows.map(([t, v]) => [new Date(t).toISOString(), v])), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename="${series.station}-${series.metric}.csv"` } });
    return okStored({ series, seq, readings: rows });
  });
}
