'use client';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ResizeHandle, usePaneSize } from '@/components/ui/Split';
import { telemetryStore } from '@/hooks/telemetryStore';
import { useTelemetryFrame } from '@/hooks/useTelemetry';
import { cn } from '@/lib/cn';
import { NAVIGATION_ITEMS } from '@/lib/constants';
import { HOUR } from '@/lib/simulation/record';
import CommandPalette from './CommandPalette';
import FaultWatch from './FaultWatch';
import { InspectorSlot } from './Inspector';
import { GO_KEYS, isTyping } from './shortcuts';
import ShortcutHelp from './ShortcutHelp';
import Notices from './Notices';
import Sidebar from './Sidebar';
import StatusBar from './StatusBar';
import TimelineDock from './TimelineDock';
import TabStrip from './TabStrip';
import TopBar from './TopBar';
import { useWorkspace, workspaceStore } from './workspaceStore';
import { showMode } from './showMode';

/**
 * The frame around every workspace. On large screens it fills the window and each
 * pane scrolls by itself; on small screens the page scrolls and the inspector
 * follows the workspace.
 */
export default function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const router = useRouter();
  const { inspectorOpen } = useWorkspace();
  const { mode } = useTelemetryFrame();
  const [inspectorWidth, setInspectorWidth] = usePaneSize('inspector', 320);
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  // Opening a workspace by any route opens its tab.
  useEffect(() => {
    if (!NAVIGATION_ITEMS.some((n) => n.path === pathname)) return;
    if (!workspaceStore.getSnapshot().tabs.includes(pathname)) workspaceStore.set((p) => ({ ...p, tabs: [...p.tabs, pathname] }));
  }, [pathname]);

  useEffect(() => {
    let going = 0;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen((o) => !o); return; }
      const { shortcuts, tabs, sidebarCollapsed, inspectorOpen } = workspaceStore.getSnapshot();
      if (!shortcuts || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      const key = e.key.toLowerCase(), t = telemetryStore.getSnapshot();
      const seek = (h: number) => { if (t.mode !== 'live') telemetryStore.seek(t.cursor + h * HOUR); };
      const tab = (d: number) => router.push(tabs[(Math.max(0, tabs.indexOf(pathname)) + d + tabs.length) % tabs.length]);
      if (Date.now() - going < 1200) { going = 0; const to = GO_KEYS[key]; if (to) { e.preventDefault(); router.push(to); } return; }
      const run: Record<string, () => void> = {
        g: () => { going = Date.now(); }, '/': () => setPaletteOpen(true), '?': () => setHelpOpen(true), '[': () => tab(-1), ']': () => tab(1),
        b: () => workspaceStore.set((p) => ({ ...p, sidebarCollapsed: !sidebarCollapsed })), i: () => workspaceStore.set((p) => ({ ...p, inspectorOpen: !inspectorOpen })),
        r: () => showMode(t.mode === 'live' ? 'record' : t.mode === 'record' && t.hasData ? 'data' : 'live'), ',': () => seek(-1), '.': () => seek(1), '<': () => seek(-24), '>': () => seek(24),
      };
      // Space must keep pressing whatever button has focus.
      if (key === ' ') { if (t.mode !== 'live' && !(e.target as HTMLElement).closest('button, a, [role=slider], [role=tab], summary')) { e.preventDefault(); telemetryStore.setPlaying(!t.playing); } return; }
      if (Object.hasOwn(run, key)) { e.preventDefault(); run[key](); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pathname, router]);

  return (
    <InspectorSlot.Provider value={slot}>
      <div className="flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-raised focus:px-4 focus:py-2">Skip to content</a>
        <TopBar onOpenMenu={() => setMenuOpen(true)} onOpenPalette={() => setPaletteOpen(true)} />
        <div className="flex min-h-0 flex-1">
          <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
          <div className="flex min-w-0 flex-1 flex-col">
            <TabStrip />
            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
              <main id="main" className="flex min-w-0 flex-1 flex-col lg:overflow-y-auto">{children}</main>
              {inspectorOpen && <ResizeHandle label="Inspector width" axis="x" sized="after" size={inspectorWidth} min={260} max={560} initial={320} onSize={setInspectorWidth} />}
              <aside ref={setSlot} aria-label="Inspector" style={{ '--pane': `${inspectorWidth}px` } as CSSProperties} className={cn('shrink-0 border-line bg-chrome empty:hidden max-lg:border-t lg:w-(--pane) lg:overflow-y-auto', !inspectorOpen && 'lg:hidden')} />
            </div>
          </div>
        </div>
        {mode !== 'live' && NAVIGATION_ITEMS.find((n) => n.path === pathname)?.timeline && <TimelineDock />}
        <StatusBar />
      </div>
      <Notices />
      <FaultWatch />
      {helpOpen && <ShortcutHelp onClose={() => setHelpOpen(false)} />}
      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} onHelp={() => setHelpOpen(true)} />}
    </InspectorSlot.Provider>
  );
}
