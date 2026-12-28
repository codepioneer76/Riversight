import { isRecordTime } from '@/lib/simulation/record';

/** Time in the synthetic record: a day number, never a date. */
export function formatRecordTime(t: number): string {
  const hours = Math.round(t / 3_600_000);
  return `Day ${Math.floor(hours / 24)}, ${String(hours % 24).padStart(2, '0')}:00`;
}

/** For files: ISO 8601 for clock time, or the day and hour of the synthetic record. */
export const exportTime = (t: number) => (isRecordTime(t) ? formatRecordTime(t) : new Date(t).toISOString());

/** A number with fixed decimals, or a dash when there is no reading. A tiny negative number shows as 0.00, not −0.00. */
export const fixed = (v: number, decimals: number) => (Number.isFinite(v) ? v.toFixed(decimals).replace(/^-(0(?:\.0*)?)$/, '$1') : '–');


export function formatTimestamp(timestamp: number): string {
  if (isRecordTime(timestamp)) return formatRecordTime(timestamp);
  return new Date(timestamp).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

/** Day and time, for charts that span more than one day. */
export function formatDayTime(timestamp: number): string {
  if (isRecordTime(timestamp)) return formatRecordTime(timestamp);
  return new Date(timestamp).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return `${seconds}s ago`;
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 730) return `${days}d ago`;
  return `${Math.floor(days / 365.25)} years ago`;
}

/** Length of a period in the largest sensible unit, so labels follow the data. */
export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 120) return `${s} seconds`;
  const m = Math.round(s / 60);
  if (m < 120) return `${m} minutes`;
  const h = Math.round(m / 60);
  return h < 72 ? `${h} hours` : `${Math.round(h / 24)} days`;
}
