import { listStations, stationStore } from '@/data/stationStore';
import { NAVIGATION_ITEMS } from '@/lib/constants';
import { CONDITIONS, type ConditionId } from '@/lib/simulation/conditions';
import type { ThemePreference } from '@/theme/theme';
import { allDatasets } from '@/data/datasetStore';
import { allDecisions } from '@/data/decisionStore';
import { allIncidents } from '@/data/incidentStore';
import { allRiverScenarios } from '@/data/scenarioStore';
import { sedimentZones } from '@/data/riverGeoJSON';
import { layerCollection } from '@/data/layerStore';
import { allDrawings } from '@/features/map/mapStore';
import { allNotes } from '@/features/research/notesStore';
import { scenarioStore } from '@/features/river-training/scenarioStore';
import { EQUATIONS } from '@/lib/research/register';
import { DAY, DRY_SPELL, FLOOD_PEAK_DAY } from '@/lib/simulation/record';
import { LAYOUT_PRESETS } from './layoutPresets';
import { COMMAND_PANELS, workspaceStore, type CommandPanel } from './workspaceStore';

export type CommandAction =
  | { type: 'go'; path: string } | { type: 'station'; id: string } | { type: 'condition'; id: ConditionId }
  | { type: 'theme'; value: ThemePreference } | { type: 'panel'; id: CommandPanel }
  | { type: 'mode'; value: 'live' | 'record' | 'data' } | { type: 'scenario'; id: string } | { type: 'layout'; id: string } | { type: 'seek'; at: number } | { type: 'help' } | { type: 'feed' } | { type: 'sidebar' } | { type: 'inspector' } | { type: 'reset-tabs' };

export interface Command { id: string; group: string; label: string; keywords: string; action: CommandAction }

export const COMMANDS: Command[] = [
  ...NAVIGATION_ITEMS.map((n) => ({ id: `go:${n.path}`, group: 'Workspace', label: n.label, keywords: n.keywords, action: { type: 'go' as const, path: n.path } })),
  ...(Object.keys(CONDITIONS) as ConditionId[]).map((c) => ({ id: `condition:${c}`, group: 'Simulation', label: `Simulate ${CONDITIONS[c].label.toLowerCase()}`, keywords: CONDITIONS[c].detail, action: { type: 'condition' as const, id: c } })),
  { id: 'mode:record', group: 'Simulation', label: 'Show the 90-day record', keywords: 'timeline playback replay history', action: { type: 'mode', value: 'record' } },
  { id: 'mode:data', group: 'Simulation', label: 'Show your data', keywords: 'imported observations readings', action: { type: 'mode', value: 'data' } },
  { id: 'mode:live', group: 'Simulation', label: 'Show the live feed', keywords: 'now realtime', action: { type: 'mode', value: 'live' } },
  { id: 'seek:flood', group: 'Simulation', label: 'Go to the largest flood', keywords: 'record peak day 37', action: { type: 'seek', at: FLOOD_PEAK_DAY * DAY } },
  { id: 'seek:dry', group: 'Simulation', label: 'Go to the dry spell', keywords: 'record low water day 80', action: { type: 'seek', at: DRY_SPELL.day * DAY } },
  { id: 'feed', group: 'Simulation', label: 'Play, pause or resume', keywords: 'live stop start', action: { type: 'feed' } },
  ...(['dark', 'light', 'system'] as const).map((t) => ({ id: `theme:${t}`, group: 'Display', label: t === 'system' ? 'Match the system theme' : `Use the ${t} theme`, keywords: 'colour mode appearance', action: { type: 'theme' as const, value: t } })),
  { id: 'sidebar', group: 'Display', label: 'Collapse or expand the sidebar', keywords: 'navigation menu', action: { type: 'sidebar' } },
  { id: 'inspector', group: 'Display', label: 'Show or hide the inspector', keywords: 'details pane', action: { type: 'inspector' } },
  { id: 'help', group: 'Display', label: 'Keyboard shortcuts', keywords: 'keys help', action: { type: 'help' } },
  ...LAYOUT_PRESETS.map((l) => ({ id: `layout:${l.id}`, group: 'Layout', label: `Use the ${l.name} layout`, keywords: l.detail, action: { type: 'layout' as const, id: l.id } })),
  { id: 'reset-tabs', group: 'Display', label: 'Close all other tabs', keywords: 'workspaces', action: { type: 'reset-tabs' } },
  ...(Object.keys(COMMAND_PANELS) as CommandPanel[]).map((p) => ({ id: `panel:${p}`, group: 'Command center', label: `Show or hide: ${COMMAND_PANELS[p]}`, keywords: 'panel layout', action: { type: 'panel' as const, id: p } })),
];

