/** Times on charts and in summaries, for the synthetic record (day numbers) and for the calendar (this computer's time zone). */
import { formatRecordTime } from './formatters';
import { DAY, HOUR, dayLabel, dayTicks, isRecordTime } from './simulation/record';

export type Period = 'hour' | 'day' | 'week' | 'month';
export const PERIODS: Record<Period, string> = { hour: 'Hour', day: 'Day', week: 'Week', month: 'Month' };

/** A full time: "Day 37, 06:00", or "12 Jul 2026, 06:00". */
export const formatMoment = (t: number) => (isRecordTime(t) ? formatRecordTime(t) : new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }));
export const formatSpan = (from: number, to: number) => `${formatMoment(from)} to ${formatMoment(to)}`;
/** Name of the zone that calendar times are shown in. */
export const zoneName = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Start of the period that holds a time. Weeks start on Monday, and in the record every seventh day. */
export function periodStart(t: number, p: Period): number {
  if (isRecordTime(t)) { const n = p === 'hour' ? HOUR : p === 'day' ? DAY : p === 'week' ? 7 * DAY : 30 * DAY; return Math.floor(t / n) * n; }
  const d = new Date(t);
  if (p === 'hour') return d.setMinutes(0, 0, 0);
  d.setHours(0, 0, 0, 0);
  if (p === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (p === 'month') d.setDate(1);
  return d.getTime();
}
/** Start of the period after the one that starts at `start`. A calendar day can last 23 or 25 hours. */
export function periodEnd(start: number, p: Period): number {
  if (isRecordTime(start)) return start + (p === 'hour' ? HOUR : p === 'day' ? DAY : p === 'week' ? 7 * DAY : 30 * DAY);
  if (p === 'hour') return start + HOUR;
  const d = new Date(start);
  if (p === 'month') d.setMonth(d.getMonth() + 1); else d.setDate(d.getDate() + (p === 'week' ? 7 : 1));
  return d.getTime();
}
export function formatPeriod(t: number, p: Period): string {
  if (isRecordTime(t)) return p === 'hour' ? formatRecordTime(t) : p === 'day' ? dayLabel(t) : `From ${dayLabel(t).toLowerCase()}`;
  const d = new Date(t);
  if (p === 'hour') return formatMoment(t);
  if (p === 'month') return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  return `${p === 'week' ? 'Week of ' : ''}${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

/** About six round times across a range. */
export function axisTicks(from: number, to: number): number[] {
  if (isRecordTime(from) && isRecordTime(to)) {
    if (to - from >= 2 * DAY) return dayTicks(from, to);
    const step = [1, 2, 3, 6, 12].find((h) => (to - from) / (h * HOUR) <= 7)! * HOUR, first = Math.ceil(from / step) * step;
    return Array.from({ length: Math.max(0, Math.floor((to - first) / step) + 1) }, (_, i) => first + i * step);
  }
  const days = (to - from) / DAY, out: number[] = [];
  if (days <= 2) {
    const step = [1, 2, 3, 6, 12].find((h) => (days * 24) / h <= 7) ?? 12, d = new Date(from);
    d.setHours(Math.ceil(d.getHours() / step) * step, 0, 0, 0);
    while (d.getTime() <= to && out.length < 20) { if (d.getTime() >= from) out.push(d.getTime()); d.setHours(d.getHours() + step); }
  } else if (days <= 100) {
    const step = [1, 2, 3, 5, 7, 14].find((n) => days / n <= 7) ?? 14, d = new Date(from);
    d.setHours(0, 0, 0, 0);
    while (d.getTime() <= to && out.length < 20) { if (d.getTime() >= from) out.push(d.getTime()); d.setDate(d.getDate() + step); }
  } else {
    const step = [1, 2, 3, 6, 12, 24, 60, 120].find((n) => days / 30.4 / n <= 7) ?? 240, d = new Date(from);
    d.setDate(1); d.setHours(0, 0, 0, 0);
    if (step >= 12) d.setMonth(0);
    while (d.getTime() <= to && out.length < 20) { if (d.getTime() >= from) out.push(d.getTime()); d.setMonth(d.getMonth() + step); }
  }
  return out;
}
/** Short label for an axis, with only as much of the date as the range needs. */
export function axisLabel(t: number, from: number, to: number): string {
  const days = (to - from) / DAY;
  if (isRecordTime(t)) return days >= 2 ? dayLabel(t) : formatRecordTime(t);
  const d = new Date(t);
  // Midnight carries the date. Without it, a range over two days would show the same hours twice with nothing to tell them apart.
  if (days <= 2 && (d.getHours() || d.getMinutes())) return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (days <= 100) return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}
