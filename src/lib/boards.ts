/** Boards the user composes from tiles. Each tile names what it shows; the readings come from whatever the shared clock is on. */
import type { ThresholdMetric } from '@/config/demoThresholds';
import { SENSOR_METRICS } from '@/lib/constants';
import { PANEL_WIDTHS } from '@/workspace/workspaceStore';

export const TILES = {
  value: { label: 'Latest value', detail: 'One measure at one station, with its state', width: 3 },
  chart: { label: 'Chart', detail: 'One measure at up to three stations', width: 6 },
  statistics: { label: 'Statistics', detail: 'Lowest, mean and highest over the range', width: 6 },
  map: { label: 'Map', detail: 'Stations with one measure', width: 6 },
  events: { label: 'Limit events', detail: 'At one station or at all of them', width: 4 },
  incidents: { label: 'Open incidents', detail: 'With who is responsible', width: 4 },
  forecast: { label: 'Forecast', detail: 'From a trained model in the register', width: 6 },
  text: { label: 'Text', detail: 'Your own heading or remark', width: 4 },
} as const;
export type TileType = keyof typeof TILES;
/** An empty station means the one chosen in the application; a null measure means the one on the timeline. */
export interface Tile { id: string; type: TileType; title: string; width: number; stations: string[]; metric: ThresholdMetric | null; modelId: string; text: string }
export interface Board { id: string; name: string; tiles: Tile[] }
export const BOARD_LIMITS = { boards: 20, tiles: 24, name: 60, title: 100, text: 2000, stations: 3 } as const;

export const newTile = (type: TileType, id: string): Tile => ({ id, type, title: '', width: TILES[type].width, stations: [], metric: null, modelId: '', text: '' });

const rec = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
const text = (v: unknown, most: number) => (typeof v === 'string' ? v.slice(0, most) : '');
function readTile(x: unknown): Tile | null {
  const r = rec(x);
  if (typeof r.id !== 'string' || !r.id || typeof r.type !== 'string' || !Object.hasOwn(TILES, r.type)) return null;
  const type = r.type as TileType;
  return { id: r.id.slice(0, 100), type, title: text(r.title, BOARD_LIMITS.title), width: PANEL_WIDTHS.find((w) => w === r.width) ?? TILES[type].width, stations: (Array.isArray(r.stations) ? r.stations : []).filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length < 100).slice(0, BOARD_LIMITS.stations), metric: SENSOR_METRICS.find((m) => m.key === r.metric)?.key ?? null, modelId: text(r.modelId, 100), text: text(r.text, BOARD_LIMITS.text) };
}
export function readBoard(x: unknown): Board | null {
  const r = rec(x), name = text(r.name, BOARD_LIMITS.name).trim();
  if (typeof r.id !== 'string' || !r.id || !name) return null;
  const tiles = (Array.isArray(r.tiles) ? r.tiles : []).map(readTile).filter((t): t is Tile => t !== null);
  return { id: r.id.slice(0, 100), name, tiles: tiles.filter((t, i) => tiles.findIndex((o) => o.id === t.id) === i).slice(0, BOARD_LIMITS.tiles) };
}
export interface Boards { list: Board[]; /** Empty for the built-in command center. */ open: string }
export function readBoards(x: unknown): Boards {
  const r = rec(x), all = (Array.isArray(r.list) ? r.list : []).map(readBoard).filter((b): b is Board => b !== null), list = all.filter((b, i) => all.findIndex((o) => o.id === b.id) === i).slice(0, BOARD_LIMITS.boards);
  return { list, open: list.some((b) => b.id === r.open) ? (r.open as string) : '' };
}
/** Moves one item so that it stands before another, or last. */
export function placeBefore<T extends { id: string }>(list: T[], id: string, before: string | null): T[] {
  const item = list.find((x) => x.id === id);
  if (!item || id === before) return list;
  const rest = list.filter((x) => x.id !== id), i = before === null ? -1 : rest.findIndex((x) => x.id === before);
  return i < 0 ? [...rest, item] : [...rest.slice(0, i), item, ...rest.slice(i)];
}
export const BOARD_FORMAT = 'riversight-board-1';
export const exportBoard = (b: Board) => JSON.stringify({ format: BOARD_FORMAT, board: b }, null, 1);
/** A board from a file, with a new id so that it never replaces one that is there. */
export function importBoard(file: string, id: string): Board | null {
  try { const r = rec(JSON.parse(file)), b = r.format === BOARD_FORMAT ? readBoard(r.board) : null; return b && { ...b, id }; } catch { return null; }
}
