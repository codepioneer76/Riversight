'use client';
import Link from 'next/link';
import Sparkline from '@/components/charts/Sparkline';
import StaffGauge from '@/components/charts/StaffGauge';
import { ThresholdStatus } from '@/components/ui/Status';
import Button from '@/components/ui/Button';
import { RIVER_CENTRELINE } from '@/data/riverGeoJSON';
import { calculateDemoRiverIndex } from '@/data/mockTelemetry';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useTelemetry } from '@/hooks/useTelemetry';
import { SENSOR_METRICS, TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { extrapolateLinear } from '@/lib/extrapolate';
import { NATURES } from '@/lib/datasets/dataset';
import { formatDuration, formatRelativeTime } from '@/lib/formatters';
import { formatLatLng, nearestOnPath, type LngLat } from '@/lib/geo/geodesy';
import { latestOf, measureIn } from '@/lib/series/archive';
import { metricState, stationState } from '@/lib/stationState';
import { formatMoment } from '@/lib/timeAxis';
import type { Station } from '@/types/station';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';

const AHEAD = 12;

export default function StationInspector({ station: s, gauge = true, readings = true }: { station: Station; gauge?: boolean; readings?: boolean }) {
  const { current, history, confirmed, all, mode, archive, rules, cursor } = useTelemetry(s.id);
  const lad = latestOf(history, 'lad'), step = mode === 'live' ? TELEMETRY_UPDATE_INTERVAL : archive.step(s.id, 'lad');
  const sources = mode === 'data' ? archive.sources(s.id) : [];
  const at: LngLat = [s.longitude, s.latitude];
  const near = nearestOnPath(RIVER_CENTRELINE, at);
  const ahead = extrapolateLinear(history.slice(-10).map((r) => r.lad).filter(Number.isFinite), AHEAD);
  return (
    <Inspector title={s.name} subtitle={<span className="flex items-center justify-between gap-3">{s.own ? 'Your station' : 'Demonstration station'} {s.code}<ThresholdStatus state={stationState(s, confirmed, all, rules)} /></span>}>
      {s.status !== 'active' && <InspectorSection><p className="type-body text-ink-2">This station is shown as under {s.status}, so it sends no readings.</p></InspectorSection>}
      {s.status === 'active' && !current && <InspectorSection><p className="type-body text-ink-2">{mode === 'data' ? `No reading near ${formatMoment(cursor)}.` : s.own ? 'Your stations have no simulated readings. Link a dataset to this one, then choose Your data in the top bar.' : 'No reading yet.'}</p></InspectorSection>}
      {gauge && lad && s.sensors.includes('lad') && (
        <InspectorSection title="Least Available Depth">
          <div className="mx-auto w-[200px]"><StaffGauge label="Least Available Depth" value={lad.value} max={Math.max(8, Math.ceil(lad.value))} unit="m" limits={rules.for(s.id, 'lad').map((r) => ({ value: r.value, label: r.severity === 'critical' ? 'Critical' : 'Warning' }))} /></div>
          {ahead !== null && <p className="type-caption mt-1 text-ink-2">Straight line through the last 10 readings gives {ahead.toFixed(2)} m in {formatDuration(AHEAD * step)}. This is not a forecast.</p>}
        </InspectorSection>
      )}
      {readings && current && (
        <InspectorSection title={mode === 'live' ? 'Latest simulated readings' : `Readings at ${formatMoment(cursor)}`}>
          <ul className="space-y-1">
            {SENSOR_METRICS.filter((m) => s.sensors.includes(m.key)).map((x) => measureIn(archive, x.key)).map((m) => {
              const state = metricState(s.id, m.key, confirmed, rules), last = latestOf(history, m.key);
              return (
                <li key={m.key} className="grid grid-cols-[1fr_56px_auto] items-center gap-3">
                  <span className="type-metric text-ink-2">{m.shortLabel}{(state === 'warning' || state === 'critical') && <ThresholdStatusShort state={state} />}</span>
                  <Sparkline values={history.slice(-30).map((r) => r[m.key])} width={56} height={20} />
                  <span className="type-td min-w-20 text-right font-medium text-ink">{last ? last.value.toFixed(m.decimals) : '–'}<span className="type-unit ml-1 font-normal text-ink-2">{m.unit}</span></span>
                </li>
              );
            })}
          </ul>
        </InspectorSection>
      )}
      {sources.length > 0 && (
        <InspectorSection title="Where the readings come from">
          <ul className="space-y-2">{sources.map((x) => <li key={x.datasetId}><Link href={x.datasetId.startsWith('server:') ? '/data?view=server' : `/data?dataset=${x.datasetId}`} className="type-meta text-accent underline underline-offset-2">{x.name}</Link><p className="type-caption text-ink-2">{NATURES[x.nature]}. {x.source}. Newest reading {formatMoment(x.latest)}, {formatRelativeTime(x.latest)}.</p></li>)}</ul>
          {cursor < Math.max(...sources.map((x) => x.latest)) && <Button className="mt-2 h-8" onClick={() => telemetryStore.seek(Math.max(...sources.map((x) => x.latest)))}>Go to newest</Button>}
        </InspectorSection>
      )}
      <InspectorSection title="Station record">
        <PropertyList items={[
          ['Position', formatLatLng(at)],
          ...(near.away < 1000 ? [['River distance', (near.along / 1000).toFixed(1), 'km'] as [string, string, string]] : []),
          ['Role', <span key="r" className="capitalize">{s.type}</span>],
          ...(s.elevation !== null ? [[s.own ? 'Elevation' : 'Elevation, unsourced', s.elevation.toFixed(1), 'm'] as [string, string, string]] : []),
          ...(s.own && s.basis ? [['Basis', s.basis] as [string, string]] : []),
          ...(current && mode !== 'data' ? [['Demo index, not a standard', calculateDemoRiverIndex(current), 'of 100'] as [string, number, string]] : []),
        ]} />
        <p className="type-meta mt-3 flex gap-4"><Link className="text-accent underline underline-offset-2" href={`/telemetry?station=${s.id}`}>Explore telemetry</Link><Link className="text-accent underline underline-offset-2" href="/gis">Open in GIS</Link></p>
      </InspectorSection>
    </Inspector>
  );
}

const ThresholdStatusShort = ({ state }: { state: 'warning' | 'critical' }) => <span className={state === 'critical' ? 'ml-1.5 font-semibold text-crit' : 'ml-1.5 font-semibold text-warn'}>{state}</span>;
