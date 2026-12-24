import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
}

const VARIANTS = {
  primary: 'border-transparent bg-accent text-on-accent hover:bg-accent/85',
  secondary: 'border-line-strong/60 bg-surface text-ink hover:bg-interactive',
  danger: 'border-crit/50 text-crit hover:bg-crit/10',
};

export default function Button({ variant = 'secondary', className, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} {...rest} className={cn(
      'type-meta inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-control border px-3.5 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
      VARIANTS[variant], className,
    )} />
  );
}
