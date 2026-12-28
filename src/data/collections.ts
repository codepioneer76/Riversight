import type { Collection } from '@/lib/collection';
import { datasetCollection } from './datasetStore';
import { extractionCollection } from './extractionStore';
import { layerCollection } from './layerStore';
import { modelCollection } from './modelStore';
import { runCollection, versionCollection } from './runStore';
import { versionCollection as datasetVersions } from './versionStore';

/** Everything kept in the browser's database. A backup, the storage table and "Delete everything" all go through this list. */
export const COLLECTIONS: Record<string, { label: string; store: Collection<{ id: string }> }> = {
  dataset: { label: 'Imported datasets', store: datasetCollection as unknown as Collection<{ id: string }> },
  'dataset-version': { label: 'Earlier versions of datasets', store: datasetVersions as unknown as Collection<{ id: string }> },
  layer: { label: 'Imported map layers', store: layerCollection as unknown as Collection<{ id: string }> },
  run: { label: 'Saved calculation runs', store: runCollection as unknown as Collection<{ id: string }> },
  'method-version': { label: 'Kept versions of methods', store: versionCollection as unknown as Collection<{ id: string }> },
  model: { label: 'Trained forecast models', store: modelCollection as unknown as Collection<{ id: string }> },
  extraction: { label: 'Comparisons of two readings', store: extractionCollection as unknown as Collection<{ id: string }> },
};
