import { cn } from '@/lib/cn';
import Symbol from './Symbol';

export default function Wordmark({ labelClassName }: { labelClassName?: string }) {
  return (
    <span className="flex items-center gap-3 text-ink">
      <Symbol />
      <span className={cn('type-app', labelClassName)}>RIVERSIGHT</span>
    </span>
  );
}
