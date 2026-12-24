'use client';
import { Menu, PanelRight, Pause, Play, Search } from 'lucide-react';
import Link from 'next/link';
import Wordmark from '@/components/brand/Wordmark';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useTelemetryState } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { CONDITIONS, isCondition, type ConditionId } from '@/lib/simulation/conditions';
import ThemeControl from '@/theme/ThemeControl';
import { useWorkspace } from './workspaceStore';

export const ICON_BUTTON = 'grid size-9 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink';

export default function TopBar({ onOpenMenu, onOpenPalette }: { onOpenMenu: () => void; onOpenPalette: () => void }) {
  const { isLive, condition } = useTelemetryState();
  const { inspectorOpen, update } = useWorkspace();
  return (
    <header className="sticky top-0 z-30 flex h-[52px] shrink-0 items-center gap-2 border-b border-line bg-chrome px-3 lg:static lg:gap-4 lg:px-4">
      <button type="button" aria-label="Open menu" onClick={onOpenMenu} className={cn(ICON_BUTTON, 'lg:hidden')}><Menu size={19} /></button>
      <Link href="/" className="rounded-control" aria-label="RIVERSIGHT command center"><Wordmark labelClassName="max-sm:sr-only" /></Link>
      <button type="button" onClick={onOpenPalette} className="type-meta flex h-9 min-w-9 items-center gap-2.5 rounded-control border border-line-strong/60 bg-canvas px-2.5 text-ink-muted hover:text-ink md:w-72">
        <Search size={15} aria-hidden /><span className="max-md:sr-only">Search or run a command</span><kbd className="ml-auto font-sans max-md:hidden">Ctrl K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-2 lg:gap-3">
        <label className="type-meta flex items-center gap-2 text-ink-2">
          <span className="max-xl:sr-only">Simulated condition</span>
          <select value={condition.to} onChange={(e) => { if (isCondition(e.target.value)) telemetryStore.setCondition(e.target.value); }} className="type-meta h-9 rounded-control border border-line-strong/60 bg-canvas px-2 text-ink">
            {(Object.keys(CONDITIONS) as ConditionId[]).map((c) => <option key={c} value={c}>{CONDITIONS[c].label}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => telemetryStore.setLive(!isLive)} aria-label={isLive ? 'Pause feed' : 'Resume feed'} title={isLive ? 'Pause feed' : 'Resume feed'} className={ICON_BUTTON}>{isLive ? <Pause size={17} /> : <Play size={17} />}</button>
        <ThemeControl name="theme-top" className="max-lg:hidden" />
        <button type="button" aria-pressed={inspectorOpen} aria-label="Inspector" title="Show or hide the inspector" onClick={() => update({ inspectorOpen: !inspectorOpen })} className={cn(ICON_BUTTON, 'max-lg:hidden', inspectorOpen && 'bg-interactive text-ink')}><PanelRight size={18} /></button>
      </div>
    </header>
  );
}
