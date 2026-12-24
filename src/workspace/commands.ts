import { mockStations } from '@/data/mockStations';
import { NAVIGATION_ITEMS } from '@/lib/constants';
import { CONDITIONS, type ConditionId } from '@/lib/simulation/conditions';
import type { ThemePreference } from '@/theme/theme';
import { COMMAND_PANELS, type CommandPanel } from './workspaceStore';

export type CommandAction =
  | { type: 'go'; path: string } | { type: 'station'; id: string } | { type: 'condition'; id: ConditionId }
  | { type: 'theme'; value: ThemePreference } | { type: 'panel'; id: CommandPanel }
  | { type: 'feed' } | { type: 'sidebar' } | { type: 'inspector' } | { type: 'reset-tabs' };

export interface Command { id: string; group: string; label: string; keywords: string; action: CommandAction }

export const COMMANDS: Command[] = [
  ...NAVIGATION_ITEMS.map((n) => ({ id: `go:${n.path}`, group: 'Workspace', label: n.label, keywords: n.keywords, action: { type: 'go' as const, path: n.path } })),
  ...mockStations.map((s) => ({ id: `station:${s.id}`, group: 'Station', label: s.name, keywords: `select ${s.id} ${s.code}`, action: { type: 'station' as const, id: s.id } })),
  ...(Object.keys(CONDITIONS) as ConditionId[]).map((c) => ({ id: `condition:${c}`, group: 'Simulation', label: `Simulate ${CONDITIONS[c].label.toLowerCase()}`, keywords: CONDITIONS[c].detail, action: { type: 'condition' as const, id: c } })),
  { id: 'feed', group: 'Simulation', label: 'Pause or resume the feed', keywords: 'live stop start', action: { type: 'feed' } },
  ...(['dark', 'light', 'system'] as const).map((t) => ({ id: `theme:${t}`, group: 'Display', label: t === 'system' ? 'Match the system theme' : `Use the ${t} theme`, keywords: 'colour mode appearance', action: { type: 'theme' as const, value: t } })),
  { id: 'sidebar', group: 'Display', label: 'Collapse or expand the sidebar', keywords: 'navigation menu', action: { type: 'sidebar' } },
  { id: 'inspector', group: 'Display', label: 'Show or hide the inspector', keywords: 'details pane', action: { type: 'inspector' } },
  { id: 'reset-tabs', group: 'Display', label: 'Close all other tabs', keywords: 'workspaces', action: { type: 'reset-tabs' } },
  ...(Object.keys(COMMAND_PANELS) as CommandPanel[]).map((p) => ({ id: `panel:${p}`, group: 'Command center', label: `Show or hide: ${COMMAND_PANELS[p]}`, keywords: 'panel layout', action: { type: 'panel' as const, id: p } })),
];

/** Every word must appear. Matches at the start of the label come first. */
export function searchCommands(query: string, limit = 40): Command[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return COMMANDS.slice(0, limit);
  const score = (c: Command) => {
    const label = c.label.toLowerCase();
    return label.startsWith(words[0]) ? 0 : label.includes(words[0]) ? 1 : 2;
  };
  return COMMANDS.filter((c) => { const text = `${c.label} ${c.group} ${c.keywords}`.toLowerCase(); return words.every((w) => text.includes(w)); })
    .map((c, i) => ({ c, i })).sort((a, b) => score(a.c) - score(b.c) || a.i - b.i).slice(0, limit).map(({ c }) => c);
}
