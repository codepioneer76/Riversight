import Link from 'next/link';
import Wordmark from '@/components/brand/Wordmark';

export const metadata = { title: 'Page not found | RIVERSIGHT' };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6">
      <Wordmark />
      <div>
        <h1 className="type-workspace">Page not found</h1>
        <p className="type-body mt-2 text-ink-2">No page has this address. It may have been typed incorrectly or moved.</p>
      </div>
      <Link href="/" className="type-body text-accent underline underline-offset-4">Go to the dashboard</Link>
    </main>
  );
}
