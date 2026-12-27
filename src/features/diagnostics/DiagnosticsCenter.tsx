'use client';
import { useEffect, useState } from 'react';
import { Download, Play } from 'lucide-react';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import Status, { type Tone } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { siteConfig } from '@/config/siteConfig';
import { clearFaults, useFaults } from '@/data/errorLogStore';
import { downloadText } from '@/lib/download';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { CHECKS, INTEGRATIONS, runCheck, type CheckResult, type Outcome } from './checks';
import ServerFaults from './ServerFaults';

const OUTCOME: Record<Outcome, [Tone, string]> = { ok: ['ok', 'Working'], attention: ['warn', 'Limited'], failed: ['crit', 'Failed'] };
const GROUPS = [...new Set(CHECKS.map((c) => c.group))];
interface Run { results: Record<string, CheckResult>; at: string | null; busy: boolean }

export default function DiagnosticsCenter() {
  const faults = useFaults();
  const [run, setRun] = useState<Run>({ results: {}, at: null, busy: false });
  const start = async () => {
    setRun({ results: {}, at: null, busy: true });
    // One after another, so that each time is its own.
    for (const c of CHECKS) { const r = await runCheck(c); setRun((s) => ({ ...s, results: { ...s.results, [c.id]: r } })); }
    setRun((s) => ({ ...s, busy: false, at: new Date().toLocaleTimeString('en-IN') }));
  };
  // The checks run once when the workspace opens.
  useEffect(() => { const t = setTimeout(() => void start(), 0); return () => clearTimeout(t); }, []);
  const all = Object.values(run.results), count = (o: Outcome) => all.filter((r) => r.outcome === o).length;
  const save = () => downloadText('RIVERSIGHT diagnostics.json', JSON.stringify({ application: siteConfig.name, version: siteConfig.version, browser: navigator.userAgent, window: `${innerWidth} × ${innerHeight}`, faults, results: CHECKS.map((c) => ({ check: c.label, ...run.results[c.id] })), notConnected: INTEGRATIONS.map((i) => i.name) }, null, 2), 'application/json');

  return (
    <Workspace title="Integration and diagnostics" data={{ kind: 'none', text: 'Every line below is a test that ran in this browser, not a fixed label.' }}
      toolbar={<><Button variant="primary" disabled={run.busy} onClick={() => void start()}><Play size={15} aria-hidden />{run.busy ? `Checking, ${all.length} of ${CHECKS.length}` : 'Check again'}</Button><Button disabled={!run.at} onClick={save}><Download size={15} aria-hidden />Export results</Button></>}>
      <PaneGrid className="-m-4 lg:-m-5">
        <Pane title="Working now" note={run.at ? `Checked at ${run.at}: ${count('ok')} working, ${count('attention')} limited, ${count('failed')} failed` : 'Checking'} pad={false}>
          <Table inset caption="Checks" columns={[{ label: 'Check' }, { label: 'Result' }, { label: 'Time', numeric: true }, { label: 'Detail' }]}>
            {GROUPS.flatMap((g) => [
              <tr key={g} className="bg-chrome"><th scope="rowgroup" colSpan={4} className="type-metric px-4 py-1.5 text-left font-medium text-ink-2">{g}</th></tr>,
              ...CHECKS.filter((c) => c.group === g).map((c) => { const r = run.results[c.id]; return <tr key={c.id}><RowHead className="break-all py-2">{c.label}</RowHead><Cell className="py-2">{r ? <Status tone={OUTCOME[r.outcome][0]}>{OUTCOME[r.outcome][1]}</Status> : <span className="type-meta text-ink-2">Waiting</span>}</Cell><Cell numeric className="whitespace-nowrap py-2">{r?.ms !== undefined ? `${r.ms < 10 ? r.ms.toFixed(1) : r.ms.toFixed(0)} ms` : ''}</Cell><Cell className="py-2">{r?.detail}</Cell></tr>; }),
            ])}
          </Table>
        </Pane>
        <Pane title="Faults of the program" note="Noticed in this browser. They stay here unless you have them sent to your server below" pad={faults.length === 0} actions={faults.length > 0 && <Button className="h-8" onClick={() => clearFaults()}>Clear</Button>}>
          {faults.length === 0 ? <p className="type-body text-ink-2">None noticed since the list was last cleared.</p> : (
            <Table inset caption="Faults noticed in this browser" columns={[{ label: 'Last seen' }, { label: 'Page' }, { label: 'Message' }, { label: 'Times', numeric: true }, { label: 'Version' }]}>
              {faults.map((f) => <tr key={`${f.page}${f.message}${f.version}`}><RowHead className="whitespace-nowrap">{new Date(f.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</RowHead><Cell>{f.page}</Cell><Cell className="[overflow-wrap:anywhere]">{f.message}</Cell><Cell numeric>{f.times}</Cell><Cell>{f.version}</Cell></tr>)}
            </Table>)}
        </Pane>
        <ServerFaults />
        <Pane title="Not connected" note="RIVERSIGHT has no link to any of these. Nothing in the application pretends otherwise." pad={false}>
          <Table inset caption="Integrations that are not connected" columns={[{ label: 'System' }, { label: 'State' }, { label: 'What it is for' }, { label: 'What is needed to connect it' }]}>
            {INTEGRATIONS.map((i) => <tr key={i.name}><RowHead>{i.name}</RowHead><Cell><Status tone="unavailable">Not connected</Status></Cell><Cell>{i.purpose}</Cell><Cell>{i.needs}</Cell></tr>)}
          </Table>
        </Pane>
      </PaneGrid>
      <Inspector title="Summary" subtitle={`Version ${siteConfig.version}`}>
        <InspectorSection><PropertyList items={[['Working', count('ok')], ['Limited', count('attention')], ['Failed', count('failed')], ['Not connected', INTEGRATIONS.length]]} /></InspectorSection>
        <InspectorSection title="What a pass means"><p className="type-caption text-ink-2">A working route proves that the program answers, with simulated data. It says nothing about a river, a station or a sensor.</p></InspectorSection>
      </Inspector>
    </Workspace>
  );
}
