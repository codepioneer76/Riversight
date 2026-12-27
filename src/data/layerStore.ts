'use client';
import { useSyncExternalStore } from 'react';
import { createCollection } from '@/lib/collection';
import { checkGeoJSON, readGeoJSON } from '@/lib/geo/geojson';
import type { Crs } from '@/lib/geo/project';
import { newLayer, readLayer, type MapLayer } from '@/lib/geo/layers';

export const MAX_LAYERS = 20;
/** Map layers the user brought in, in drawing order: a later one lies on top. */
export const layerCollection = createCollection<MapLayer>('layer', readLayer, { max: MAX_LAYERS });
export const useLayers = () => useSyncExternalStore(layerCollection.subscribe, layerCollection.getSnapshot, layerCollection.getServerSnapshot);
const NOT_SAVED = 'This browser has no room to save the layer. It will be lost when you close the page.';

type Added = { ok: true; layer: MapLayer; warning: string | null } | { ok: false; error: string; needsCrs?: boolean };
/** Adds the contents of a GeoJSON file. Without a coordinate system, the one the file names is used, or longitude and latitude. */
export const importLayer = (text: string, name: string, crs?: Crs, about?: Parameters<typeof newLayer>[3]) => keep(readGeoJSON(text, crs), name, about);
/** Adds features that the program read from another kind of file, or worked out. */
export const addFeatures = (features: GeoJSON.Feature[], name: string, crs?: Crs, about?: Parameters<typeof newLayer>[3]) => keep(checkGeoJSON({ type: 'FeatureCollection', features }, crs), name, about);

async function keep(r: ReturnType<typeof readGeoJSON>, name: string, about?: Parameters<typeof newLayer>[3]): Promise<Added> {
  if (!r.ok) return r;
  await layerCollection.ready();
  if (layerCollection.getSnapshot().length >= MAX_LAYERS) return { ok: false, error: `You can keep up to ${MAX_LAYERS} layers. Remove one first.` };
  const layer = newLayer(name, r.data, r.points, about);
  return { ok: true, layer, warning: (await layerCollection.put(layer)) ? null : NOT_SAVED };
}
export async function changeLayer(id: string, change: Partial<Omit<MapLayer, 'id' | 'data' | 'points'>>): Promise<string | null> {
  const l = layerCollection.getSnapshot().find((x) => x.id === id);
  return !l || (await layerCollection.put({ ...l, ...change })) ? null : NOT_SAVED;
}
