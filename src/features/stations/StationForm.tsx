'use client';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import Pane from '@/components/ui/Pane';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { STATION_LIMITS, STATION_TYPES, STATUSES, changeDemo, checkStation, saveStation, type UserStatus } from '@/data/stationStore';
import { SENSOR_METRICS } from '@/lib/constants';
import type { Station, StationType } from '@/types/station';

const NEW = { name: '', code: '', latitude: '', longitude: '', riverName: '', type: 'primary' as StationType, status: 'active' as UserStatus, elevation: '', description: '', basis: '', sensors: [] as ThresholdMetric[] };
const number = (s: string) => (s.trim() === '' ? NaN : Number(s.replace('−', '-')));

/** Creates a station or edits one. A demonstration station keeps its sensors and its invented elevation. */
export default function StationForm({ station, others, at, onDone, onCancel }: { station: Station | null; others: Station[]; at?: { latitude: number; longitude: number }; onDone: (id: string, message: string) => void; onCancel: () => void }) {
  const [f, setF] = useState(() => (station ? { ...NEW, ...station, status: station.status as UserStatus, latitude: String(station.latitude), longitude: String(station.longitude), elevation: station.elevation === null ? '' : String(station.elevation), basis: station.basis ?? '', sensors: [...station.sensors] } : { ...NEW, latitude: at ? at.latitude.toFixed(6) : '', longitude: at ? at.longitude.toFixed(6) : '' }));
  const [tried, setTried] = useState(false);
  const demo = station !== null && !station.own;
  const details = { name: f.name.trim(), code: f.code.trim().toUpperCase(), latitude: number(f.latitude), longitude: number(f.longitude), riverName: f.riverName.trim(), type: f.type, elevation: f.elevation.trim() === '' ? null : number(f.elevation), description: f.description.trim(), basis: f.basis.trim() };
  const errors = checkStation({ ...details, sensors: f.sensors }, others), wrong = tried ? errors : {};
  const full = !station && others.filter((s) => s.own).length >= STATION_LIMITS.own;
  const set = (c: Partial<typeof f>) => setF({ ...f, ...c });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length || full) return;
    if (demo) {
      changeDemo(station.id, { edit: { name: details.name, code: details.code, latitude: details.latitude, longitude: details.longitude, riverName: details.riverName, description: details.description } });
      return onDone(station.id, `${details.name} changed. Its readings are still simulated.`);
    }
    const id = station?.id ?? `own-${crypto.randomUUID()}`;
    saveStation({ id, ...details, status: f.status, sensors: SENSOR_METRICS.map((m) => m.key).filter((m) => f.sensors.includes(m)), installDate: station?.installDate ?? new Date().toISOString().slice(0, 10), own: true });
    onDone(id, station ? `${details.name} saved.` : `${details.name} added. It has no readings until you link a dataset to it.`);
  };

  return (
    <Pane title={station ? `Edit ${station.name}` : 'New station'}>
      <form onSubmit={submit} noValidate className="max-w-4xl space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <TextField label="Name" maxLength={STATION_LIMITS.name} value={f.name} onChange={(e) => set({ name: e.target.value })} error={wrong.name} />
          <TextField label="Code" maxLength={STATION_LIMITS.code} placeholder="GNG-01" value={f.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} error={wrong.code} />
          <TextField label="River" maxLength={STATION_LIMITS.river} value={f.riverName} onChange={(e) => set({ riverName: e.target.value })} />
          <TextField label="Latitude, decimal degrees" inputMode="decimal" value={f.latitude} onChange={(e) => set({ latitude: e.target.value })} error={wrong.latitude} />
          <TextField label="Longitude, decimal degrees" inputMode="decimal" value={f.longitude} onChange={(e) => set({ longitude: e.target.value })} error={wrong.longitude} />
          {!demo && <TextField label="Ground elevation in metres, if known" inputMode="decimal" value={f.elevation} onChange={(e) => set({ elevation: e.target.value })} error={wrong.elevation} />}
          {!demo && <SelectField label="Role" value={f.type} onChange={(e) => set({ type: e.target.value as StationType })}>{Object.entries(STATION_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>}
          {!demo && <SelectField label="Status" value={f.status} onChange={(e) => set({ status: e.target.value as UserStatus })}>{Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>}
          {!demo && <TextField label="Where the position and elevation come from" maxLength={STATION_LIMITS.basis} placeholder="For example handheld GPS, WGS 84" value={f.basis} onChange={(e) => set({ basis: e.target.value })} />}
        </div>
        <TextArea label="Description" rows={2} maxLength={STATION_LIMITS.description} value={f.description} onChange={(e) => set({ description: e.target.value })} className="[&_textarea]:min-h-16" />
        {!demo && <fieldset><legend className="type-metric mb-1.5 text-ink-2">Measures taken here</legend><div className="flex flex-wrap gap-x-6 gap-y-1.5">{SENSOR_METRICS.map((m) => <label key={m.key} className="type-td flex items-center gap-2 text-ink"><input type="checkbox" checked={f.sensors.includes(m.key)} onChange={() => set({ sensors: f.sensors.includes(m.key) ? f.sensors.filter((x) => x !== m.key) : [...f.sensors, m.key] })} className="size-4 accent-(--rs-accent)" />{m.label}</label>)}</div>{wrong.sensors && <p className="type-caption mt-1 text-crit">{wrong.sensors}</p>}</fieldset>}
        {full && <p role="alert" className="type-meta text-crit">You can keep up to {STATION_LIMITS.own} stations. Delete one first.</p>}
        <div className="flex gap-2"><Button type="submit" variant="primary">{station ? 'Save station' : 'Add station'}</Button><Button onClick={onCancel}>Cancel</Button></div>
        <p className="type-caption text-ink-2">{demo ? 'This is a demonstration station. You can rename and move it; its sensors, readings and elevation stay invented.' : 'A station here is a record of a place. It does not connect to any instrument.'}</p>
      </form>
    </Pane>
  );
}
