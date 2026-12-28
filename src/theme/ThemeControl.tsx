'use client';
import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { ThemePreference } from './theme';
import { useTheme } from './useTheme';

const OPTIONS: Array<{ value: ThemePreference; label: string; icon: React.ElementType }> = [
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'system', label: 'Match system', icon: Monitor },
];

export default function ThemeControl({ name, className }: { name: string; className?: string }) {
  const { preference, setPreference } = useTheme();
  return (
    <fieldset className={cn('inline-flex rounded-control border border-line p-0.5', className)}>
      <legend className="sr-only">Theme</legend>
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <label key={value} title={label} className={cn(
          'grid h-8 w-9 cursor-pointer place-items-center rounded-control has-focus-visible:outline-2 has-focus-visible:outline-focus',
          preference === value ? 'bg-interactive text-ink' : 'text-ink-muted hover:text-ink',
        )}>
          <input type="radio" name={name} value={value} checked={preference === value} onChange={() => setPreference(value)} className="sr-only" />
          <Icon size={16} aria-hidden />
          <span className="sr-only">{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
