'use client';
import { useRiverScenarios } from '@/data/scenarioStore';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useTelemetryState } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { CONDITIONS, isCondition, type ConditionId } from '@/lib/simulation/conditions';

const SELECT = 'type-meta h-9 max-w-44 rounded-control border border-line-strong/60 bg-canvas px-2 text-ink';

/** The condition of the live feed, or the scenario of the record. Imported data has neither. In the top bar, and in the menu on a phone. */
export default function SourceSelect({ className }: { className?: string }) {
  const { condition, mode, scenarioId } = useTelemetryState(), scenarios = useRiverScenarios();
  if (mode === 'data') return null;
  if (mode === 'live') return (
    <select aria-label="Simulated condition" title="Simulated condition" value={condition.to} onChange={(e) => { if (isCondition(e.target.value)) telemetryStore.setCondition(e.target.value); }} className={cn(SELECT, className)}>
      {(Object.keys(CONDITIONS) as ConditionId[]).map((c) => <option key={c} value={c}>{CONDITIONS[c].label}</option>)}
    </select>
  );
  return (
    <select aria-label="Scenario" title="Scenario applied to the record" value={scenarioId} onChange={(e) => { const r = scenarios.find((x) => x.id === e.target.value); if (r) telemetryStore.setScenario(r.id, r.shape); }} className={cn(SELECT, className)}>
      {!scenarios.some((r) => r.id === scenarioId) && <option value={scenarioId}>Unsaved scenario</option>}
      {scenarios.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
    </select>
  );
}
