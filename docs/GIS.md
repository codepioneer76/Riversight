# Maps and positions

GIS studio works with vector layers in the browser. The code is in `src/lib/geo/` (calculations), `src/features/map/` (the map) and `src/features/gis/` (the workspace).

## Coordinates

| Question | Answer |
|---|---|
| Kept as | Longitude and latitude, WGS 84 (EPSG:4326) |
| Read as | The same, or WGS 84 / UTM zones 1 to 60, north and south (EPSG:32601–32660, 32701–32760) |
| Chosen how | From the file when it names its system. Otherwise you choose. Numbers that cannot be degrees stop the import with a question |
| Not converted | Everest 1830, Indian 1975, NAD 27, State Plane and other datums or grids. A surveyor or a program such as QGIS must convert them first. Everest and WGS 84 differ by hundreds of metres in India |
| Heights | Never converted. Two surveys must share one height reference |

## Files

| In | Notes |
|---|---|
| GeoJSON | With holes, several parts, and the old `crs` member |
| KML | Points, lines and areas with their names and data. No KMZ, pictures or styles |
| Shapefile | `.shp` with `.dbf`, `.prj` and `.cpg` when they exist, chosen together. Bodies with several rings are told apart from holes |
| CSV of points | Columns for position, all others kept as properties |

Limits: 8 MB, 5,000 features and 100,000 points for each file; 20 layers. **Out:** each layer or the whole map as GeoJSON, charts and the report as described in [USER_GUIDE.md](USER_GUIDE.md).

## What it works out, and how it was checked against other programs

| Calculation | Compared with | Agreement |
|---|---|---|
| Distance on the ellipsoid | GeographicLib through PROJ 9.8.1, 180 distances from 1 m to 18,000 km | 0.06 mm at worst |
| Area | The same, 60 shapes up to 50 km across | 0.000002% |
| Longitude and latitude to UTM and back | PROJ 9.8.1 at 13 places | 0.06 mm at worst |
| Buffer, overlay | GEOS, through shapely | 0.2% of the area. A circle has 64 sides |
| Shapefile reader | Natural Earth, which publishes the same shapes as GeoJSON | Identical |
| Surface between points | The formula in NumPy | Rounding of the computer |

Figures of each case: [VERIFICATION.md](VERIFICATION.md). Formulas and limits: [methods.md](methods.md).

## Depth of a survey on the map

A survey needs positions for its points. The water surface comes from a level and a fall that you enter. The depth is the level less the bed, joined by straight lines between sections.
Between sections nothing was measured, so a wide spacing makes a smooth picture of something unknown.

## The background map

| | |
|---|---|
| Service | OpenStreetMap's own tiles (`tile.openstreetmap.org`). No key |
| Terms | Free and shared, no guarantee, no bulk download. The credit “© OpenStreetMap contributors” stays visible on the map |
| For heavy public use | Choose a paid or own service with `NEXT_PUBLIC_TILE_URL`; see [deployment.md](deployment.md) |
| Without the internet | A coordinate grid replaces it. Layers, measuring and calculations go on |
| **Tested** | Only with a picture of our own in place of the tiles, because the test computer cannot reach OpenStreetMap. Requests, credit, failure and fallback were tested; **real tiles were not seen from there** |

Right coordinates and a working map service are two different things. The first was compared with other programs. The second depends on a service that is not ours.

## Not provided

Raster layers, GeoTIFF, satellite pictures, WMS, terrain, routing, printing to scale, editing of single points in imported layers, and a database of maps.
