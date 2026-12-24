'use client';
import { useSyncExternalStore } from 'react';

const never = () => () => {};

/** False during server rendering and the first client render, then true. Use it for time-dependent output. */
export function useHydrated(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}
