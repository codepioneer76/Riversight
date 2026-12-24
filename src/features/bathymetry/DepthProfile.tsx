'use client';
import { useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AXIS_LABEL, AXIS_LINE, AXIS_TICK, GRID, SERIES, TOOLTIP } from '@/components/charts/theme';
import { SelectField } from '@/components/ui/Field';
import Panel from '@/components/ui/Panel';
import { ProvenanceNote } from '@/components/ui/Provenance';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { mockBathymetryProfiles } from '@/data/mockBathymetry';
import { findStation } from '@/data/mockStations';
import { depthBands } from '@/lib/bathymetry';
import { formatNumber } from '@/lib/formatters';

const stationIds = [...new Set(mockBathymetryProfiles.map((p) => p.stationId))];
const sectionsOf = (stationId: string) => mockBathymetryProfiles.filter((p) => p.stationId === stationId);
const sampleName = (date: string) => `Sample ${date}`;

export default function DepthProfile() {
  const [stationId, setStationId] = useState(stationIds[0]);
  const [shownIds, setShownIds] = useState<string[]>([sectionsOf(stationIds[0])[0].id]);
  const sections = sectionsOf(stationId);
  const shown = sections.filter((s) => shownIds.includes(s.id));
  // A section keeps its colour whichever others are shown.
  const colorOf = (id: string) => SERIES[sections.findIndex((s) => s.id === id)];

  const bands = depthBands(shown[0].crossSection);
  const widest = Math.max(...bands.map((b) => b.percentage));

  const chooseStation = (id: string) => {
    setStationId(id);
    setShownIds([sectionsOf(id)[0].id]);
  };
  const toggle = (id: string) =>
    setShownIds((ids) => (ids.includes(id) ? (ids.length > 1 ? ids.filter((x) => x !== id) : ids) : [...ids, id]));

  return (
    <div className="space-y-5">
      <ProvenanceNote kind="simulated">These sections come from a formula, not a survey. The dates only identify each sample, and the datum is undefined.</ProvenanceNote>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <SelectField label="Station" className="w-60" value={stationId} onChange={(e) => chooseStation(e.target.value)}>
          {stationIds.map((id) => <option key={id} value={id}>{findStation(id)?.name ?? id}</option>)}
        </SelectField>
        <ToggleGroup label="Sections to show" options={sections.map((s) => ({ value: s.id, label: sampleName(s.surveyDate) }))} selected={shownIds} onToggle={toggle} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Panel title="Cross-section" description="Looking along the channel, depth below the water surface" className="xl:col-span-8">
          <ResponsiveContainer width="100%" height={380}>
            <LineChart margin={{ top: 10, right: 16, left: 4, bottom: 24 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis type="number" dataKey="distance" domain={[0, 'dataMax']} tickCount={7} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} label={{ value: 'Distance from left bank (m)', position: 'insideBottom', offset: -14, ...AXIS_LABEL }} />
              <YAxis reversed domain={[0, 'auto']} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} width={52} label={{ value: 'Depth (m)', angle: -90, position: 'insideLeft', ...AXIS_LABEL }} />
              <Tooltip {...TOOLTIP} isAnimationActive={false} labelFormatter={(d) => `${d} m from left bank`} formatter={(v, n) => [`${Number(v).toFixed(2)} m`, n]} />
              {shown.length > 1 && <Legend verticalAlign="top" align="left" height={32} iconType="plainline" formatter={(v) => <span className="type-caption text-ink-2">{v}</span>} />}
              {shown.map((s) => <Line key={s.id} data={s.crossSection} dataKey="depth" name={sampleName(s.surveyDate)} type="linear" dot={false} stroke={colorOf(s.id)} strokeWidth={2} isAnimationActive={false} />)}
            </LineChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Width at each depth" description={`${sampleName(shown[0].surveyDate)}, in 1 m bands`} className="xl:col-span-4">
          <ul className="space-y-2.5">
            {bands.map((b) => (
              <li key={b.from} className="type-td grid grid-cols-[4rem_1fr_3.25rem] items-center gap-3 text-ink-2">
                <span>{b.from} to {b.to} m</span>
                <span className="h-3 border-l border-line-strong"><span className="block h-full rounded-r-control" style={{ width: `${(b.percentage / widest) * 100}%`, background: colorOf(shown[0].id) }} /></span>
                <span className="text-right text-ink">{formatNumber(b.percentage, 1)}%</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel flush title="Section geometry" description="Calculated from the plotted points by the trapezoidal rule" className="xl:col-span-12">
          <Table inset caption="Section geometry" columns={[{ label: 'Section' }, { label: 'Width (m)', numeric: true }, { label: 'Maximum depth (m)', numeric: true }, { label: 'Mean depth (m)', numeric: true }, { label: 'Flow area (m²)', numeric: true }]}>
            {shown.map((s) => (
              <tr key={s.id}>
                <RowHead>{sampleName(s.surveyDate)}</RowHead>
                <Cell numeric>{formatNumber(s.channelWidth, 0)}</Cell>
                <Cell numeric>{formatNumber(s.maxDepth, 2)}</Cell>
                <Cell numeric>{formatNumber(s.avgDepth, 2)}</Cell>
                <Cell numeric>{formatNumber(s.flowArea, 1)}</Cell>
              </tr>
            ))}
          </Table>
        </Panel>
      </div>
    </div>
  );
}
