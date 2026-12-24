'use client';
import { useState, type ReactNode } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';

export default function DashboardShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen gradient-mesh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-bg-tertiary focus:px-4 focus:py-2">Skip to content</a>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <Header onOpenMenu={() => setMenuOpen(true)} />
        <main id="main" className="px-4 py-6 md:px-8 md:py-8 flex-1">
          <div className="max-w-[1600px] mx-auto w-full animate-page-enter">{children}</div>
        </main>
      </div>
    </div>
  );
}
