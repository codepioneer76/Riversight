'use client';
import { useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import GlassCard from '@/components/ui/GlassCard';
import Notice from '@/components/ui/Notice';
import { AXIS_TICK, GRID_STROKE, TOOLTIP_STYLE } from '@/components/charts/theme';
import { mockBathymetryProfiles } from '@/data/mockBathymetry';
import { findStation } from '@/data/mockStations';
import { depthBands } from '@/lib/bathymetry';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/formatters';
import type { BathymetryProfile } from '@/types/bathymetry';

const COLORS = ['#3b82f6', '#f59e0b', '#10b981'];
const stationIds = [...new Set(mockBathymetryProfiles.map((p) => p.stationId))];
const sectionsOf = (stationId: string) => mockBathymetryProfiles.filter((p) => p.stationId === stationId);

export default function DepthProfile() {
  const [stationId, setStationId] = useState(stationIds[0]);
  const [shownIds, setShownIds] = useState<string[]>([sectionsOf(stationIds[0])[0].id]);
  const sections = sectionsOf(stationId);
  const shown = sections.filter((s) => shownIds.includes(s.id));

  const chooseStation = (id: string) => {
    setStationId(id);
    setShownIds([sectionsOf(id)[0].id]);
  };
  const toggle = (id: string) =>
    setShownIds((ids) => (ids.includes(id) ? (ids.length > 1 ? ids.filter((x) => x !== id) : ids) : [...ids, id]));

  return (
    <div className="space-y-6">
      <Notice>These sections come from a formula, not a survey. The dates only identify each sample, and the datum is undefined.</Notice>
      <GlassCard padding="lg" hover={false}>
        <div className="flex flex-wrap items-center gap-4 mb-6">
          <label className="flex items-center gap-2 text-sm text-text-secondary">
            Station
            <select value={stationId} onChange={(e) => chooseStation(e.target.value)} className="h-10 rounded-lg bg-bg-tertiary border border-border-glass px-3 text-text-primary">
              {stationIds.map((id) => <option key={id} value={id}>{findStation(id)?.name ?? id}</option>)}
            </select>
          </label>
          <div role="group" aria-label="Sections to show" className="flex flex-wrap gap-2">
            {sections.map((s) => {
              const on = shownIds.includes(s.id);
              return (
                <button key={s.id} type="button" aria-pressed={on} onClick={() => toggle(s.id)}
                  className={cn('h-10 px-3 rounded-lg border text-sm', on ? 'border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan' : 'border-border-glass text-text-secondary hover:text-text-primary')}>
                  Sample {s.surveyDate}
                </button>
              );
            })}
          </div>
        </div>

        <ResponsiveContainer width="100%" height={320}>
          <LineChart margin={{ top: 10, right: 16, left: 8, bottom: 24 }}>
            <CartesianGrid stroke={GRID_STROKE} />
            <XAxis type="number" dataKey="distance" domain={[0, 'dataMax']} allowDuplicatedCategory={false} tick={AXIS_TICK}
              label={{ value: 'Distance from left bank (m)', position: 'insideBottom', offset: -14, fill: '#8b9ab0', fontSize: 12 }} />
            <YAxis reversed domain={[0, 'auto']} tick={AXIS_TICK} width={52}
              label={{ value: 'Depth (m)', angle: -90, position: 'insideLeft', fill: '#8b9ab0', fontSize: 12 }} />
            <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={(d) => `${d} m from left bank`} formatter={(v, n) => [`${Number(v).toFixed(2)} m`, n]} />
            <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: 12 }} />
            {shown.map((s) => (
              <Line key={s.id} data={s.crossSection} dataKey="depth" name={`Sample ${s.surveyDate}`} type="linear" dot={false}
                stroke={COLORS[sections.indexOf(s) % COLORS.length]} strokeWidth={2} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>

        <SectionTable sections={shown} />
      </GlassCard>

      <GlassCard padding="lg" hover={false}>
        <h2 className="text-lg font-semibold text-text-primary">Share of channel width by depth</h2>
        <p className="text-sm text-text-secondary mt-1 mb-5">Sample {shown[0].surveyDate}, in 1 m bands.</p>
        <ul className="space-y-2">
          {depthBands(shown[0].crossSection).map((b) => (
            <li key={b.from} className="grid grid-cols-[4.5rem_1fr_3.5rem] items-center gap-3 text-sm text-text-secondary">
              <span>{b.from} to {b.to} m</span>
              <span className="h-3 rounded bg-white/[0.05] overflow-hidden"><span className="block h-full bg-accent-blue" style={{ width: `${b.percentage}%` }} /></span>
              <span className="font-mono text-right">{formatNumber(b.percentage, 1)}%</span>
            </li>
          ))}
        </ul>
      </GlassCard>
    </div>
  );
}

function SectionTable({ sections }: { sections: BathymetryProfile[] }) {
  return (
    <div className="mt-6 overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="text-text-tertiary">
          <tr className="border-b border-border-glass">
            {['Section', 'Width (m)', 'Maximum depth (m)', 'Mean depth (m)', 'Flow area (m²)'].map((h) => <th key={h} scope="col" className="py-2 pr-6 font-medium whitespace-nowrap">{h}</th>)}
          </tr>
        </thead>
        <tbody className="font-mono text-text-primary">
          {sections.map((s) => (
            <tr key={s.id} className="border-b border-border-subtle">
              <th scope="row" className="py-2.5 pr-6 font-sans font-normal whitespace-nowrap">Sample {s.surveyDate}</th>
              <td className="pr-6">{formatNumber(s.channelWidth, 0)}</td>
              <td className="pr-6">{formatNumber(s.maxDepth, 2)}</td>
              <td className="pr-6">{formatNumber(s.avgDepth, 2)}</td>
              <td>{formatNumber(s.flowArea, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
