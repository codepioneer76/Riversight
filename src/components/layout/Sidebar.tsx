'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { NAVIGATION_ITEMS } from '@/lib/constants';
import Wordmark from '@/components/brand/Wordmark';
import { ProvenanceTag } from '@/components/ui/Provenance';
import ThemeControl from '@/theme/ThemeControl';
import {
  LayoutDashboard, Activity, Map, Layers, Brain, BarChart3, Bell,
  ChevronLeft, ChevronRight, Gauge, Waypoints,
} from 'lucide-react';

const iconMap: Record<string, React.ElementType> = {
  LayoutDashboard, Activity, Map, Layers, Brain, BarChart3, Bell, Gauge, Waypoints,
};

const SECTIONS = [
  { key: 'monitoring', label: 'Monitoring' },
  { key: 'engineering', label: 'Engineering' },
  { key: 'analysis', label: 'Analysis' },
  { key: 'system', label: 'System' },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  /** Small screens only: whether the drawer is showing. */
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({ collapsed, onToggle, open, onClose }: SidebarProps) {
  const pathname = usePathname();
  // Collapsing applies to large screens; the drawer always shows labels.
  const label = cn(collapsed && 'lg:sr-only');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <>
      {open && <button type="button" aria-label="Close menu" onClick={onClose} className="fixed inset-0 z-40 bg-scrim lg:hidden" />}
      <aside className={cn(
        'fixed inset-y-0 left-0 z-50 w-[264px] flex-col bg-chrome border-r border-line',
        'lg:sticky lg:top-0 lg:z-40 lg:flex lg:h-screen lg:shrink-0 lg:transition-[width] lg:duration-300',
        open ? 'flex' : 'hidden',
        collapsed ? 'lg:w-[68px]' : 'lg:w-[228px]',
      )}>
        <div className="flex h-14 shrink-0 items-center border-b border-line px-5">
          <Wordmark labelClassName={label} />
        </div>

        <nav aria-label="Main" className="flex-1 py-5 px-3 overflow-y-auto flex flex-col gap-5">
          {SECTIONS.map((section) => (
            <div key={section.key}>
              <p className={cn('type-th px-3 mb-1 text-ink-muted', label)}>{section.label}</p>
              <ul className="space-y-0.5">
                {NAVIGATION_ITEMS.filter((i) => i.section === section.key).map((item) => {
                  const Icon = iconMap[item.icon];
                  const active = pathname === item.path;
                  return (
                    <li key={item.path}>
                      <Link
                        href={item.path}
                        onClick={onClose}
                        title={collapsed ? item.label : undefined}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'type-meta flex items-center gap-3 rounded-control border-l-2 px-3 py-2 transition-colors',
                          active ? 'border-accent bg-interactive font-medium text-ink' : 'border-transparent text-ink-2 hover:bg-interactive/60 hover:text-ink',
                        )}
                      >
                        <Icon size={17} className={cn('shrink-0', active && 'text-accent')} aria-hidden />
                        <span className={label}>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="space-y-3 border-t border-line px-5 py-4">
          <ThemeControl name="theme-menu" className="lg:hidden" />
          <ProvenanceTag kind="simulated"><span className={label}>Simulated data</span></ProvenanceTag>
        </div>

        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex absolute -right-3 top-[44px] size-6 items-center justify-center rounded-control border border-line-strong/60 bg-raised text-ink-2 hover:text-ink"
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </aside>
    </>
  );
}
