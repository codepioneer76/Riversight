import { cn } from '@/lib/cn';
import BrandSymbol from './BrandSymbol';

export default function Wordmark({ labelClassName }: { labelClassName?: string }) {
  return (
    <span className="flex items-center gap-3 text-ink">
      <BrandSymbol />
      <span className={cn('type-app', labelClassName)}>RIVERSIGHT</span>
    </span>
  );
}
