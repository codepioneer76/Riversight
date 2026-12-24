'use client';
import { useState } from 'react';
import Loading from '@/components/brand/Loading';
import Button from '@/components/ui/Button';
import Panel from '@/components/ui/Panel';
import { ProvenanceNote } from '@/components/ui/Provenance';
import Status, { type Tone } from '@/components/ui/Status';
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
    <div className="space-y-5">
      <ProvenanceNote kind="simulated">These alerts are fixed samples, not derived from readings. Acknowledgements last until you leave this page.</ProvenanceNote>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ToggleGroup label="Filter by severity" options={options} selected={[filter]} onToggle={setFilter} />
        <p className="type-meta text-ink-2" aria-live="polite">{stats.unacknowledged} unacknowledged, {stats.resolved} resolved</p>
      </div>
      <Panel flush><ul className="divide-y divide-line">{visible.map((a) => <AlertRow key={a.id} alert={a} onAcknowledge={acknowledge} />)}</ul></Panel>
    </div>
  );
}

function AlertRow({ alert: a, onAcknowledge }: { alert: Alert; onAcknowledge: (id: string) => void }) {
  const [tone, label] = SEVERITY[a.severity];
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 gap-y-1 px-5 py-3.5 md:grid-cols-[6rem_minmax(0,1fr)_11rem_5rem_8.5rem] md:items-center">
      <Status tone={tone} className="col-span-2 md:col-span-1">{label}</Status>
      <div className="col-span-2 md:col-span-1">
        <h2 className="type-panel text-ink">{a.title}</h2>
        <p className="type-body text-ink-2">
          {a.message}{a.value !== null && ` Value ${a.value}\u00a0${a.unit}${a.threshold !== null ? `, limit\u00a0${a.threshold}\u00a0${a.unit}` : ''}.`}
        </p>
      </div>
      <span className="type-meta text-ink-2">{a.stationName}</span>
      <span className="type-meta text-right text-ink-muted md:text-left">{formatRelativeTime(a.timestamp)}</span>
      <div className="col-span-2 mt-1.5 md:col-span-1 md:mt-0 md:text-right">
        {a.resolved ? <Status tone="ok">Resolved</Status> : a.acknowledged ? <Status tone="info">Acknowledged</Status> : (
          <Button onClick={() => onAcknowledge(a.id)}>Acknowledge<span className="sr-only"> {a.title}</span></Button>
        )}
      </div>
    </li>
  );
}
