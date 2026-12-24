'use client';
import { useSyncExternalStore } from 'react';
import type { TelemetryReading } from '@/types/telemetry';
import { telemetryStore } from './telemetryStore';

export type Trend = 'rising' | 'falling' | 'stable';

/** Last value against the one four readings earlier, with a 1 % dead band. */
export function computeTrend(values: number[]): Trend {
  if (values.length < 3) return 'stable';
  const recent = values.slice(-5);
  const diff = recent[recent.length - 1] - recent[0];
  if (Math.abs(diff) <= 0.01 * Math.abs(recent[0])) return 'stable';
  return diff > 0 ? 'rising' : 'falling';
}

export function useTelemetry(stationId: string) {
  const state = useSyncExternalStore(telemetryStore.subscribe, telemetryStore.getSnapshot, telemetryStore.getServerSnapshot);
  const history: TelemetryReading[] = state.history[stationId] ?? [];
  return {
    current: history.length > 0 ? history[history.length - 1] : null,
    history,
    isLive: state.isLive,
    setIsLive: telemetryStore.setLive,
  };
}
