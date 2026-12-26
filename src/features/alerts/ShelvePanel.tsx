'use client';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { returnShelf, shelve, useAlertLog } from '@/data/alertLogStore';
import { findStation } from '@/data/stationStore';
import { shelfScope } from '@/hooks/telemetryStore';
import { useTelemetryState } from '@/hooks/useTelemetry';
import { SHELF_LIMITS } from '@/lib/events/shelf';
import { SENSOR_METRICS } from '@/lib/constants';
import { DAY, HOUR } from '@/lib/simulation/record';
import { formatMoment } from '@/lib/timeAxis';

const PERIODS = [['1', '1 hour', HOUR], ['6', '6 hours', 6 * HOUR], ['24', '1 day', DAY], ['72', '3 days', 3 * DAY], ['168', '7 days', 7 * DAY]] as const;
const label = (stationId: string, metric: ThresholdMetric) => `${findStation(stationId)?.name ?? stationId}, ${SENSOR_METRICS.find((m) => m.key === metric)!.label.toLowerCase()}`;

/** Sets one measure at one station aside for a while. The events stay in the log, in exports and in the station's state. */
export default function ShelvePanel({ stationId, metric }: { stationId: string; metric: ThresholdMetric }) {
  const { mode, archive, cursor, stations } = useTelemetryState(), { shelves } = useAlertLog(), scope = shelfScope(mode, archive);
  const [chosen, setChosen] = useState<{ stationId?: string; metric?: ThresholdMetric }>({}), [period, setPeriod] = useState('24'), [reason, setReason] = useState(''), [message, setMessage] = useState(''), [seen, setSeen] = useState(() => (mode === 'live' ? Date.now() : cursor));
  const where = stations.find((s) => s.id === (chosen.stationId ?? stationId)) ?? stations[0], what = chosen.metric ?? metric, time = () => (mode === 'live' ? Date.now() : cursor), now = mode === 'live' ? seen : cursor;
  const here = shelves.filter((s) => s.scope === scope), active = here.filter((s) => s.from <= now && s.until > now), other = here.length - active.length;
  return (
    <Pane title="Shelve a measure" note={active.length ? `${active.length} on the shelf now` : undefined}>
      <form className="grid grid-cols-1 gap-3" onSubmit={(e) => { e.preventDefault(); const from = time(); setSeen(from); if (!where || !reason.trim()) return; const ok = shelve({ scope, stationId: where.id, metric: what, from, until: from + PERIODS.find((p) => p[0] === period)![2], reason: reason.trim() }, label(where.id, what)); setMessage(ok ? '' : 'There is no room on the shelf. Return something first.'); if (ok) setReason(''); }}>
        <SelectField label="Station to shelve" value={where?.id ?? ''} onChange={(e) => setChosen({ ...chosen, stationId: e.target.value })}>{stations.filter((s) => s.status === 'active').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SelectField>
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="Measure to shelve" value={what} onChange={(e) => setChosen({ ...chosen, metric: e.target.value as ThresholdMetric })}>{SENSOR_METRICS.map((m) => <option key={m.key} value={m.key}>{m.shortLabel}</option>)}</SelectField>
          <SelectField label="For" value={period} onChange={(e) => setPeriod(e.target.value)}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</SelectField>
        </div>
        <TextField label="Reason" maxLength={SHELF_LIMITS.reason} value={reason} placeholder="For example, sensor under repair" onChange={(e) => setReason(e.target.value)} />
        <Button type="submit" className="justify-self-start" disabled={!reason.trim() || !where}>Shelve</Button>
        {message && <p role="alert" className="type-caption text-crit">{message}</p>}
      </form>
      {active.length > 0 && <ul className="mt-4 divide-y divide-line border-t border-line">{active.map((s) => <li key={s.id} className="flex items-start justify-between gap-3 py-2"><div><p className="type-td text-ink">{label(s.stationId, s.metric)}</p><p className="type-caption text-ink-2">Until {formatMoment(s.until)}. {s.reason}{s.by && ` (${s.by})`}</p></div><Button className="h-8 shrink-0" onClick={() => { const at = time(); setSeen(at); returnShelf(s.id, at, label(s.stationId, s.metric)); }}>Return now</Button></li>)}</ul>}
      <p className="type-caption mt-3 text-ink-2">{other > 0 && `${other} other shelf period${other === 1 ? '' : 's'} at other times. `}Shelved events are not counted as open. They stay in the log and in exports, and the station still shows its state. Periods follow the clock of these readings.</p>
    </Pane>
  );
}
