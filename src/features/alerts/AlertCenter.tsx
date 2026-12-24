'use client';
import { useState } from 'react';
import { AlertTriangle, Bell, CheckCircle, ShieldAlert } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import Notice from '@/components/ui/Notice';
import { getSampleAlerts, summariseAlerts } from '@/data/mockAlerts';
import { useHydrated } from '@/hooks/useHydrated';
import { cn } from '@/lib/cn';
import { formatRelativeTime } from '@/lib/formatters';
import type { Alert, AlertSeverity } from '@/types/alert';

const SEVERITY: Record<AlertSeverity, { label: string; color: string; border: string; icon: React.ElementType }> = {
  critical: { label: 'Critical', color: '#f87171', border: 'border-red-500/30', icon: ShieldAlert },
  warning: { label: 'Warning', color: '#fbbf24', border: 'border-amber-500/30', icon: AlertTriangle },
  info: { label: 'Info', color: '#60a5fa', border: 'border-blue-500/30', icon: Bell },
};
const FILTERS = ['all', 'critical', 'warning', 'info'] as const;

export default function AlertCenter() {
  // Alert ages depend on the current time, so they are rendered in the browser only.
  return useHydrated() ? <AlertList /> : <div className="h-96" aria-busy="true" />;
}

function AlertList() {
  const [alerts, setAlerts] = useState<Alert[]>(() => getSampleAlerts(Date.now()));
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const stats = summariseAlerts(alerts);
  const visible = alerts.filter((a) => filter === 'all' || a.severity === filter);
  const counts = { all: stats.total, critical: stats.critical, warning: stats.warning, info: stats.info };
  const acknowledge = (id: string) => setAlerts((list) => list.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)));

  return (
    <div className="space-y-5">
      <Notice>These alerts are fixed samples, not derived from readings. Acknowledgements last until you leave this page.</Notice>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div role="group" aria-label="Filter by severity" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
              className={cn('h-10 px-4 rounded-lg border text-sm', filter === f ? 'border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan' : 'border-border-glass text-text-secondary hover:text-text-primary')}>
              {f === 'all' ? 'All' : SEVERITY[f].label} <span className="font-mono">{counts[f]}</span>
            </button>
          ))}
        </div>
        <p className="text-sm text-text-secondary" aria-live="polite">{stats.unacknowledged} unacknowledged, {stats.resolved} resolved</p>
      </div>
      <ul className="space-y-3">{visible.map((a) => <AlertRow key={a.id} alert={a} onAcknowledge={acknowledge} />)}</ul>
    </div>
  );
}

function AlertRow({ alert, onAcknowledge }: { alert: Alert; onAcknowledge: (id: string) => void }) {
  const s = SEVERITY[alert.severity];
  const Icon = s.icon;
  return (
    <li>
      <GlassCard padding="sm" hover={false} animate={false} className={s.border}>
        <div className="flex flex-wrap sm:flex-nowrap items-start gap-x-4 gap-y-3">
          <Icon size={18} className="mt-0.5 shrink-0" style={{ color: s.color }} aria-label={s.label} />
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold text-text-primary">{alert.title}</h2>
            <p className="text-sm text-text-secondary mt-0.5">{alert.message}</p>
            <p className="flex flex-wrap gap-x-4 mt-2 text-xs text-text-tertiary">
              <span>{alert.stationName}</span>
              <span>{formatRelativeTime(alert.timestamp)}</span>
              {alert.value !== null && <span>Value {alert.value} {alert.unit}{alert.threshold !== null && `, demo limit ${alert.threshold} ${alert.unit}`}</span>}
            </p>
          </div>
          {alert.resolved ? <State text="Resolved" /> : alert.acknowledged ? <State text="Acknowledged" /> : (
            <button type="button" onClick={() => onAcknowledge(alert.id)} className="shrink-0 h-9 px-3 rounded-lg border border-border-glass text-sm text-text-primary hover:bg-white/[0.06]">
              Acknowledge<span className="sr-only"> {alert.title}</span>
            </button>
          )}
        </div>
      </GlassCard>
    </li>
  );
}

function State({ text }: { text: string }) {
  return <span className="shrink-0 flex items-center gap-1.5 text-sm text-emerald-400"><CheckCircle size={14} aria-hidden />{text}</span>;
}
