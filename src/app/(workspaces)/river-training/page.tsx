import { Suspense } from 'react';
import RiverTrainingWorkspace from '@/features/river-training/RiverTrainingWorkspace';

export const metadata = { title: 'Design studio | RIVERSIGHT' };

// The query string is known only in the browser.
export default function Page() {
  return <Suspense><RiverTrainingWorkspace /></Suspense>;
}
