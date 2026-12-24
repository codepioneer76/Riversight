'use client';
import { useState, type ReactNode } from 'react';
import { siteConfig } from '@/config/siteConfig';
import Header from './Header';
import Sidebar from './Sidebar';

export default function DashboardShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-raised focus:px-4 focus:py-2">Skip to content</a>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <Header onOpenMenu={() => setMenuOpen(true)} />
        <main id="main" className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-6 md:px-8">{children}</main>
        <footer className="type-caption flex flex-wrap justify-between gap-x-8 gap-y-1 border-t border-line px-4 py-4 text-ink-muted md:px-8">
          <p>{siteConfig.attribution}</p>
          <p>Version {siteConfig.version}</p>
        </footer>
      </div>
    </div>
  );
}
