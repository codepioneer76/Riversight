import { Suspense } from 'react';
import ResearchLibrary from '@/features/research/ResearchLibrary';

export const metadata = { title: 'Research library | RIVERSIGHT' };

// The query string is known only in the browser.
export default function Page() {
  return <Suspense><ResearchLibrary /></Suspense>;
}
