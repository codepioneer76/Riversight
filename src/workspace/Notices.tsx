'use client';
import { useEffect, useRef } from 'react';
import { useAlertLog } from '@/data/alertLogStore';
import { findStation } from '@/data/stationStore';
import { useTelemetryState } from '@/hooks/useTelemetry';
import { describeEvent } from '@/lib/events/shelf';

/** Shows a browser notice for each new event at the newest reading. Off until the user turns it on. */
export default function Notices() {
  const { notify } = useAlertLog();
  return notify === 'off' ? null : <Watch level={notify} />;
}
function Watch({ level }: { level: 'critical' | 'all' }) {
  const { mode, events, cursor, archive, playing } = useTelemetryState(), last = useRef<{ mode: string; time: number } | null>(null);
  useEffect(() => {
    // Moving the clock through old readings is not news. Only readings that have just arrived are.
    const newest = mode === 'live' ? (events[0]?.timestamp ?? 0) : mode === 'data' ? archive.end : 0, before = last.current;
    last.current = { mode, time: Math.max(newest, before?.mode === mode ? before.time : 0) };
    if (!before || before.mode !== mode || mode === 'record' || playing || (mode === 'data' && cursor < archive.end) || newest <= before.time || Notification.permission !== 'granted') return;
    for (const e of events.filter((x) => x.timestamp > before.time && !x.shelved && !x.acknowledged && (x.state === 'critical' || (level === 'all' && x.state === 'warning'))).slice(0, 3))
      new Notification(`${mode === 'live' ? 'Simulated: ' : ''}${findStation(e.stationId)?.name ?? 'Station'}`, { body: `${describeEvent(e)}. ${mode === 'live' ? 'Not a real event.' : 'From your readings and your rules. Not an official warning.'}`, tag: e.id });
  }, [mode, events, cursor, archive, playing, level]);
  return null;
}
