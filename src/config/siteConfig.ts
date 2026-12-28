export const siteConfig = {
  name: 'RIVERSIGHT',
  description: 'River monitoring, GIS and river-engineering research platform. Built-in readings are simulated; you can import your own.',
  version: '2.0.0-alpha.8',
  attribution: 'Student research project. Not endorsed by, or operated for, any institution or government body.',
};

/** Set NEXT_PUBLIC_CARTO_KEY to offer CARTO's styles too. They have required a (free) key since September 2026. */
const cartoKey = process.env.NEXT_PUBLIC_CARTO_KEY;

export interface BasemapProvider { id: string; label: string; url: string | null; attribution: string; maxZoom: number }

export const OSM_CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/**
 * OpenStreetMap's own tile service needs no key. Its policy asks for visible
 * attribution, normal browser caching and no bulk or offline download, and offers
 * no guarantee of service: https://operations.osmfoundation.org/policies/tiles/
 */
export const BASEMAPS: BasemapProvider[] = [
  // The owner's own provider comes first, so it is the one a new visitor sees. next.config.ts lets pages load from it.
  ...(process.env.NEXT_PUBLIC_TILE_URL ? [{ id: 'own', label: process.env.NEXT_PUBLIC_TILE_NAME || 'Map of this site', url: process.env.NEXT_PUBLIC_TILE_URL, attribution: process.env.NEXT_PUBLIC_TILE_CREDIT || OSM_CREDIT, maxZoom: 19 }] : []),
  { id: 'osm', label: 'OpenStreetMap', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: OSM_CREDIT, maxZoom: 19 },
  ...(cartoKey ? [{ id: 'carto', label: 'CARTO Voyager', url: `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=${encodeURIComponent(cartoKey)}`, attribution: `${OSM_CREDIT} &copy; <a href="https://carto.com/attributions">CARTO</a>`, maxZoom: 20 }] : []),
  { id: 'grid', label: 'Coordinate grid (works offline)', url: null, attribution: '', maxZoom: 19 },
];

export const mapConfig = {
  defaultCenter: [25.273, 83.02] as [number, number], // Ganga at Varanasi
  defaultZoom: 12,
  minZoom: 5,
  maxZoom: 19,
};

/** Every route that exists. Do not list planned routes here. */
export const apiEndpoints = {
  telemetry: '/api/telemetry',
  stations: '/api/stations',
  alerts: '/api/alerts',
  predictions: '/api/predictions',
  bathymetry: '/api/bathymetry',
} as const;
