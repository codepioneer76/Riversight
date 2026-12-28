'use client';
import Link from 'next/link';
import { siteConfig } from '@/config/siteConfig';
import { ProvenanceTag } from '@/components/ui/Provenance';
import { useReachView } from '@/data/reachStore';
import { findStation } from '@/data/stationStore';
import { useTelemetry } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { isOpen } from '@/lib/events/shelf';
import { formatRelativeTime } from '@/lib/formatters';
import { formatMoment } from '@/lib/timeAxis';
import { AS_DRAWN } from '@/lib/simulation/record';
import { CONDITIONS } from '@/lib/simulation/conditions';
import { useWorkspace } from './workspaceStore';

export default function StatusBar() {
  const { stationId } = useWorkspace();
  const { stage } = useReachView();
  const { current, isLive, condition, events, mode, playing, shape, stations, archive } = useTelemetry(stationId);
  const latest = mode === 'data' ? archive.end : 0;
  const open = events.filter(isOpen).length;
  return (
    <footer className="type-caption flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1 border-t border-line bg-chrome px-4 py-1.5 text-ink-2">
      <ProvenanceTag kind={mode === 'data' ? 'imported' : 'simulated'}>{mode === 'data' ? (playing ? 'Playing your data' : 'Your data') : mode === 'record' ? (playing ? 'Playing synthetic record' : 'Synthetic record') : isLive ? 'Simulated feed running' : 'Simulated feed paused'}</ProvenanceTag>
      <span>{mode === 'data' ? `Newest reading ${formatRelativeTime(latest)}` : mode === 'live' ? CONDITIONS[condition.to].label : JSON.stringify(shape) === JSON.stringify(AS_DRAWN) ? 'As drawn' : 'Scenario applied'}</span>
      <span className="max-2xl:hidden">{(stations.find((s) => s.id === stationId) ?? findStation(stationId))?.name}{current && `, ${formatMoment(current.timestamp)}`}</span>
      <span className="max-2xl:hidden">Reach stage {stage.toFixed(1)} m</span>
      <Link href="/alerts" className={cn('underline-offset-2 hover:underline', open > 0 && 'font-medium text-warn')}>{open === 0 ? 'No open events' : `${open} open event${open === 1 ? '' : 's'}`}</Link>
      <span className="xl:ml-auto">{siteConfig.attribution}</span>
      <span className="text-ink-muted">{siteConfig.version}</span>
    </footer>
  );
}
