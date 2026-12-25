import { Suspense } from 'react';
import DataManager from '@/features/data/DataManager';

export const metadata = { title: 'Data studio | RIVERSIGHT' };

// The query string is known only in the browser.
export default function Page() {
  return <Suspense><DataManager /></Suspense>;
}
