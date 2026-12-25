import { Suspense } from 'react';
import GisWorkstation from '@/features/gis/GisWorkstation';

export const metadata = { title: 'GIS studio | RIVERSIGHT' };

// The query string is known only in the browser.
export default function Page() {
  return <Suspense><GisWorkstation /></Suspense>;
}
