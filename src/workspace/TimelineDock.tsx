'use client';
import { useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { DEMO_THRESHOLDS } from '@/config/demoThresholds';
import { FLOOD_RANGE, SPEEDS, recordEvents, telemetryStore } from '@/hooks/telemetryStore';
import { useSize } from '@/hooks/useSize';
import { useTelemetryState } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS } from '@/lib/constants';
import { formatRecordTime } from '@/lib/formatters';
import { DAY, HOUR, RECORD_DAYS, RECORD_END, recordFor } from '@/lib/simulation/record';
import { useWorkspace } from './workspaceStore';

const H = 58;
const SMALL = 'type-meta h-8 rounded-control border border-line-strong/60 bg-canvas px-1.5 text-ink';
const STEP = 'grid size-8 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink';

/** The shared clock of the synthetic record. Moving it moves every map, chart and list in the application. */
export default function TimelineDock() {
  const s = useTelemetryState();
  const { stationId } = useWorkspace();
  const [box, { width: W }] = useSize<HTMLDivElement>();
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<'cursor' | 'from' | 'to' | null>(null);
  const station = s.stations.find((x) => x.id === stationId);
  const shown = station?.status === 'active' && station.sensors.includes(s.metric) ? station : s.stations.find((x) => x.status === 'active' && x.sensors.includes(s.metric));
  const metric = SENSOR_METRICS.find((m) => m.key === s.metric)!;
  const x = (t: number) => (t / RECORD_END) * W;

  const { line, y } = useMemo(() => {
    const values = shown && W > 0 ? recordFor(shown.id, s.shape).map((r) => r[s.metric]) : [];
    const lo = Math.min(...values), hi = Math.max(...values, DEMO_THRESHOLDS[s.metric].warning);
    const scale = (v: number) => 14 + (1 - (v - lo) / (hi - lo || 1)) * (H - 18);
    const each = Math.max(1, Math.floor(values.length / Math.max(1, W * 1.5)));
    return { y: scale, line: values.filter((_, i) => i % each === 0).map((v, i) => `${i ? 'L' : 'M'}${((i * each * HOUR * W) / RECORD_END).toFixed(1)} ${scale(v).toFixed(1)}`).join('') };
  }, [shown, W, s.shape, s.metric]);
  const events = useMemo(() => recordEvents(s.stations, s.shape).filter((e) => e.state !== 'normal'), [s.stations, s.shape]);

  const timeAt = (e: React.PointerEvent) => ((e.clientX - svg.current!.getBoundingClientRect().left) / W) * RECORD_END;
  const move = (t: number) => {
    if (drag.current === 'cursor') telemetryStore.seek(Math.min(RECORD_END, Math.max(0, t)));
    if (drag.current === 'from') telemetryStore.setRange(Math.min(t, s.to - DAY), s.to);
    if (drag.current === 'to') telemetryStore.setRange(s.from, Math.max(t, s.from + DAY));
  };
  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const t = timeAt(e), near = (v: number) => Math.abs(x(v) - x(t)) < 7;
    e.currentTarget.setPointerCapture(e.pointerId);
    // The clock wins when it sits on a handle, since it is used far more often.
    drag.current = near(s.cursor) ? 'cursor' : near(s.from) ? 'from' : near(s.to) ? 'to' : 'cursor';
    move(t);
  };
  const keys = (value: number, set: (t: number) => void) => (e: React.KeyboardEvent) => {
    const d = { ArrowLeft: -HOUR, ArrowRight: HOUR, PageDown: -DAY, PageUp: DAY }[e.key];
    if (d === undefined) return;
    e.preventDefault(); e.stopPropagation();
    set(value + d);
  };
  const handle = (name: string, value: number, set: (t: number) => void) => (
    <g role="slider" tabIndex={0} aria-label={name} aria-valuemin={0} aria-valuemax={RECORD_DAYS * 24} aria-valuenow={value / HOUR} aria-valuetext={formatRecordTime(value)} onKeyDown={keys(value, set)} className="cursor-ew-resize">
      <rect x={x(value) - 7} width="14" y="0" height={H} fill="transparent" /><path d={`M${x(value)} 10V${H}`} stroke="var(--rs-ink-2)" strokeWidth="1.5" /><rect x={x(value) - 3} y={H / 2 - 7} width="6" height="16" rx="1.5" fill="var(--rs-ink-2)" />
    </g>
  );
  const ranges: Array<[string, number, number]> = [['All 90 days', 0, RECORD_END], ['Floods', FLOOD_RANGE[0], FLOOD_RANGE[1]], ['Sediment', 60 * DAY, 68 * DAY], ['Dry spell', 71 * DAY, 89 * DAY]];

  return (
    <section aria-label="Timeline" className="animate-reveal flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line-strong/50 bg-raised px-4 py-1.5">
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => telemetryStore.setPlaying(!s.playing)} aria-label={s.playing ? 'Pause playback' : 'Play record'} className="grid size-10 place-items-center rounded-full bg-accent text-on-accent hover:bg-accent/85">{s.playing ? <Pause size={18} /> : <Play size={18} className="translate-x-px" />}</button>
        <button type="button" aria-label="Back one hour" onClick={() => telemetryStore.seek(Math.max(0, s.cursor - HOUR))} className={STEP}><ChevronLeft size={17} /></button>
        <button type="button" aria-label="Forward one hour" onClick={() => telemetryStore.seek(Math.min(RECORD_END, s.cursor + HOUR))} className={STEP}><ChevronRight size={17} /></button>
        <div className="w-[6.75rem] pl-1"><p className="type-td whitespace-nowrap font-semibold text-ink" aria-live={s.playing ? 'off' : 'polite'}>{formatRecordTime(s.cursor)}</p>
          <label className="type-caption flex items-center gap-1 text-ink-2"><span className="sr-only">Playback speed</span><select value={s.speed} onChange={(e) => telemetryStore.setSpeed(Number(e.target.value))} className="type-caption -ml-1 rounded-control bg-transparent text-ink-2">{SPEEDS.map((v) => <option key={v} value={v}>{v} h per second</option>)}</select></label></div>
      </div>
      <div ref={box} className="min-w-0 flex-1 max-md:order-last max-md:basis-full">
        {W > 0 && (
          <svg ref={svg} width={W} height={H + 16} className="block cursor-crosshair touch-none select-none" onPointerDown={onDown} onPointerMove={(e) => { if (drag.current) move(timeAt(e)); }} onPointerUp={() => { drag.current = null; }}>
            <rect x={x(s.from)} width={Math.max(0, x(s.to) - x(s.from))} y="10" height={H - 10} fill="var(--rs-accent)" fillOpacity="0.13" />
            <line x1="0" x2={W} y1={y(DEMO_THRESHOLDS[s.metric].warning)} y2={y(DEMO_THRESHOLDS[s.metric].warning)} stroke="var(--rs-warn)" strokeDasharray="3 4" strokeWidth="1" />
            <path d={line} fill="none" stroke="var(--rs-series-1)" strokeWidth="1.5" />
            {events.map((e) => <rect key={e.id} x={x(e.timestamp) - 1} y={e.state === 'critical' ? 0 : 3} width="2" height={e.state === 'critical' ? 8 : 5} fill={e.state === 'critical' ? 'var(--rs-crit)' : 'var(--rs-warn)'} />)}
            {Array.from({ length: RECORD_DAYS / 10 + 1 }, (_, i) => <text key={i} x={x(i * 10 * DAY)} y={H + 13} fontSize="11" textAnchor={i === 0 ? 'start' : i === RECORD_DAYS / 10 ? 'end' : 'middle'} fill="var(--rs-ink-muted)">Day {i * 10}</text>)}
            {handle('Start of range', s.from, (t) => telemetryStore.setRange(Math.min(t, s.to - DAY), s.to))}
            {handle('End of range', s.to, (t) => telemetryStore.setRange(s.from, t))}
            <g role="slider" tabIndex={0} aria-label="Record time" aria-valuemin={0} aria-valuemax={RECORD_DAYS * 24} aria-valuenow={s.cursor / HOUR} aria-valuetext={formatRecordTime(s.cursor)} onKeyDown={keys(s.cursor, (t) => telemetryStore.seek(Math.min(RECORD_END, Math.max(0, t))))}>
              <line x1={x(s.cursor)} x2={x(s.cursor)} y1="0" y2={H} stroke="var(--rs-ink)" strokeWidth="2" /><path d={`M${x(s.cursor) - 6} 0h12l-6 8Z`} fill="var(--rs-ink)" />
            </g>
          </svg>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 xl:w-[15.5rem]">
        <select aria-label="Measure on the timeline" value={s.metric} onChange={(e) => telemetryStore.setMetric(e.target.value as typeof s.metric)} className={cn(SMALL, 'flex-1')}>{SENSOR_METRICS.map((m) => <option key={m.key} value={m.key}>{m.shortLabel}</option>)}</select>
        <select aria-label="Range" value={ranges.findIndex(([, a, b]) => a === s.from && b === s.to)} onChange={(e) => { const r = ranges[Number(e.target.value)]; if (r) telemetryStore.setRange(r[1], r[2]); }} className={cn(SMALL, 'flex-1')}>
          <option value={-1}>{Math.round((s.to - s.from) / DAY)} days</option>{ranges.map(([n], i) => <option key={n} value={i}>{n}</option>)}
        </select>
        <p className="type-caption basis-full truncate text-ink-2">{shown ? `${shown.name.replace(' Station', '')}, ${metric.unit}` : 'No station has this sensor'}</p>
      </div>
    </section>
  );
}
