import { Suspense } from 'react';
import StationManager from '@/features/stations/StationManager';

export const metadata = { title: 'Stations and sensors | RIVERSIGHT' };

// The map can ask for a new station at a place, through the query string.
export default function Page() {
  return <Suspense><StationManager /></Suspense>;
}
