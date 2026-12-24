'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { NAVIGATION_ITEMS } from '@/lib/constants';
import {
  LayoutDashboard, Activity, Map, Layers, Brain, BarChart3, Bell,
  ChevronLeft, ChevronRight, Droplets, FlaskConical, Gauge, Waypoints,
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
      {open && <button type="button" aria-label="Close menu" onClick={onClose} className="fixed inset-0 z-40 bg-black/60 lg:hidden" />}
      <aside className={cn(
        'fixed inset-y-0 left-0 z-50 w-[260px] flex-col bg-bg-secondary border-r border-border-glass',
        'lg:sticky lg:top-0 lg:z-40 lg:flex lg:h-screen lg:shrink-0 lg:bg-bg-secondary/80 lg:backdrop-blur-xl lg:transition-[width] lg:duration-300',
        open ? 'flex' : 'hidden',
        collapsed ? 'lg:w-[72px]' : 'lg:w-[240px]',
      )}>
        <div className="flex items-center gap-3 px-4 h-16 shrink-0 border-b border-border-glass">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-cyan to-accent-blue flex items-center justify-center shrink-0">
            <Droplets size={20} className="text-white" aria-hidden />
          </div>
          <span className={cn('text-sm font-bold tracking-wider text-text-primary', label)}>RIVERSIGHT</span>
        </div>

        <nav aria-label="Main" className="flex-1 py-5 px-3 overflow-y-auto flex flex-col gap-5">
          {SECTIONS.map((section) => (
            <div key={section.key}>
              <p className={cn('px-3 mb-1.5 text-xs font-medium text-text-tertiary', label)}>{section.label}</p>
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
                          'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors',
                          active ? 'bg-accent-cyan/10 text-accent-cyan' : 'text-text-secondary hover:text-text-primary hover:bg-white/[0.05]',
                        )}
                      >
                        <Icon size={18} className="shrink-0" aria-hidden />
                        <span className={cn('text-sm font-medium', label)}>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="px-5 py-4 border-t border-border-glass flex items-center gap-2.5 text-amber-400" title="All monitoring data is simulated">
          <FlaskConical size={16} className="shrink-0" aria-hidden />
          <span className={cn('text-xs text-text-secondary', label)}>Simulated data</span>
        </div>

        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex absolute -right-3.5 top-[50px] w-7 h-7 rounded-full items-center justify-center bg-bg-secondary border border-border-glass text-text-secondary hover:text-text-primary"
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </aside>
    </>
  );
}
