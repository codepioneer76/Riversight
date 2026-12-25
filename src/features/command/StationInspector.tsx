'use client';
import Link from 'next/link';
import Sparkline from '@/components/charts/Sparkline';
import StaffGauge from '@/components/charts/StaffGauge';
import { ThresholdStatus } from '@/components/ui/Status';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { RIVER_CENTRELINE } from '@/data/riverGeoJSON';
import { calculateDemoRiverIndex } from '@/data/mockTelemetry';
import { useTelemetry } from '@/hooks/useTelemetry';
import { SENSOR_METRICS, TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { extrapolateLinear } from '@/lib/extrapolate';
import { formatDuration } from '@/lib/formatters';
import { formatLatLng, nearestOnPath, type LngLat } from '@/lib/geo/geodesy';
import { stateKey } from '@/lib/events/detect';
import { HOUR } from '@/lib/simulation/record';
import { stationState } from '@/lib/stationState';
import type { Station } from '@/types/station';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';

const { warning, critical } = DEMO_THRESHOLDS.lad;
const AHEAD = 12;

export default function StationInspector({ station: s, gauge = true, readings = true }: { station: Station; gauge?: boolean; readings?: boolean }) {
  const { current, history, confirmed, all, mode } = useTelemetry(s.id);
  const at: LngLat = [s.longitude, s.latitude];
  const near = nearestOnPath(RIVER_CENTRELINE, at);
  const ahead = extrapolateLinear(history.slice(-10).map((r) => r.lad), AHEAD);
  return (
    <Inspector title={s.name} subtitle={<span className="flex items-center justify-between gap-3">Demonstration station {s.code}<ThresholdStatus state={stationState(s, confirmed, all)} /></span>}>
      {s.status !== 'active' && <InspectorSection><p className="type-body text-ink-2">This station is shown as under {s.status}, so it sends no readings.</p></InspectorSection>}
      {gauge && current && (
        <InspectorSection title="Least Available Depth">
          <div className="mx-auto w-[200px]"><StaffGauge label="Least Available Depth" value={current.lad} max={8} unit="m" limits={[{ value: warning, label: 'Warning' }, { value: critical, label: 'Critical' }]} /></div>
          {ahead !== null && <p className="type-caption mt-1 text-ink-2">Straight line through the last 10 readings gives {ahead.toFixed(2)} m in {formatDuration(AHEAD * (mode === 'record' ? HOUR : TELEMETRY_UPDATE_INTERVAL))}. This is not a forecast.</p>}
        </InspectorSection>
      )}
      {readings && current && (
        <InspectorSection title={mode === 'record' ? 'Readings at the record clock' : 'Latest simulated readings'}>
          <ul className="space-y-1">
            {SENSOR_METRICS.filter((m) => s.sensors.includes(m.key)).map((m) => {
              const state = confirmed[stateKey(s.id, m.key)] ?? 'normal';
              return (
                <li key={m.key} className="grid grid-cols-[1fr_56px_auto] items-center gap-3">
                  <span className="type-metric text-ink-2">{m.shortLabel}{state !== 'normal' && <ThresholdStatusShort state={state} />}</span>
                  <Sparkline values={history.slice(-30).map((r) => r[m.key])} width={56} height={20} />
                  <span className="type-td min-w-20 text-right font-medium text-ink">{current[m.key].toFixed(m.decimals)}<span className="type-unit ml-1 font-normal text-ink-2">{m.unit}</span></span>
                </li>
              );
            })}
          </ul>
        </InspectorSection>
      )}
      <InspectorSection title="Station record">
        <PropertyList items={[
          ['Position', formatLatLng(at)],
          ...(near.away < 1000 ? [['River distance', (near.along / 1000).toFixed(1), 'km'] as [string, string, string]] : []),
          ['Role', <span key="r" className="capitalize">{s.type}</span>],
          ['Elevation, unsourced', s.elevation.toFixed(1), 'm'],
          ...(current ? [['Demo index, not a standard', calculateDemoRiverIndex(current), 'of 100'] as [string, number, string]] : []),
        ]} />
        <p className="type-meta mt-3 flex gap-4"><Link className="text-accent underline underline-offset-2" href={`/telemetry?station=${s.id}`}>Explore telemetry</Link><Link className="text-accent underline underline-offset-2" href="/gis">Open in GIS</Link></p>
      </InspectorSection>
    </Inspector>
  );
}

const ThresholdStatusShort = ({ state }: { state: 'warning' | 'critical' }) => <span className={state === 'critical' ? 'ml-1.5 font-semibold text-crit' : 'ml-1.5 font-semibold text-warn'}>{state}</span>;
