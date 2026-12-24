'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { NAVIGATION_ITEMS } from '@/lib/constants';
import CommandPalette from './CommandPalette';
import { InspectorSlot } from './Inspector';
import Sidebar from './Sidebar';
import StatusBar from './StatusBar';
import TabStrip from './TabStrip';
import TopBar from './TopBar';
import { workspaceStore } from './workspaceStore';

/**
 * The frame around every workspace. On large screens it fills the window and each
 * pane scrolls by itself; on small screens the page scrolls and the inspector
 * follows the workspace.
 */
export default function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  // Opening a workspace by any route opens its tab.
  useEffect(() => {
    if (!NAVIGATION_ITEMS.some((n) => n.path === pathname)) return;
    if (!workspaceStore.getSnapshot().tabs.includes(pathname)) workspaceStore.set((p) => ({ ...p, tabs: [...p.tabs, pathname] }));
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen((o) => !o); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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
              <aside ref={setSlot} aria-label="Inspector" className={cn('shrink-0 border-line bg-chrome empty:hidden max-lg:border-t lg:w-[320px] lg:overflow-y-auto lg:border-l')} />
            </div>
          </div>
        </div>
        <StatusBar />
      </div>
      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
    </InspectorSlot.Provider>
  );
}
