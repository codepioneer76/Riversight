'use client';
import { useState, useSyncExternalStore } from 'react';
import GlassCard from '@/components/ui/GlassCard';
import Notice from '@/components/ui/Notice';
import Tabs from '@/components/ui/Tabs';
import { useHydrated } from '@/hooks/useHydrated';
import { REFERENCE_CASES, RIVER_TRAINING_METHODOLOGY as method, runCalculation, verifyCase } from '@/lib/river-training';
import EngineCheck from './EngineCheck';
import MethodPanel from './MethodPanel';
import ReportPanel from './ReportPanel';
import ScenarioBar from './ScenarioBar';
import SiteDataPanel from './SiteDataPanel';
import TraceTable from './TraceTable';
import VerificationTable from './VerificationTable';
import { scenarioStore } from './scenarioStore';

const result = runCalculation(method, {});
const verification = REFERENCE_CASES.map((c) => verifyCase(method, c));

export default function RiverTrainingWorkspace() {
  // Scenarios live in browser storage, which the server cannot see.
  return useHydrated() ? <Workspace /> : <div className="h-96" aria-busy="true" />;
}

function Workspace() {
  const { scenarios, activeId, problem } = useSyncExternalStore(scenarioStore.subscribe, scenarioStore.getSnapshot, scenarioStore.getServerSnapshot);
  const [tab, setTab] = useState('data');
  const scenario = scenarios.find((s) => s.id === activeId) ?? null;
  const needScenario = <p className="text-text-secondary">Create a scenario above to start.</p>;

  return (
    <div className="space-y-6">
      {method.status === 'awaiting-reference' && (
        <Notice>
          <strong className="text-text-primary">Awaiting the reference methodology.</strong> No design can be calculated yet. You
          can record site data with its sources, and check that the calculation engine works. No equations or
          coefficients have been assumed.
        </Notice>
      )}
      {problem && <p role="alert" className="text-sm text-red-300">{problem}</p>}
      <ScenarioBar scenarios={scenarios} active={scenario} />
      <GlassCard padding="lg" hover={false} animate={false}>
        <Tabs
          label="River training workspace" active={tab} onChange={setTab}
          tabs={[
            { id: 'data', label: 'Site data', content: scenario ? <SiteDataPanel key={scenario.id} scenario={scenario} /> : needScenario },
            { id: 'method', label: 'Method', content: <MethodPanel method={method} /> },
            { id: 'calculation', label: 'Calculation', content: <TraceTable result={result} /> },
            { id: 'verification', label: 'Verification', content: <VerificationTable reports={verification} /> },
            { id: 'report', label: 'Report', content: scenario ? <ReportPanel scenario={scenario} method={method} result={result} verification={verification} /> : needScenario },
            { id: 'engine', label: 'Engine check', content: <EngineCheck /> },
          ]}
        />
      </GlassCard>
    </div>
  );
}
