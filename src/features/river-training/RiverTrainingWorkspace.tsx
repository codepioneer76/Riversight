'use client';
import { useState, useSyncExternalStore } from 'react';
import Loading from '@/components/brand/Loading';
import Panel from '@/components/ui/Panel';
import { ProvenanceNote } from '@/components/ui/Provenance';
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
  return useHydrated() ? <Workspace /> : <Loading label="Loading scenarios" />;
}

function Workspace() {
  const { scenarios, activeId, problem } = useSyncExternalStore(scenarioStore.subscribe, scenarioStore.getSnapshot, scenarioStore.getServerSnapshot);
  const [tab, setTab] = useState('data');
  const scenario = scenarios.find((s) => s.id === activeId) ?? null;
  const needScenario = <p className="type-body text-ink-2">Create a scenario above to start.</p>;

  return (
    <div className="space-y-5">
      {method.status === 'awaiting-reference' && (
        <ProvenanceNote kind="unverified">
          Awaiting the reference methodology. No design can be calculated yet. You
          can record site data with its sources, and check that the calculation engine works. No equations or
          coefficients have been assumed.
        </ProvenanceNote>
      )}
      {problem && <p role="alert" className="type-warning text-crit">{problem}</p>}
      <ScenarioBar scenarios={scenarios} active={scenario} />
      <Panel flush>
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
      </Panel>
    </div>
  );
}
