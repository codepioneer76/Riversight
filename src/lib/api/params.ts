import { findStation } from '@/data/mockStations';
import type { Station } from '@/types/station';
import { ApiError } from './http';

export const MAX_HISTORY_POINTS = 1000;

export function readInteger(params: URLSearchParams, name: string, o: { default: number; min: number; max: number }): number {
  const raw = params.get(name);
  if (raw === null) return o.default;
  const value = /^\d{1,9}$/.test(raw) ? Number(raw) : NaN;
  if (!(value >= o.min && value <= o.max)) {
    throw new ApiError(400, 'INVALID_PARAMETER', `${name} must be a whole number from ${o.min} to ${o.max}.`, name);
  }
  return value;
}

export function readChoice<T extends string>(params: URLSearchParams, name: string, choices: readonly T[], fallback: T): T {
  const raw = params.get(name);
  if (raw === null) return fallback;
  const match = choices.find((c) => c === raw);
  if (!match) throw new ApiError(400, 'INVALID_PARAMETER', `${name} must be one of: ${choices.join(', ')}.`, name);
  return match;
}

/** Returns null when the parameter is absent. The supplied text is never echoed back. */
export function readStation(params: URLSearchParams): Station | null {
  const raw = params.get('stationId');
  if (raw === null) return null;
  if (!/^STN-\d{3}$/.test(raw)) throw new ApiError(400, 'INVALID_PARAMETER', 'stationId must look like STN-001.', 'stationId');
  const station = findStation(raw);
  if (!station) throw new ApiError(404, 'NOT_FOUND', 'No station has that stationId.', 'stationId');
  return station;
}
