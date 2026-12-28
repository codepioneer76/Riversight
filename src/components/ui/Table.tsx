import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface Column { label: ReactNode; numeric?: boolean; hidden?: boolean; className?: string }

/** `inset` lines the first and last columns up with a flush Panel's title. */
export function Table({ columns, children, inset, caption }: { columns: Column[]; children: ReactNode; inset?: boolean; caption: string }) {
  return (
    <div className="@container relative overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className={cn('w-full text-left', inset ? '[&_tr>*:first-child]:pl-5 [&_tr>*:last-child]:pr-5' : '[&_tr>*:last-child]:pr-0')}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line">
            {columns.map((c, i) => (
              <th key={i} scope="col" className={cn('type-th py-2 pr-3 align-bottom text-ink-muted @lg:whitespace-nowrap @lg:pr-4', c.numeric && 'text-right', c.className)}>
                {c.hidden ? <span className="sr-only">{c.label}</span> : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function RowHead({ className, ...rest }: ThHTMLAttributes<HTMLTableCellElement>) {
  return <th scope="row" className={cn('type-td py-2.5 pr-3 font-medium text-ink @lg:pr-4', className)} {...rest} />;
}

export function Cell({ numeric, className, ...rest }: TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return <td className={cn('type-td py-2.5 pr-3 text-ink-2 @lg:pr-4', numeric && 'whitespace-nowrap text-right text-ink', className)} {...rest} />;
}
