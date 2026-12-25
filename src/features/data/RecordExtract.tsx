'use client';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import ToggleGroup from '@/components/ui/ToggleGroup';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { addDataset } from '@/data/datasetStore';
import { useRiverScenarios } from '@/data/scenarioStore';
import { useTelemetryFrame } from '@/hooks/useTelemetry';
import { SENSOR_METRICS } from '@/lib/constants';
import { newDataset } from '@/lib/datasets/dataset';
import { formatRecordTime } from '@/lib/formatters';
import { HOUR, recordFor } from '@/lib/simulation/record';

const COLUMN: Record<ThresholdMetric, string> = Object.fromEntries(SENSOR_METRICS.map((m) => [m.key, `${m.key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)}_${m.unit.replace('³', '3').replace('/', '_').replace('%', 'percent')}`])) as Record<ThresholdMetric, string>;

/** Turns part of the synthetic record into a dataset that every data tool can use. */
export default function RecordExtract({ onDone }: { onDone: (id: string, message: string) => void }) {
  const t = useTelemetryFrame();
  // While imported data is shown, the timeline of the record is kept aside.
  const { from, to } = t.mode === 'data' && t.otherSpan ? t.otherSpan : t, demo = t.allStations.filter((s) => !s.own);
  const scenarios = useRiverScenarios();
  const [stationId, setStationId] = useState('STN-001');
  const [metrics, setMetrics] = useState<ThresholdMetric[]>(['waterLevel', 'discharge', 'sedimentConcentration']);
  const [every, setEvery] = useState(1);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  const station = (demo.find((s) => s.id === stationId) ?? demo[0])!, has = SENSOR_METRICS.filter((m) => station.sensors.includes(m.key)), chosen = has.filter((m) => metrics.includes(m.key));
  const count = Math.floor((to - from) / HOUR / every) + 1;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = crypto.randomUUID(), title = name.trim() || `${station.name.replace(' Station', '')} record`;
    const rows = recordFor(station.id, t.shape).slice(Math.max(0, from) / HOUR, to / HOUR + 1).filter((_, i) => i % every === 0).map((r) => [r.timestamp, ...chosen.map((m) => r[m.key])]);
    const failed = await addDataset(newDataset({ id, name: title, kind: 'time-series', source: `Synthetic record, ${station.name}, scenario “${scenarios.find((s) => s.id === t.scenarioId)?.name ?? 'unknown'}”`, columns: ['time', ...chosen.map((m) => COLUMN[m.key])], rows, fields: chosen.map((m) => ({ metric: m.key, unit: m.unit })), nature: 'simulated', timeNote: 'Day numbers of the synthetic record' }));
    if (failed?.startsWith('You can keep')) return setProblem(failed);
    onDone(id, failed ?? `${title} saved: ${rows.length} rows of simulated data.`);
  };
  return (
    <form onSubmit={save} className="max-w-4xl space-y-4">
      <p className="type-body text-ink-2">Range: <strong className="font-semibold text-ink">{formatRecordTime(from)} to {formatRecordTime(to)}</strong>. Change it on the timeline of the 90-day record.</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <SelectField label="Station" value={station.id} onChange={(e) => setStationId(e.target.value)}>{demo.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SelectField>
        <SelectField label="Take" value={every} onChange={(e) => setEvery(Number(e.target.value))}><option value={1}>Every hour</option><option value={3}>Every 3 hours</option><option value={6}>Every 6 hours</option><option value={24}>Once a day</option></SelectField>
        <TextField label="Name, optional" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <ToggleGroup label="Measures" options={has.map((m) => ({ value: m.key, label: m.label }))} selected={metrics} onToggle={(m) => setMetrics((l) => (l.includes(m) ? l.filter((x) => x !== m) : [...l, m]))} />
      <Button type="submit" variant="primary" disabled={chosen.length === 0}>Save {count} rows as a dataset</Button>
      {problem && <p role="alert" className="type-body text-crit">{problem}</p>}
    </form>
  );
}
