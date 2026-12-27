import { findStation } from '@/data/stationStore';
import type { ReachView } from '@/data/reachStore';
import { SENSOR_METRICS } from '@/lib/constants';
import { TAKES, type Found, type Lookup } from '@/lib/decisions';
import type { Nature } from '@/lib/datasets/dataset';
import { formatMoment } from '@/lib/timeAxis';
import { analyseNavigation } from '@/lib/reach/navigation';
import type { Reach } from '@/lib/reach/reach';
import { isPublished, type SavedRun } from '@/lib/river-training';
import { latestOf, pointsOf, type Archive } from '@/lib/series/archive';
import { summarise } from '@/lib/stats';
import type { TelemetryReading } from '@/types/telemetry';

interface Now { readings: Record<string, TelemetryReading[]>; archive: Archive; mode: 'live' | 'record' | 'data'; runs: readonly SavedRun[]; reach: Pick<ReachView, 'stage' | 'fall' | 'channelWidth'> & { reach: Reach } }

/** Finds the value of each subject in what the program shows now, and says where it comes from. */
export const lookupIn = ({ readings, archive, mode, runs, reach: v }: Now): Lookup => (s): Found => {
  if (s.kind === 'typed') {
    const name = s.name.trim() || 'A value typed in', value = s.value.trim() === '' ? NaN : Number(s.value);
    if (!Number.isFinite(value)) return { ok: false, name, why: 'No value has been typed in.' };
    return s.source.trim() ? { ok: true, name, value, unit: s.unit.trim(), nature: 'observed', from: `typed in, ${s.source.trim()}` } : { ok: false, name, why: 'Nothing says where the typed value comes from.' };
  }
  if (s.kind === 'depth') {
    const name = `Least available depth, ${v.reach.name}`, nav = analyseNavigation(v.reach.stations, v.channelWidth, 0, v.stage, v.fall);
    return nav ? { ok: true, name, value: Number(nav.controlling.depth.toFixed(3)), unit: 'm', nature: v.reach.synthetic ? 'simulated' : 'unstated', from: `${v.reach.source}, at a water level of ${v.stage} m${v.fall > 0 ? ` falling ${v.fall} m/km` : ''} and a channel ${v.channelWidth} m wide` } : { ok: false, name, why: `A channel ${v.channelWidth} m wide does not fit every section.` };
  }
  if (s.kind === 'run') {
    const run = runs.find((r) => r.id === s.runId), o = run?.outputs.find((x) => x.id === s.outputId);
    if (!run) return { ok: false, name: 'A saved calculation', why: 'The saved run was deleted.' };
    if (!o) return { ok: false, name: run.name, why: 'The run has no such result.' };
    if (run.status !== 'completed') return { ok: false, name: `${o.name}, ${run.name}`, why: 'The run did not complete.' };
    return { ok: true, name: `${o.name}, ${run.name}`, value: o.value, unit: o.unit === '1' ? '' : o.unit, nature: 'model', from: `${run.method.title || 'an unnamed method'}, version ${run.method.version}, run of ${run.at.slice(0, 10)}${isPublished(run.method) ? ', a published method that nobody has confirmed as the one to use' : ', not reviewed'}` };
  }
  const m = SENSOR_METRICS.find((x) => x.key === s.metric)!, station = findStation(s.stationId), name = `${TAKES[s.take]} ${m.label.toLowerCase()}, ${station?.name ?? 'a deleted station'}`, rows = readings[s.stationId] ?? [];
  const last = latestOf(rows, s.metric), stats = summarise(pointsOf(rows, s.metric).map((p) => p.v));
  if (!station || !last || !stats) return { ok: false, name, why: station ? 'There are no readings in the shown range.' : 'The station was deleted.' };
  const source = mode === 'data' ? archive.sources(s.stationId).find((x) => x.metrics.includes(s.metric)) : undefined, nature: Nature = mode === 'data' ? (source?.nature ?? 'unstated') : 'simulated';
  const value = s.take === 'latest' ? last.value : s.take === 'highest' ? stats.max : s.take === 'lowest' ? stats.min : stats.mean;
  return { ok: true, name, value: Number(value.toFixed(m.decimals + 1)), unit: m.unit, nature, from: `${mode === 'data' ? `${source?.name ?? 'your data'}, ${source?.source ?? ''}` : 'the simulated readings'}, ${s.take === 'latest' ? `at ${formatMoment(last.at)}` : 'over the shown range'}` };
};
