'use client';
import dynamic from 'next/dynamic';
import Loading from '@/components/brand/Loading';

/** Leaflet needs a browser. `isolate` keeps its layers below menus and dialogs. */
export const MapView = dynamic(() => import('./MapView'), { ssr: false, loading: () => <Loading label="Loading map" className="h-full" /> });
