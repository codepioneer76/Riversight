'use client';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { useForecastSetup } from '@/data/forecastStore';

export const PICK = 'type-td max-w-52 h-9 rounded-control border border-line-strong bg-canvas px-2 text-ink';
export function ViewSwitch() {
  const { view, change } = useForecastSetup();
  return <ToggleGroup label="Kind of forecast" options={[{ value: 'methods', label: 'Simple methods' }, { value: 'models', label: 'Trained models' }]} selected={[view]} onToggle={(v) => change({ view: v })} />;
}
