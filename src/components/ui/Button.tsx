import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
}

export default function Button({ variant = 'secondary', className, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'h-10 inline-flex items-center justify-center gap-2 px-4 rounded-lg border text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
        variant === 'primary' && 'border-transparent bg-accent-cyan text-bg-primary hover:bg-accent-cyan-light',
        variant === 'secondary' && 'border-border-glass bg-white/[0.04] text-text-primary hover:bg-white/[0.08]',
        variant === 'danger' && 'border-red-500/30 text-red-300 hover:bg-red-500/10',
        className,
      )}
      {...rest}
    />
  );
}
