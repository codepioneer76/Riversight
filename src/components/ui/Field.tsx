import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export const CONTROL = 'type-td w-full rounded-control border border-line-strong bg-canvas px-3 text-ink aria-invalid:border-crit';

interface Shared { label: string; error?: string; className?: string }

function Frame({ id, label, error, className, children }: Shared & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="type-metric mb-1 block text-ink-2">{label}</label>
      {children}
      {error && <p id={`${id}-error`} className="type-caption mt-1 text-crit">{error}</p>}
    </div>
  );
}

const aria = (id: string, error?: string) => ({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-error` : undefined });

export function TextField({ label, error, className, ...rest }: Shared & Omit<InputHTMLAttributes<HTMLInputElement>, 'id'>) {
  const id = useId();
  return <Frame {...{ id, label, error, className }}><input {...aria(id, error)} className={cn(CONTROL, 'h-9')} {...rest} /></Frame>;
}

export function SelectField({ label, error, className, children, ...rest }: Shared & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'>) {
  const id = useId();
  return <Frame {...{ id, label, error, className }}><select {...aria(id, error)} className={cn(CONTROL, 'h-9')} {...rest}>{children}</select></Frame>;
}

export function TextArea({ label, error, className, ...rest }: Shared & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'>) {
  const id = useId();
  return <Frame {...{ id, label, error, className }}><textarea {...aria(id, error)} className={cn(CONTROL, 'py-2 min-h-24')} {...rest} /></Frame>;
}