/** The user's own work, read when the palette opens. Each entry opens the item itself. */
export function savedItems(): Command[] {
  const go = (group: string, id: string, label: string, keywords: string, path: string): Command => ({ id: `${group}:${id}`, group, label, keywords, action: { type: 'go', path } });
  return [
    ...allDatasets().map((d) => go('Dataset', d.id, d.name, `${d.kind} ${d.source}`, `/data?dataset=${d.id}`)),
    ...allNotes().map((n) => go('Note', n.id, n.title, `${n.source} ${n.text.slice(0, 500)}`, `/research?note=${n.id}`)),
    ...allIncidents().map((i) => go('Incident', i.id, i.title, `${i.status} ${i.owner}`, `/alerts?incident=${i.id}`)),
    ...allDecisions().decisions.map((d) => go('Decision', d.id, d.question || 'A question without words yet', 'criteria outcome', `/scenarios?view=decisions&decision=${d.id}`)),
    ...allDrawings().map((d) => go('Drawing', d.id, d.name, d.kind, `/gis?drawing=${d.id}`)),
    ...layerCollection.getSnapshot().map((l) => go('Map layer', l.id, l.name, `${l.data.features.length} features`, `/gis?layer=${l.id}`)),
    ...scenarioStore.getSnapshot().scenarios.map((c) => go('Engineering case', c.id, c.name, `${c.river} ${c.reach}`, `/river-training?case=${c.id}`)),
    ...listStations(stationStore.getSnapshot()).map((s): Command => ({ id: `station:${s.id}`, group: 'Station', label: s.name, keywords: `select ${s.id} ${s.code}`, action: { type: 'station' as const, id: s.id } })),
    ...allRiverScenarios().map((r): Command => ({ id: `scenario:${r.id}`, group: 'Scenario', label: r.name, keywords: 'apply record simulation', action: { type: 'scenario', id: r.id } })),
    ...workspaceStore.getSnapshot().layouts.map((l): Command => ({ id: `layout:${l.id}`, group: 'Layout', label: l.name, keywords: 'saved arrangement', action: { type: 'layout', id: l.id } })),
    ...sedimentZones.map((z) => go('Sample zone', z.id, z.name, 'sediment', `/gis?zone=${z.id}`)),
    ...EQUATIONS.map((e) => go('Equation', e.id, e.title, `${e.equation} ${e.source} ${e.usedIn.join(' ')}`, `/research?q=${encodeURIComponent(e.title)}`)),
  ];
}

/** Every word must appear. Matches at the start of the label come first. */
export function searchCommands(query: string, extra: Command[] = [], limit = 40): Command[] {
  const all = [...COMMANDS, ...extra];
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return all.slice(0, limit);
  const score = (c: Command) => {
    const label = c.label.toLowerCase();
    return label.startsWith(words[0]) ? 0 : label.includes(words[0]) ? 1 : 2;
  };
  return all.filter((c) => { const text = `${c.label} ${c.group} ${c.keywords}`.toLowerCase(); return words.every((w) => text.includes(w)); })
    .map((c, i) => ({ c, i })).sort((a, b) => score(a.c) - score(b.c) || a.i - b.i).slice(0, limit).map(({ c }) => c);
}
