'use client';
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/cn';
import { NAVIGATION_ITEMS } from '@/lib/constants';
import { useWorkspace } from './workspaceStore';

export default function TabStrip() {
  const pathname = usePathname();
  const router = useRouter();
  const { tabs, update } = useWorkspace();
  const strip = useRef<HTMLElement>(null);
  useEffect(() => { strip.current?.querySelector('[aria-current=page]')?.parentElement?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [pathname, tabs]);
  const close = (path: string) => {
    const rest = tabs.filter((t) => t !== path);
    update({ tabs: rest.length ? rest : ['/'] });
    if (path === pathname) router.push(rest[Math.max(0, tabs.indexOf(path) - 1)] ?? '/');
  };
  return (
    <nav ref={strip} aria-label="Open workspaces" className="[scrollbar-width:thin] hidden h-9 shrink-0 overflow-x-auto border-b border-line bg-chrome lg:flex">
      {tabs.map((path) => {
        const item = NAVIGATION_ITEMS.find((n) => n.path === path);
        if (!item) return null;
        const active = path === pathname;
        return (
          <div key={path} className={cn('group flex shrink-0 items-center border-r border-line border-t-2', active ? 'border-t-accent bg-surface' : 'border-t-transparent hover:bg-interactive/50')}>
            <Link href={path} aria-current={active ? 'page' : undefined} className={cn('type-meta flex h-full items-center pl-3.5 pr-2 -outline-offset-2', active ? 'font-medium text-ink' : 'text-ink-2')}>{item.label}</Link>
            {(tabs.length > 1 || path !== '/') && (
              <button type="button" aria-label={`Close ${item.label}`} onClick={() => close(path)} className={cn('mr-1.5 grid size-5 place-items-center rounded-control text-ink-muted hover:bg-interactive hover:text-ink', !active && 'opacity-0 focus-visible:opacity-100 group-hover:opacity-100')}><X size={13} /></button>
            )}
          </div>
        );
      })}
    </nav>
  );
}
