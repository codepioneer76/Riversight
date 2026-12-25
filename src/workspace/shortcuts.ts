import { NAVIGATION_ITEMS } from '@/lib/constants';

/** Press G, then the letter. */
export const GO_KEYS: Record<string, string> = {
  c: '/', t: '/telemetry', m: '/gis', s: '/stations', a: '/alerts', '3': '/reach', b: '/bathymetry', l: '/depth', e: '/sediment', y: '/analytics', f: '/predictions',
  h: '/hydraulics', d: '/river-training', v: '/verification', n: '/scenarios', i: '/data', r: '/research', p: '/reports', o: '/settings', x: '/diagnostics',
};

export const SHORTCUT_HELP: Array<{ title: string; keys: Array<[string, string]> }> = [
  { title: 'Anywhere', keys: [['Ctrl K or /', 'Search and commands'], ['?', 'This list'], ['[ and ]', 'Previous and next tab'], ['B', 'Sidebar'], ['I', 'Inspector'], ['R', 'Live feed or 90-day record']] },
  { title: 'Record playback', keys: [['Space', 'Play or pause'], [', and .', 'Back or forward one hour'], ['< and >', 'Back or forward one day']] },
  { title: 'Go to: press G, then', keys: Object.entries(GO_KEYS).flatMap(([k, path]) => { const n = NAVIGATION_ITEMS.find((x) => x.path === path); return n ? [[k.toUpperCase(), n.label] as [string, string]] : []; }) },
];

/** True when a key press belongs to the control that has focus. */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.closest('dialog, [role=dialog]') !== null;
}
