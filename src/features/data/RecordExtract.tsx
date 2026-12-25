'use client';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import ToggleGroup from '@/components/ui/ToggleGroup';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { MAX_DATASETS, addDataset, allDatasets } from '@/data/datasetStore';
import { useRiverScenarios } from '@/data/scenarioStore';
import { useTelemetryState } from '@/hooks/useTelemetry';
import { SENSOR_METRICS } from '@/lib/constants';
import { formatRecordTime } from '@/lib/formatters';
import { HOUR, recordFor } from '@/lib/simulation/record';

const COLUMN: Record<ThresholdMetric, string> = Object.fromEntries(SENSOR_METRICS.map((m) => [m.key, `${m.key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)}_${m.unit.replace('³', '3').replace('/', '_').replace('%', 'percent')}`])) as Record<ThresholdMetric, string>;

/** Turns part of the synthetic record into a dataset that every data tool can use. */
export default function RecordExtract({ onDone }: { onDone: (id: string, message: string) => void }) {
  const t = useTelemetryState();
  const scenarios = useRiverScenarios();
  const [stationId, setStationId] = useState('STN-001');
  const [metrics, setMetrics] = useState<ThresholdMetric[]>(['waterLevel', 'discharge', 'sedimentConcentration']);
  const [every, setEvery] = useState(1);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  const station = t.stations.find((s) => s.id === stationId)!, has = SENSOR_METRICS.filter((m) => station.sensors.includes(m.key)), chosen = has.filter((m) => metrics.includes(m.key));
  const count = Math.floor((t.to - t.from) / HOUR / every) + 1;
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (allDatasets().length >= MAX_DATASETS) return setProblem(`You can keep up to ${MAX_DATASETS} datasets. Remove one first.`);
    const id = crypto.randomUUID(), title = name.trim() || `${station.name.replace(' Station', '')} record`;
    const rows = recordFor(stationId, t.shape).slice(t.from / HOUR, t.to / HOUR + 1).filter((_, i) => i % every === 0).map((r) => [r.timestamp, ...chosen.map((m) => r[m.key])]);
    const failed = addDataset({ id, name: title, kind: 'time-series', source: `Synthetic record, ${station.name}, scenario “${scenarios.find((s) => s.id === t.scenarioId)?.name ?? 'unknown'}”`, columns: ['time', ...chosen.map((m) => COLUMN[m.key])], rows, importedAt: new Date().toISOString() });
    onDone(id, failed ?? `${title} saved: ${rows.length} rows of simulated data.`);
  };
  return (
    <form onSubmit={save} className="max-w-4xl space-y-4">
      <p className="type-body text-ink-2">Range: <strong className="font-semibold text-ink">{formatRecordTime(t.from)} to {formatRecordTime(t.to)}</strong>. Change it on the timeline of the 90-day record.</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <SelectField label="Station" value={stationId} onChange={(e) => setStationId(e.target.value)}>{t.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SelectField>
        <SelectField label="Take" value={every} onChange={(e) => setEvery(Number(e.target.value))}><option value={1}>Every hour</option><option value={3}>Every 3 hours</option><option value={6}>Every 6 hours</option><option value={24}>Once a day</option></SelectField>
        <TextField label="Name, optional" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <ToggleGroup label="Measures" options={has.map((m) => ({ value: m.key, label: m.label }))} selected={metrics} onToggle={(m) => setMetrics((l) => (l.includes(m) ? l.filter((x) => x !== m) : [...l, m]))} />
      <Button type="submit" variant="primary" disabled={chosen.length === 0}>Save {count} rows as a dataset</Button>
      {problem && <p role="alert" className="type-body text-crit">{problem}</p>}
    </form>
  );
}
