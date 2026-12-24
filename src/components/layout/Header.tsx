'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Menu } from 'lucide-react';
import { ProvenanceTag } from '@/components/ui/Provenance';
import ThemeControl from '@/theme/ThemeControl';
import SearchBox from './SearchBox';

const ICON_BUTTON = 'grid size-9 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink';

export default function Header({ onOpenMenu }: { onOpenMenu: () => void }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-chrome px-4 md:gap-5 md:px-8">
      <button type="button" aria-label="Open menu" onClick={onOpenMenu} className={`${ICON_BUTTON} -ml-2 shrink-0 lg:hidden`}><Menu size={19} /></button>
      <SearchBox />
      <div className="ml-auto flex shrink-0 items-center gap-4">
        <ProvenanceTag kind="simulated" className="hidden md:inline-flex">Simulated data</ProvenanceTag>
        <Clock />
        <ThemeControl name="theme-header" className="hidden lg:inline-flex" />
        <Link href="/alerts" aria-label="Alerts" className={ICON_BUTTON}><Bell size={18} /></Link>
      </div>
    </header>
  );
}

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  // The space is reserved so the header does not shift when the time appears.
  return (
    <time className="type-meta hidden w-32 text-right text-ink-2 xl:block" dateTime={now?.toISOString()}>
      {now?.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
    </time>
  );
}
