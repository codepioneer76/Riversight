'use client';
import { useEffect } from 'react';
import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { NAVIGATION_ITEMS, NAVIGATION_SECTIONS } from '@/lib/constants';
import ThemeControl from '@/theme/ThemeControl';
import { WORKSPACE_ICONS } from './icons';
import { useWorkspace } from './workspaceStore';
import SourceSelect from './SourceSelect';

export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { sidebarCollapsed: collapsed, update } = useWorkspace();
  const label = cn(collapsed && 'lg:sr-only'); // the phone drawer always shows labels

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <>
      {open && <button type="button" aria-label="Close menu" onClick={onClose} className="fixed inset-0 z-40 bg-scrim lg:hidden" />}
      <div className={cn(
        'fixed inset-y-0 left-0 z-50 w-[264px] flex-col border-r border-line bg-chrome lg:static lg:z-auto lg:flex lg:shrink-0 lg:transition-[width] lg:duration-200',
        open ? 'flex' : 'hidden', collapsed ? 'lg:w-[56px]' : 'lg:w-[212px]',
      )}>
        <nav aria-label="Workspaces" className="flex flex-1 flex-col gap-3.5 overflow-y-auto overflow-x-hidden px-2 py-3">
          {NAVIGATION_SECTIONS.map((section) => (
            <div key={section.key}>
              <p className={cn('type-th mb-0.5 px-2.5 text-ink-muted', label)}>{section.label}</p>
              <ul>
                {NAVIGATION_ITEMS.filter((i) => i.section === section.key).map((item) => {
                  const Icon = WORKSPACE_ICONS[item.icon];
                  const active = pathname === item.path;
                  return (
                    <li key={item.path}>
                      <Link href={item.path} onClick={onClose} title={collapsed ? item.label : undefined} aria-current={active ? 'page' : undefined}
                        className={cn('type-meta flex items-center gap-2.5 whitespace-nowrap rounded-control border-l-2 px-2.5 py-1.5 max-lg:py-2.5', active ? 'border-accent bg-interactive font-medium text-ink' : 'border-transparent text-ink-2 hover:bg-interactive/60 hover:text-ink')}>
                        <Icon size={16} aria-hidden className={cn('shrink-0', active && 'text-accent')} /><span className={label}>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-t border-line p-2">
          <SourceSelect className="m-2 w-[calc(100%-1rem)] max-w-none sm:hidden" />
          <ThemeControl name="theme-menu" className="m-2 lg:hidden" />
          <button type="button" aria-expanded={!collapsed} onClick={() => update({ sidebarCollapsed: !collapsed })} className="type-meta hidden w-full items-center gap-2.5 rounded-control px-3 py-1.5 text-ink-2 hover:bg-interactive hover:text-ink lg:flex">
            {collapsed ? <ChevronsRight size={16} aria-hidden /> : <ChevronsLeft size={16} aria-hidden />}<span className={label}>{collapsed ? 'Expand' : 'Collapse'}</span>
          </button>
        </div>
      </div>
    </>
  );
}
