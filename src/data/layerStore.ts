'use client';
import { useSyncExternalStore } from 'react';
import { createCollection } from '@/lib/collection';
import { readGeoJSON } from '@/lib/geo/geojson';
import { newLayer, readLayer, type MapLayer } from '@/lib/geo/layers';

export const MAX_LAYERS = 20;
/** Map layers the user brought in, in drawing order: a later one lies on top. */
export const layerCollection = createCollection<MapLayer>('layer', readLayer, { max: MAX_LAYERS });
export const useLayers = () => useSyncExternalStore(layerCollection.subscribe, layerCollection.getSnapshot, layerCollection.getServerSnapshot);
const NOT_SAVED = 'This browser has no room to save the layer. It will be lost when you close the page.';

export async function importLayer(text: string, name: string): Promise<{ ok: true; layer: MapLayer; warning: string | null } | { ok: false; error: string }> {
  await layerCollection.ready();
  if (layerCollection.getSnapshot().length >= MAX_LAYERS) return { ok: false, error: `You can keep up to ${MAX_LAYERS} layers. Remove one first.` };
  const r = readGeoJSON(text);
  if (!r.ok) return { ok: false, error: r.error };
  const layer = newLayer(name, r.data, r.points);
  return { ok: true, layer, warning: (await layerCollection.put(layer)) ? null : NOT_SAVED };
}
export async function changeLayer(id: string, change: Partial<Omit<MapLayer, 'id' | 'data' | 'points'>>): Promise<string | null> {
  const l = layerCollection.getSnapshot().find((x) => x.id === id);
  return !l || (await layerCollection.put({ ...l, ...change })) ? null : NOT_SAVED;
}
