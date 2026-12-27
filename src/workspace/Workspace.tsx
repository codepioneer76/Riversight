'use client';
import { useSyncExternalStore, type ReactNode } from 'react';
import Loading from '@/components/brand/Loading';
import { ProvenanceTag, type ProvenanceKind } from '@/components/ui/Provenance';
import { telemetryStore } from '@/hooks/telemetryStore';
import { cn } from '@/lib/cn';
import SaveCharts from './SaveCharts';

interface WorkspaceProps {
  title: string;
  /** What the data here is, in one sentence. */
  data: { kind: ProvenanceKind; text: ReactNode } | { kind: 'none'; text: ReactNode };
  toolbar?: ReactNode;
  /** Lets the content fill the window exactly, for maps and 3D views. */
  fill?: boolean;
  children: ReactNode;
}

const isWaiting = () => telemetryStore.getSnapshot().waiting;

export default function Workspace({ title, data, toolbar, fill, children }: WorkspaceProps) {
  // Until imported data has been read, no simulated value may stand in for it.
  const waiting = useSyncExternalStore(telemetryStore.subscribe, isWaiting, () => false) && data.kind === 'simulated';
  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line bg-surface px-4 py-2.5 lg:px-5">
        <div className="min-w-0">
          <h1 className="type-section text-ink">{title}</h1>
          <p data-page-source={data.kind} className="type-caption text-pretty text-ink-2">
            {waiting ? 'Reading your data.' : <>{data.kind !== 'none' && <ProvenanceTag kind={data.kind} className="mr-2 font-medium" />}<span data-page-text>{data.text}</span></>}
          </p>
        </div>
        {!waiting && <div className="flex flex-wrap items-center gap-2 empty:hidden">{toolbar}<SaveCharts /></div>}
      </div>
      <div className={cn('min-w-0 flex-1', fill ? 'flex min-h-[70dvh] flex-col lg:min-h-0' : 'p-4 lg:p-5')}>{waiting ? <Loading label="Reading your data" /> : children}</div>
    </>
  );
}
