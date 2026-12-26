'use client';
import { useState } from 'react';
import Loading from '@/components/brand/Loading';
import Button from '@/components/ui/Button';
import Pane, { PaneGrid } from '@/components/ui/Pane';
import { ProvenanceNote } from '@/components/ui/Provenance';
import Status, { type Tone } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { getSampleAlerts, summariseAlerts } from '@/data/mockAlerts';
import { useHydrated } from '@/hooks/useHydrated';
import { formatRelativeTime } from '@/lib/formatters';
import type { Alert, AlertSeverity } from '@/types/alert';

const SEVERITY: Record<AlertSeverity, [Tone, string]> = { critical: ['crit', 'Critical'], warning: ['warn', 'Warning'], info: ['info', 'Info'] };
type Filter = 'all' | AlertSeverity;

export default function AlertCenter() {
  // Alert ages depend on the current time, so they are rendered in the browser only.
  return useHydrated() ? <AlertList /> : <Loading label="Loading alerts" />;
}

function AlertList() {
  const [alerts, setAlerts] = useState<Alert[]>(() => getSampleAlerts(Date.now()));
  const [filter, setFilter] = useState<Filter>('all');
  const stats = summariseAlerts(alerts);
  const visible = alerts.filter((a) => filter === 'all' || a.severity === filter);
  const acknowledge = (id: string) => setAlerts((list) => list.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)));
  const options: Array<{ value: Filter; label: string }> = [
    { value: 'all', label: `All ${stats.total}` }, { value: 'critical', label: `Critical ${stats.critical}` },
    { value: 'warning', label: `Warning ${stats.warning}` }, { value: 'info', label: `Info ${stats.info}` },
  ];

  return (
    <PaneGrid className="flex-1 overflow-y-auto">
      <Pane title="Sample alerts" note={<span aria-live="polite">{stats.unacknowledged} unacknowledged, {stats.resolved} resolved</span>} pad={false} actions={<ToggleGroup label="Filter by severity" options={options} selected={[filter]} onToggle={setFilter} />}>
        <div className="border-b border-line px-4 py-2.5"><ProvenanceNote kind="simulated">Carried over from the first version. They are fixed samples, not derived from readings, and an acknowledgement lasts until you leave this page.</ProvenanceNote></div>
        <Table inset caption="Sample alerts" columns={[{ label: 'Severity' }, { label: 'Alert' }, { label: 'Station' }, { label: 'When' }, { label: 'State' }]}>
          {visible.map((a) => { const [tone, label] = SEVERITY[a.severity]; return (
            <tr key={a.id}>
              <RowHead><Status tone={tone}>{label}</Status></RowHead>
              <Cell><span className="block font-medium text-ink">{a.title}</span>{a.message}{a.value !== null && ` Value ${a.value}\u00a0${a.unit}${a.threshold !== null ? `, limit\u00a0${a.threshold}\u00a0${a.unit}` : ''}.`}</Cell>
              <Cell>{a.stationName}</Cell><Cell className="whitespace-nowrap">{formatRelativeTime(a.timestamp)}</Cell>
              <Cell>{a.resolved ? <Status tone="ok">Resolved</Status> : a.acknowledged ? <Status tone="info">Acknowledged</Status> : <Button className="h-8" onClick={() => acknowledge(a.id)}>Acknowledge<span className="sr-only"> {a.title}</span></Button>}</Cell>
            </tr>); })}
        </Table>
      </Pane>
    </PaneGrid>
  );
}
