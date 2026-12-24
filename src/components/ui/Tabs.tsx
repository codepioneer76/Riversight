'use client';
import { useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface Tab { id: string; label: string; content: ReactNode }

export default function Tabs({ label, tabs, active, onChange }: { label: string; tabs: Tab[]; active: string; onChange: (id: string) => void }) {
  const base = useId();
  const list = useRef<HTMLDivElement>(null);
  const index = Math.max(0, tabs.findIndex((t) => t.id === active));

  const onKeyDown = (e: React.KeyboardEvent) => {
    const next = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onChange(tabs[next].id);
    list.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus();
  };

  return (
    <div>
      <div ref={list} role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex gap-1 overflow-x-auto border-b border-border-glass">
        {tabs.map((t, i) => (
          <button
            key={t.id} type="button" role="tab" id={`${base}-${t.id}`} aria-selected={i === index} aria-controls={`${base}-panel`}
            tabIndex={i === index ? 0 : -1} onClick={() => onChange(t.id)}
            className={cn('px-4 h-11 text-sm whitespace-nowrap border-b-2 -mb-px', i === index ? 'border-accent-cyan text-text-primary font-medium' : 'border-transparent text-text-secondary hover:text-text-primary')}
          >{t.label}</button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-${tabs[index].id}`} className="pt-6">{tabs[index].content}</div>
    </div>
  );
}
