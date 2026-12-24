'use client';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { GeoJSON, MapContainer, Marker, Polygon, Popup, TileLayer } from 'react-leaflet';
import { mapConfig } from '@/config/siteConfig';
import { mockStations } from '@/data/mockStations';
import { riverRouteGeoJSON, sedimentZones } from '@/data/riverGeoJSON';
import { useTheme } from '@/theme/useTheme';

/** Overlay colours are tokens, so only the base map has to change with the theme. */
const STATION_COLOR = { active: 'var(--rs-ok)', maintenance: 'var(--rs-warn)', inactive: 'var(--rs-unavailable)', error: 'var(--rs-crit)' };
const ZONE_COLOR = { critical: 'var(--rs-crit)', high: 'var(--rs-warn)', moderate: 'var(--rs-info)', low: 'var(--rs-ok)' };

const stationIcon = (status: keyof typeof STATION_COLOR) => L.divIcon({
  className: '',
  html: `<svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="var(--rs-surface)" stroke="${STATION_COLOR[status]}" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="${STATION_COLOR[status]}"/></svg>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

export default function MapContent() {
  const { resolved } = useTheme();
  return (
    <MapContainer center={mapConfig.defaultCenter} zoom={mapConfig.defaultZoom} minZoom={mapConfig.minZoom} maxZoom={mapConfig.maxZoom} style={{ height: '100%', width: '100%' }}>
      <TileLayer key={resolved} url={mapConfig.tileUrl[resolved]} attribution={mapConfig.tileAttribution} />
      <GeoJSON data={riverRouteGeoJSON} style={{ color: 'var(--rs-series-1)', weight: 4, opacity: 0.9 }} />
      {sedimentZones.map((z) => (
        <Polygon key={z.id} positions={z.coordinates.map(([lng, lat]) => [lat, lng] as [number, number])} pathOptions={{ color: ZONE_COLOR[z.severity], fillColor: ZONE_COLOR[z.severity], weight: 2, fillOpacity: 0.14 }}>
          <Popup>
            <p className="type-panel">{z.name}</p>
            <p className="type-caption text-ink-2">Sample score {z.riskScore} of 100, {z.accumulationRate} mm/yr. No survey behind this zone.</p>
          </Popup>
        </Polygon>
      ))}
      {mockStations.map((s) => (
        <Marker key={s.id} position={[s.latitude, s.longitude]} icon={stationIcon(s.status)} alt={s.name}>
          <Popup>
            <p className="type-panel">{s.name}</p>
            <p className="type-caption text-ink-2">Demonstration station {s.code}, {s.status}. {s.sensors.length} simulated sensors. Elevation {s.elevation} m, unsourced.</p>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
