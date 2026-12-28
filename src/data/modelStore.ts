'use client';
import { useSyncExternalStore } from 'react';
import { readModel, type TrainedModel } from '@/lib/analysis/models';
import { createCollection } from '@/lib/collection';

export const MAX_MODELS = 60;
/** The register of trained models. A model is never changed after training; only its name and note can be. */
export const modelCollection = createCollection<TrainedModel>('model', readModel, { max: MAX_MODELS, sort: (a, b) => b.createdAt.localeCompare(a.createdAt) });
export const useModels = () => useSyncExternalStore(modelCollection.subscribe, modelCollection.getSnapshot, modelCollection.getServerSnapshot);
