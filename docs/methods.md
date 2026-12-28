# How RIVERSIGHT calculates

Every method here is general arithmetic, statistics or a published formula. None is a river training design method.

## Data

| Rule | Where |
|---|---|
| A view shows simulated readings or imported ones, never both | `src/lib/series/archive.ts` |
| Demonstration limits judge simulated readings only. Imported readings are judged only by rules you write; without one they show "No rule" | `src/lib/rules/rules.ts` |
| Missing readings stay missing. Nothing is filled in, and lines break at a gap | `archive.ts` |
| A gap is a break of 1.9 times the usual step or more, which means at least one reading is missing. The usual step is the middle one of all steps | `archive.ts` |
| A column joins the shared views only when its measure and unit are stated. Conversion factors are exact | `src/lib/series/metricUnits.ts` |
| Times need a stated zone, either in the file or chosen on import. Day-first and month-first dates are confirmed by you | `src/lib/datasets/timeSeries.ts` |
| Statistics use every reading in the range. Charts may draw fewer points, but every point drawn is a real reading | `archive.ts`, `prepare.ts` |
| Limits on one file: 8 MB and 50,000 rows for tables; 8 MB, 5,000 features and 100,000 points for map files | `csv.ts`, `geojson.ts` |

Settings, imports and results are kept in this browser only. Clearing the browser's site data deletes them, so download a backup.

## Maps

| Quantity | Method | Limit |
|---|---|---|
| Distance | Vincenty's inverse formula on WGS 84 (Survey Review 23, 1975) | Agrees with GeographicLib to 0.06 mm over 1 m to 18,000 km. Falls back to a sphere for places almost opposite each other |
| Area | Equal-area sphere of WGS 84 (Snyder, USGS Professional Paper 1395, equations 3-11 to 3-13) | Sides are straight in longitude and latitude, as GeoJSON defines them. Agrees with GeographicLib to 0.000002%. Joined by the shortest way over the ground instead, a shape 50 km across would differ by up to 0.08% |
| Moving a point | The ellipsoid's radii at that latitude | A few kilometres |
| UTM | Krüger's series to sixth order (Karney, Journal of Geodesy 85, 2011) | Agrees with PROJ 9.8.1 to 0.06 mm at 13 places. WGS 84 only: positions on Everest 1830 or another datum must be converted by a surveyor first |
| Buffer | Union of the ground within a distance, on a transverse Mercator plane through the middle of the data | Agrees with GEOS to 0.2% of the area in four cases. Up to 6° of longitude and 100 km |
| Overlay | Common, joined or remaining area of two layers (polygon-clipping library) | Sides are straight in longitude and latitude, as GeoJSON defines them |
| Surface between points | Inverse distance weighting (Shepard 1968), power chosen by you | Never outside the points. The average error, found by leaving out one point at a time, is shown before you use it. It knows nothing of the river's direction |
| Depth on the map | Water level less the bed, joined by straight lines between surveyed sections | The water surface falls evenly from a level that you enter, by a fall that you enter (0 is a level surface). Needs a survey with positions |

These are distances over the ellipsoid, not over the ground. Accuracy is that of the drawing: the river line is good to 50 to 100 m.

## History and forecasts

- **Exceedance** uses rank ÷ (n + 1), the Weibull plotting position.
- **Hourly, daily, weekly and monthly values** follow the times of the readings, and state the share of expected readings present.
- **Delay between stations** is the shift with the highest correlation. It shows that two series move together, not why.
- **Data checks** flag repeated values, sudden jumps and gaps. They change nothing. Leaving flagged readings out is your choice.
- **Forecast methods:** no change, last cycle, straight line, damped trend (Holt), autoregression on changes. Constants may be chosen
  on the earlier part of the range. Error is measured on the later part only, and each forecast sees only values before it.
- **Trained models** are ridge regressions. For each step ahead, they predict the change of the target from the present value of every
  chosen series and its differences from earlier values. Inputs are put on one scale with the mean and spread of the training part.
  - The model works on the values or on their logarithms. On logarithms a few floods weigh less, and the band is a share of the forecast instead of one width.
  - The range is cut by time into training, validation (the last quarter of the training share) and test. The penalty, out of seven, and the scale are the best
    on the validation part, whose errors also give the band. The test part is used once, for the reported error.
  - The model is compared with "no change" and with every simple method on the same test part, and trained again without each input.
  - Missing readings are never filled: a start time that needs one is passed over and counted.
  - A forecast says so when an input lies more than a tenth of its training range beyond that range.
  - A model trained on simulated curves is marked, and refused on imported readings.
- No forecast uses river physics. **They are not flood or navigation warnings.** On a real record, the Choptank River, the model's error is 21% smaller than that of “no change” a day
  ahead and 30% a week ahead, but hardly smaller before the river rises ([PREDICTIVE_ANALYTICS.md](PREDICTIVE_ANALYTICS.md)).

## River analysis

| Quantity | Method | Limit |
|---|---|---|
| Section area, width and perimeter | Plane geometry between surveyed points | Nothing is known between points |
| Discharge in the rating curve | Manning's equation, FHWA HDS-4 (2001), eq. 17 | Uniform flow, one roughness for the whole section |
| Comparison with gaugings | Calculated minus measured at the same water level | Needs the elevation of the gauge zero |
| Suspended load | Concentration × discharge, summed by the trapezoidal rule | Nothing is added across a gap. Assumes the sample stands for the whole section |
| Grain sizes | Linear interpolation on the logarithm of size | Never outside the measured range |
| Change between surveys | Areas gained and lost at sections with the same chainage, then the trapezoidal rule | Both surveys need the same height reference |
| Zones of deposition or erosion | Neighbouring sections whose change is at least the limit you enter | The program suggests no limit. Survey error is not included |
| Pressure pulses | Runs above a baseline you choose | Describes the series. No pipe, wave or pump model |

## Decisions and risks

You write the question, the criteria, their limits and the source of each limit. The program looks up the values and compares. A criterion
without a value, a limit or a source cannot be judged, and is never taken as met. Classes of risk are read from a table that you fill in from
your own manual. The program offers no criterion, limit or scale, works out no probability, and calls every outcome preliminary.

## Corrections and versions

A reading can be left out or replaced only with a reason, and what stood there is kept beside it. The ten latest earlier contents of each
dataset are kept, 100 for all datasets together, and any of them can be brought back.

## Scenarios

A scenario rescales the drawn curves of the synthetic record. "Which setting matters most" lowers and raises one setting at a time
and recalculates. It says how the drawing responds, not how a river would.
