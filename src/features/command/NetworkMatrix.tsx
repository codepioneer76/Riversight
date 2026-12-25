'use client';
import { OctagonAlert, TriangleAlert } from 'lucide-react';
import Sparkline from '@/components/charts/Sparkline';
import { DEMO_THRESHOLDS, type ThresholdMetric } from '@/config/demoThresholds';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS } from '@/lib/constants';
import { stateKey, type ConfirmedStates } from '@/lib/events/detect';
import type { Station } from '@/types/station';
import type { TelemetryReading } from '@/types/telemetry';

const TONE = { normal: '', warning: 'text-warn bg-warn/10', critical: 'text-crit bg-crit/12' };

/** Every station against every measure. Choosing a cell focuses that station and measure. */
export default function NetworkMatrix({ stations, all, confirmed, stationId, metric, onPick }: { stations: Station[]; all: Record<string, TelemetryReading[]>; confirmed: ConfirmedStates; stationId: string; metric: ThresholdMetric; onPick: (station: string, metric?: ThresholdMetric) => void }) {
  return (
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="All stations and measures">
      <table className="w-full min-w-[760px] text-left">
        <caption className="sr-only">Latest simulated reading for every station and measure</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="type-th py-1.5 pl-4 pr-3 align-bottom text-ink-muted">Station</th>
            {SENSOR_METRICS.map((m) => {
              const t = DEMO_THRESHOLDS[m.key];
              return <th key={m.key} scope="col" className={cn('type-th whitespace-nowrap px-2 py-1.5 text-right', m.key === metric ? 'text-ink' : 'text-ink-muted')}>{m.shortLabel}<span className="block font-normal text-ink-muted">{m.unit}, {t.direction === 'low-is-worse' ? 'below' : 'from'} {t.warning}</span></th>;
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {stations.map((s) => {
            const history = all[s.id] ?? [];
            const last = history[history.length - 1];
            return (
              <tr key={s.id} className={cn(s.id === stationId && 'bg-interactive/50')}>
                <th scope="row" className="p-0 font-normal">
                  <button type="button" onClick={() => onPick(s.id)} aria-pressed={s.id === stationId} className={cn('type-td w-full whitespace-nowrap border-l-2 py-2 pl-3.5 pr-3 text-left -outline-offset-2 hover:bg-interactive', s.id === stationId ? 'border-accent font-medium text-ink' : 'border-transparent text-ink')}>{s.name.replace(' Station', '')}</button>
                </th>
                {SENSOR_METRICS.map((m) => {
                  if (s.status !== 'active') return <td key={m.key} className="type-caption px-2 text-right text-ink-muted">{m.key === 'waterLevel' ? 'Not reporting' : ''}</td>;
                  if (!s.sensors.includes(m.key)) return <td key={m.key} className="type-caption px-2 text-right text-ink-muted">No sensor</td>;
                  if (!last) return <td key={m.key} />;
                  const state = confirmed[stateKey(s.id, m.key)] ?? 'normal';
                  const focused = s.id === stationId && m.key === metric;
                  return (
                    <td key={m.key} className="p-0">
                      <button type="button" onClick={() => onPick(s.id, m.key)} aria-label={`${s.name}, ${m.label}, ${last[m.key].toFixed(m.decimals)} ${m.unit}, ${state}`} className={cn('type-td flex w-full items-center justify-end gap-2 py-2 pl-1.5 pr-2 -outline-offset-2 hover:bg-interactive', TONE[state] || 'text-ink', focused && 'shadow-[inset_0_0_0_1.5px_var(--rs-accent)]')}>
                        <span aria-hidden className="max-2xl:hidden"><Sparkline values={history.slice(-30).map((r) => r[m.key])} width={52} height={18} /></span>
                        {state === 'warning' && <TriangleAlert size={13} aria-hidden />}{state === 'critical' && <OctagonAlert size={13} aria-hidden />}
                        <span className={cn(state !== 'normal' && 'font-semibold')}>{last[m.key].toFixed(m.decimals)}</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
