'use client';
import { useSyncExternalStore } from 'react';
import { BASEMAPS } from '@/config/siteConfig';
import type { LngLat } from '@/lib/geo/geodesy';
import { LAYER_COLORS, type LayerColor } from '@/lib/geo/layers';
import { createPersistentStore } from '@/lib/persistentStore';

export const LAYERS = { stations: 'Stations', values: 'Station values', river: 'River centreline', zones: 'Sample sediment zones', drawings: 'My drawings', grid: 'Coordinate grid' } as const;
export type LayerId = keyof typeof LAYERS;
export interface LayerState { visible: boolean; opacity: number }
export interface Drawing { id: string; name: string; kind: 'point' | 'line' | 'area'; coordinates: LngLat[]; notes: string; color: LayerColor }
/** The middle and zoom of the map. */
export interface MapPlace { at: LngLat; zoom: number }
export interface MapPreferences { /** Where GIS studio was left. Null shows the whole river. */ view: MapPlace | null; basemap: string; basemapOpacity: number; layers: Record<LayerId, LayerState>; drawings: Drawing[] }

export const MAX_DRAWINGS = 200;
/** Points in one drawing. */
export const MAX_VERTICES = 2000;
const on = { visible: true, opacity: 1 };
const INITIAL: MapPreferences = { view: null, basemap: BASEMAPS[0].id, basemapOpacity: 1, layers: { stations: on, values: on, river: on, zones: on, drawings: on, grid: { visible: false, opacity: 1 } }, drawings: [] };

const record = (x: unknown) => (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
const unit = (x: unknown, d: number) => (typeof x === 'number' && x >= 0 && x <= 1 ? x : d);
const isPoint = (p: unknown): p is LngLat => Array.isArray(p) && p.length === 2 && p.every((v) => typeof v === 'number' && Number.isFinite(v)) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
export const LEAST = { point: 1, line: 2, area: 3 } as const;

function readDrawing(x: unknown): Drawing | null {
  const d = record(x);
  if (typeof d.id !== 'string' || typeof d.name !== 'string' || (d.kind !== 'point' && d.kind !== 'line' && d.kind !== 'area')) return null;
  if (!Array.isArray(d.coordinates) || d.coordinates.length < LEAST[d.kind] || d.coordinates.length > MAX_VERTICES || !d.coordinates.every(isPoint)) return null;
  return { id: d.id, name: d.name.slice(0, 100), kind: d.kind, coordinates: d.coordinates, notes: typeof d.notes === 'string' ? d.notes.slice(0, 2000) : '', color: typeof d.color === 'string' && Object.hasOwn(LAYER_COLORS, d.color) ? (d.color as LayerColor) : 'series-2' };
}

export function readMapPreferences(x: unknown): MapPreferences {
  const r = record(x), layers = record(r.layers), view = record(r.view);
  return {
    view: isPoint(view.at) && typeof view.zoom === 'number' && view.zoom >= 0 && view.zoom <= 22 ? { at: view.at, zoom: view.zoom } : null,
    basemap: BASEMAPS.some((b) => b.id === r.basemap) ? (r.basemap as string) : INITIAL.basemap,
    basemapOpacity: unit(r.basemapOpacity, 1),
    layers: Object.fromEntries((Object.keys(LAYERS) as LayerId[]).map((id) => {
      const l = record(layers[id]);
      return [id, { visible: typeof l.visible === 'boolean' ? l.visible : INITIAL.layers[id].visible, opacity: unit(l.opacity, 1) }];
    })) as Record<LayerId, LayerState>,
    drawings: Array.isArray(r.drawings) ? r.drawings.slice(0, MAX_DRAWINGS).map(readDrawing).filter((d): d is Drawing => d !== null) : [],
  };
}

const store = createPersistentStore<MapPreferences>('riversight.map.v1', INITIAL, readMapPreferences);
export function useMapPreferences() {
  const prefs = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return {
    ...prefs,
    update: (change: Partial<MapPreferences>) => store.set((p) => ({ ...p, ...change })),
    setLayer: (id: LayerId, change: Partial<LayerState>) => store.set((p) => ({ ...p, layers: { ...p.layers, [id]: { ...p.layers[id], ...change } } })),
  };
}
export const savedView = () => store.getSnapshot().view;
export const saveView = (view: MapPlace | null) => store.set((p) => ({ ...p, view }));
export const allDrawings = () => store.getSnapshot().drawings;
