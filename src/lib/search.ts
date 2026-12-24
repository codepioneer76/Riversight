import { mockStations } from '@/data/mockStations';
import { NAVIGATION_ITEMS, SENSOR_METRICS } from '@/lib/constants';

export interface SearchResult {
  id: string;
  label: string;
  kind: 'Page' | 'Station' | 'Metric';
  href: string;
}

const INDEX: Array<SearchResult & { text: string }> = [
  ...NAVIGATION_ITEMS.map((n) => ({ id: `page:${n.path}`, label: n.label, kind: 'Page' as const, href: n.path, text: n.label })),
  ...mockStations.map((s) => ({ id: s.id, label: s.name, kind: 'Station' as const, href: `/telemetry?station=${s.id}`, text: `${s.name} ${s.code} ${s.id}` })),
  ...SENSOR_METRICS.map((m) => ({ id: `metric:${m.key}`, label: m.label, kind: 'Metric' as const, href: `/telemetry#${m.key}`, text: m.label })),
].map((r) => ({ ...r, text: r.text.toLowerCase() }));

/** Every word typed must appear somewhere in the entry. */
export function search(query: string, limit = 8): SearchResult[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return INDEX.filter((r) => words.every((w) => r.text.includes(w))).slice(0, limit)
    .map(({ id, label, kind, href }) => ({ id, label, kind, href }));
}
