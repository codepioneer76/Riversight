import { loadSeries } from '@/lib/sediment/load';
import type { TelemetryReading } from '@/types/telemetry';

/** Tonnes carried over a series. */
export const analyse = (r: TelemetryReading[]) => loadSeries(r).at(-1)?.cumulative ?? 0;
