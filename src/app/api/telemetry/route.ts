import { generateHistoricalData, generateTelemetryReading } from '@/data/mockTelemetry';
import { CHART_MAX_POINTS, TELEMETRY_UPDATE_INTERVAL } from '@/lib/constants';
import { ok } from '@/lib/api/http';
import { MAX_HISTORY_POINTS, readChoice, readInteger, readStation } from '@/lib/api/params';
import { answer } from '@/server/route';

export function GET(request: Request) {
  return answer(request, () => {
    const params = new URL(request.url).searchParams;
    const stationId = readStation(params)?.id ?? 'STN-001';
    const mode = readChoice(params, 'mode', ['latest', 'historical'] as const, 'latest');
    if (mode === 'latest') return ok({ stationId, data: generateTelemetryReading(stationId) });

    const points = readInteger(params, 'points', { default: CHART_MAX_POINTS, min: 1, max: MAX_HISTORY_POINTS });
    return ok({ stationId, count: points, intervalMs: TELEMETRY_UPDATE_INTERVAL, data: generateHistoricalData(stationId, points) });
  });
}
