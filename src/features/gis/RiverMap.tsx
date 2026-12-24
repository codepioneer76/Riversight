'use client';
import dynamic from 'next/dynamic';
import Loading from '@/components/brand/Loading';
import Panel from '@/components/ui/Panel';

const MapContent = dynamic(() => import('./MapContent'), { ssr: false, loading: () => <Loading label="Loading map" className="h-full" /> });

const KEY = [
  { label: 'Station', swatch: 'size-2.5 rounded-full bg-ok' },
  { label: 'In maintenance', swatch: 'size-2.5 rounded-full bg-warn' },
  { label: 'River line', swatch: 'h-0.5 w-4 bg-series-1' },
  { label: 'Sediment zone: critical', swatch: 'size-3 border-2 border-crit' },
  { label: 'High', swatch: 'size-3 border-2 border-warn' },
  { label: 'Moderate', swatch: 'size-3 border-2 border-info' },
];

export default function RiverMap({ className, height = '400px' }: { className?: string; height?: string }) {
  return (
    <Panel flush className={className} title="River map" description="Illustrative overlays. The river line does not follow the real channel." bodyClassName="flex flex-col">
      {/* A stacking context of its own keeps Leaflet's layers below menus. */}
      <div style={{ minHeight: height }} className="relative z-0 flex-1"><div className="absolute inset-0"><MapContent /></div></div>
      <ul className="type-caption flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-5 py-2.5 text-ink-2">
        {KEY.map((k) => <li key={k.label} className="flex items-center gap-2"><span aria-hidden className={k.swatch} />{k.label}</li>)}
      </ul>
    </Panel>
  );
}
