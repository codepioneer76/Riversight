'use client';
import type { ThresholdMetric } from '@/config/demoThresholds';
import { cn } from '@/lib/cn';
import { SENSOR_METRICS } from '@/lib/constants';
import type { Field } from '@/lib/datasets/dataset';
import { METRIC_UNITS } from '@/lib/series/metricUnits';

const SELECT = 'type-td h-8 rounded-control border bg-canvas px-2 text-ink';

/** What a column measures, and in which unit. The unit is asked for and never assumed. */
export default function FieldPickers({ column, field, onChange }: { column: string; field: Field; onChange: (f: Field) => void }) {
  const lacking = field.metric !== null && !Object.hasOwn(METRIC_UNITS[field.metric], field.unit);
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <select aria-label={`Measure of ${column}`} value={field.metric ?? ''} onChange={(e) => { const metric = (e.target.value || null) as ThresholdMetric | null; onChange({ metric, unit: metric && Object.hasOwn(METRIC_UNITS[metric], field.unit) ? field.unit : '' }); }} className={cn(SELECT, 'border-line-strong')}>
        <option value="">Something else</option>{SENSOR_METRICS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
      </select>
      {field.metric
        ? <select aria-label={`Unit of ${column}`} value={lacking ? '' : field.unit} onChange={(e) => onChange({ ...field, unit: e.target.value })} aria-invalid={lacking || undefined} className={cn(SELECT, lacking ? 'border-warn' : 'border-line-strong')}><option value="" disabled>Choose unit</option>{Object.keys(METRIC_UNITS[field.metric]).map((u) => <option key={u} value={u}>{u}</option>)}</select>
        : <input aria-label={`Unit of ${column}`} placeholder="Unit" maxLength={40} value={field.unit} onChange={(e) => onChange({ ...field, unit: e.target.value })} className={cn(SELECT, 'w-24 border-line-strong')} />}
    </span>
  );
}
