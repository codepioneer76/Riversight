'use client';
import { useSyncExternalStore } from 'react';
import { DEFAULTS, FORECAST_METHODS, type ForecastConfig } from '@/lib/analysis/forecast';
import { MODEL_LIMITS } from '@/lib/analysis/regression';
import { createPersistentStore } from '@/lib/persistentStore';

/** `every`: how the series is made even before forecasting. `split`: share of the range used to choose constants. */
export interface ForecastSetup { view: 'methods' | 'models'; method: string; every: 'reading' | 'hour' | 'day'; split: number; tuned: boolean; config: ForecastConfig; /** Values of each input that a trained model reads. */ lags: number }
const INITIAL: ForecastSetup = { view: 'methods', method: 'holt', every: 'reading', split: 0.6, tuned: false, config: DEFAULTS, lags: 12 };
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && v >= lo && v <= hi ? v : d);
const rec = (v: unknown) => (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;

const store = createPersistentStore<ForecastSetup>('riversight.forecast.v1', INITIAL, (x) => {
  const r = rec(x), c = rec(r.config), h = rec(c.holt);
  return {
    view: r.view === 'models' ? 'models' : 'methods', lags: Math.round(num(r.lags, 1, MODEL_LIMITS.lags, INITIAL.lags)),
    method: FORECAST_METHODS.find((m) => m.id === r.method)?.id ?? INITIAL.method, every: r.every === 'hour' || r.every === 'day' ? r.every : 'reading', split: num(r.split, 0.3, 0.8, INITIAL.split), tuned: r.tuned === true,
    config: { window: Math.round(num(c.window, 12, 400, DEFAULTS.window)), horizon: Math.round(num(c.horizon, 1, 120, DEFAULTS.horizon)), order: Math.round(num(c.order, 1, 6, DEFAULTS.order)), season: Math.round(num(c.season, 2, 400, DEFAULTS.season)),
      holt: { level: num(h.level, 0.05, 1, DEFAULTS.holt.level), trend: num(h.trend, 0, 1, DEFAULTS.holt.trend), damping: num(h.damping, 0.5, 1, DEFAULTS.holt.damping) } },
  };
});
export function useForecastSetup() {
  const s = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return { ...s, change: (c: Partial<ForecastSetup>) => store.set((p) => ({ ...p, ...c })), configure: (c: Partial<ForecastConfig>) => store.set((p) => ({ ...p, config: { ...p.config, ...c } })), restore: () => store.set(INITIAL) };
}
