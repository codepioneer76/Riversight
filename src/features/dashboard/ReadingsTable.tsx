'use client';
import Link from 'next/link';
import Sparkline from '@/components/charts/Sparkline';
import Panel from '@/components/ui/Panel';
import { ThresholdStatus } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { SENSOR_METRICS } from '@/lib/constants';
import { formatNumber } from '@/lib/formatters';
import { evaluateMetric } from '@/lib/thresholds/evaluate';
import type { TelemetryReading } from '@/types/telemetry';

export default function ReadingsTable({ history }: { history: TelemetryReading[] }) {
  return (
    <Panel flush className="h-full" title="Readings" actions={<Link href="/telemetry" className="type-meta text-accent underline underline-offset-2">Open telemetry</Link>}>
      <Table inset caption="Latest simulated readings" columns={[{ label: 'Measure' }, { label: 'Value', numeric: true }, { label: 'Unit' }, { label: 'Last minute', className: 'hidden sm:table-cell' }, { label: 'Status' }]}>
        {SENSOR_METRICS.map((m) => {
          const values = history.map((r) => r[m.key]);
          const value = values[values.length - 1];
          return (
            <tr key={m.key} className="h-[56px]">
              <RowHead className="font-stretch-[88%]">{m.shortLabel}</RowHead>
              <Cell numeric className="pr-2 font-medium">{value === undefined ? '–' : formatNumber(value, m.decimals)}</Cell>
              <Cell className="type-unit">{m.unit}</Cell>
              <Cell className="hidden py-1 sm:table-cell"><Sparkline values={values} width={96} /></Cell>
              <Cell><ThresholdStatus state={value === undefined ? 'unknown' : evaluateMetric(m.key, value)} /></Cell>
            </tr>
          );
        })}
      </Table>
    </Panel>
  );
}
