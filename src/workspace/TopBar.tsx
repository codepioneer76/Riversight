'use client';
import { Menu, PanelRight, Pause, Play, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Wordmark from '@/components/brand/Wordmark';
import { useRiverScenarios } from '@/data/scenarioStore';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useTelemetryState } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { CONDITIONS, isCondition, type ConditionId } from '@/lib/simulation/conditions';
import ThemeControl from '@/theme/ThemeControl';
import LayoutMenu, { ICON_BUTTON } from './LayoutMenu';
import { useWorkspace } from './workspaceStore';
import { showMode } from './showMode';

const SELECT = 'type-meta h-9 max-w-44 rounded-control border border-line-strong/60 bg-canvas px-2 text-ink max-sm:max-w-28';

export default function TopBar({ onOpenMenu, onOpenPalette }: { onOpenMenu: () => void; onOpenPalette: () => void }) {
  const { isLive, condition, mode, scenarioId, hasData, stations } = useTelemetryState();
  const router = useRouter();
  const scenarios = useRiverScenarios();
  const { inspectorOpen, home, update } = useWorkspace();
  return (
    <header className="sticky top-0 z-30 flex h-[52px] shrink-0 items-center gap-2 border-b border-line bg-chrome px-3 lg:static lg:gap-4 lg:px-4">
      <button type="button" aria-label="Open menu" onClick={onOpenMenu} className={cn(ICON_BUTTON, 'lg:hidden')}><Menu size={19} /></button>
      <Link href={home} className="rounded-control" aria-label="RIVERSIGHT, open start workspace"><Wordmark labelClassName="max-sm:sr-only" /></Link>
      <button type="button" onClick={onOpenPalette} className="type-meta flex h-9 min-w-9 items-center gap-2.5 rounded-control border border-line-strong/60 bg-canvas px-2.5 text-ink-muted hover:text-ink md:w-52 2xl:w-72">
        <Search size={15} aria-hidden /><span className="max-md:sr-only">Search</span><kbd className="ml-auto font-sans max-md:hidden">Ctrl K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-2 lg:gap-3">
        <div role="group" aria-label="Data shown" className="flex rounded-control border border-line-strong/60 p-0.5">
          {(['live', 'record', 'data'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} title={{ live: 'Simulated live feed', record: 'Simulated 90-day record', data: hasData ? 'Readings you imported' : 'Link a time series to a station first. Opens Data studio' }[m]} onClick={() => { if (m === 'data' && !hasData) router.push('/data?kind=time-series'); else showMode(m); }}
              className={cn('type-meta h-8 whitespace-nowrap rounded-control px-2.5', mode === m ? 'bg-interactive font-medium text-ink' : m === 'data' && !hasData ? 'text-ink-muted hover:text-ink' : 'text-ink-2 hover:text-ink')}>
              {m === 'live' ? 'Live' : m === 'record' ? 'Record' : <><span className="max-sm:hidden">Your </span><span className="max-sm:capitalize">data</span></>}{m !== 'data' && <span className="max-2xl:hidden">{m === 'live' ? ' feed' : ', 90 days'}</span>}
            </button>
          ))}
        </div>
        {mode === 'live' ? (
          <>
            <select aria-label="Simulated condition" title="Simulated condition" value={condition.to} onChange={(e) => { if (isCondition(e.target.value)) telemetryStore.setCondition(e.target.value); }} className={SELECT}>
              {(Object.keys(CONDITIONS) as ConditionId[]).map((c) => <option key={c} value={c}>{CONDITIONS[c].label}</option>)}
            </select>
            <button type="button" onClick={() => telemetryStore.setLive(!isLive)} aria-label={isLive ? 'Pause feed' : 'Resume feed'} title={isLive ? 'Pause feed' : 'Resume feed'} className={ICON_BUTTON}>{isLive ? <Pause size={17} /> : <Play size={17} />}</button>
          </>
        ) : mode === 'data' ? <span className="type-meta whitespace-nowrap text-ink-2 max-xl:hidden">{stations.length} station{stations.length === 1 ? '' : 's'}</span> : (
          <select aria-label="Scenario" title="Scenario applied to the record" value={scenarioId} onChange={(e) => { const r = scenarios.find((x) => x.id === e.target.value); if (r) telemetryStore.setScenario(r.id, r.shape); }} className={SELECT}>
            {!scenarios.some((r) => r.id === scenarioId) && <option value={scenarioId}>Unsaved scenario</option>}
            {scenarios.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
        <ThemeControl name="theme-top" className="max-xl:hidden" />
        <LayoutMenu />
        <button type="button" aria-pressed={inspectorOpen} aria-label="Inspector" title="Show or hide the inspector" onClick={() => update({ inspectorOpen: !inspectorOpen })} className={cn(ICON_BUTTON, 'max-lg:hidden', inspectorOpen && 'bg-interactive text-ink')}><PanelRight size={18} /></button>
      </div>
    </header>
  );
}
