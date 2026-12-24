'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, FlaskConical, Menu } from 'lucide-react';
import SearchBox from './SearchBox';

export default function Header({ onOpenMenu }: { onOpenMenu: () => void }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="sticky top-0 z-30 h-16 shrink-0 flex items-center gap-3 md:gap-5 px-4 md:px-8 bg-bg-secondary/80 backdrop-blur-xl border-b border-border-glass">
      <button type="button" aria-label="Open menu" onClick={onOpenMenu} className="lg:hidden p-2 -ml-2 rounded-lg text-text-secondary hover:text-text-primary">
        <Menu size={20} />
      </button>
      <SearchBox />
      <div className="ml-auto flex items-center gap-4 shrink-0">
        <span className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-xs text-amber-300">
          <FlaskConical size={13} aria-hidden /> Simulated data
        </span>
        {now && (
          <time className="hidden xl:block text-xs font-mono text-text-secondary" dateTime={now.toISOString()}>
            {now.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
          </time>
        )}
        <Link href="/alerts" aria-label="Alerts" className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-white/[0.05]">
          <Bell size={18} />
        </Link>
      </div>
    </header>
  );
}
