'use client';
import { useSyncExternalStore } from 'react';
import { createCollection } from '@/lib/collection';
import { readExtraction, type Extraction } from '@/lib/river-training';

export const MAX_EXTRACTIONS = 20;
/** Comparisons of two readings of a reference, with every decision made. */
export const extractionCollection = createCollection<Extraction>('extraction', readExtraction, { max: MAX_EXTRACTIONS });
export const useExtractions = () => useSyncExternalStore(extractionCollection.subscribe, extractionCollection.getSnapshot, extractionCollection.getServerSnapshot);
export const changeExtraction = (x: Extraction, change: Partial<Extraction>) => extractionCollection.put({ ...x, ...change, updatedAt: new Date().toISOString() });
