'use client';
import { useState, useSyncExternalStore } from 'react';
import Loading from '@/components/brand/Loading';
import Panel from '@/components/ui/Panel';
import Tabs from '@/components/ui/Tabs';
import Workspace from '@/workspace/Workspace';
import { useHydrated } from '@/hooks/useHydrated';
import { REFERENCE_CASES, RIVER_TRAINING_METHODOLOGY as method, runCalculation, verifyCase } from '@/lib/river-training';
import ComparePanel from './ComparePanel';
import EngineCheck from './EngineCheck';
import MethodPanel from './MethodPanel';
import Readiness from './Readiness';
import ReportPanel from './ReportPanel';
import ScenarioBar from './ScenarioBar';
import SiteDataPanel from './SiteDataPanel';
import SpurSketch from './SpurSketch';
import TraceTable from './TraceTable';
import VerificationTable from './VerificationTable';
import { scenarioStore } from './scenarioStore';

const result = runCalculation(method, {});
const verification = REFERENCE_CASES.map((c) => verifyCase(method, c));

export default function RiverTrainingWorkspace() {
  // Scenarios live in browser storage, which the server cannot see.
  const ready = useHydrated();
  return (
    <Workspace title="River training works laboratory" data={{ kind: 'unverified', text: 'Design calculations are blocked until the reference methodology is supplied.' }}>
      <div className="-m-4 lg:-m-5"><Readiness /><div className="p-4 lg:p-5">{ready ? <Laboratory /> : <Loading label="Loading scenarios" />}</div></div>
    </Workspace>
  );
}

function Laboratory() {
  const { scenarios, activeId, problem } = useSyncExternalStore(scenarioStore.subscribe, scenarioStore.getSnapshot, scenarioStore.getServerSnapshot);
  const [tab, setTab] = useState(activeId ? 'data' : 'layout');
  const scenario = scenarios.find((s) => s.id === activeId) ?? null;
  const needScenario = <p className="type-body text-ink-2">Create a scenario above to start.</p>;

  return (
    <div className="space-y-5">
      {problem && <p role="alert" className="type-warning text-crit">{problem}</p>}
      <ScenarioBar scenarios={scenarios} active={scenario} />
      <Panel flush>
        <Tabs
          label="River training workspace" active={tab} onChange={setTab}
          tabs={[
            { id: 'data', label: 'Site data', content: scenario ? <SiteDataPanel key={scenario.id} scenario={scenario} /> : needScenario },
            { id: 'layout', label: 'Layout sketch', content: <SpurSketch /> },
            { id: 'compare', label: 'Compare', content: scenario ? <ComparePanel scenarios={scenarios} active={scenario} /> : needScenario },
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
