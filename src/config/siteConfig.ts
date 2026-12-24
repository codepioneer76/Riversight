export const siteConfig = {
  name: 'RIVERSIGHT',
  description: 'River monitoring, GIS and river-engineering research platform. All monitoring data is simulated.',
  version: '2.0.0-alpha.2',
  attribution: 'Student research project. Not endorsed by, or operated for, any institution or government body.',
};

export const mapConfig = {
  defaultCenter: [25.3176, 82.9739] as [number, number], // Varanasi
  defaultZoom: 12,
  minZoom: 6,
  maxZoom: 18,
  tileUrl: {
    dark: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    light: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
  },
  tileAttribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/">CARTO</a>',
};

/** Every route that exists. Do not list planned routes here. */
export const apiEndpoints = {
  telemetry: '/api/telemetry',
  stations: '/api/stations',
  alerts: '/api/alerts',
  predictions: '/api/predictions',
  bathymetry: '/api/bathymetry',
} as const;
