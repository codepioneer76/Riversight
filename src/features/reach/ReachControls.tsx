'use client';
import RangeField from '@/components/ui/RangeField';
import { useDatasets } from '@/data/datasetStore';
import { selectReach, useReachView } from '@/data/reachStore';
import { SYNTHETIC_ID, nearestStation, type Reach } from '@/lib/reach/reach';

/** Chooses the reach for every workspace that uses one. */
export function ReachSelect() {
  const { reach } = useReachView();
  const surveys = useDatasets('reach-survey');
  return (
    <label className="type-metric flex items-center gap-2 text-ink-2">Reach
      <select value={reach.id} onChange={(e) => selectReach(e.target.value)} className="type-td h-9 max-w-60 rounded-control border border-line-strong bg-canvas px-2 text-ink">
        <option value={SYNTHETIC_ID}>Synthetic reach</option>
        {surveys.length > 0 ? <optgroup label="Your surveys">{surveys.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup> : <option disabled>Import a reach survey in Data studio</option>}
      </select>
    </label>
  );
}

export function SectionSlider({ className }: { className?: string }) {
  const { reach, station, setView } = useReachView();
  const s = reach.stations;
  return reach.spacing !== null
    ? <RangeField className={className} label="Section, distance downstream" unit="m" min={s[0].chainage} max={s[s.length - 1].chainage} step={reach.spacing} value={s[station].chainage} onChange={(v) => setView({ station: nearestStation(s, v) })} />
    : <RangeField className={className} label={`Section number, at ${s[station].chainage} m`} unit={`of ${s.length}`} min={1} max={s.length} step={1} value={station + 1} onChange={(v) => setView({ station: Math.round(v) - 1 })} />;
}

/** What the reach is, for the workspace heading. */
export const reachData = (r: Reach, warning: string) => (r.synthetic
  ? ({ kind: 'simulated', text: `Synthetic terrain, ${r.length / 1000} km long. ${warning}` } as const)
  : ({ kind: 'imported', text: `“${r.name}”, ${r.stations.length} sections. Source: ${r.source}. Heights: ${r.datum || 'reference not stated'}. Not checked by RIVERSIGHT.` } as const));
