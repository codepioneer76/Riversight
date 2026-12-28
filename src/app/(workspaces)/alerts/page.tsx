import { Suspense } from 'react';
import EventCenter from '@/features/alerts/EventCenter';

export const metadata = { title: 'Alerts and incidents | RIVERSIGHT' };

// The query string is known only in the browser.
export default function Page() {
  return <Suspense><EventCenter /></Suspense>;
}
