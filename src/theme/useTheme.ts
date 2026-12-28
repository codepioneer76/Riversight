'use client';
import { useSyncExternalStore } from 'react';
import { themeStore } from './themeStore';

/** Most components need only CSS tokens. Use this where a theme changes something CSS cannot, such as map tiles. */
export function useTheme() {
  const state = useSyncExternalStore(themeStore.subscribe, themeStore.getSnapshot, themeStore.getServerSnapshot);
  return { ...state, setPreference: themeStore.setPreference };
}
