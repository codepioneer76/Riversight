# Verification report

*Written by `src/test/verification-document.test.ts` from the calculations themselves. `npm test` fails when this page and the program disagree. Do not edit it by hand.*

## What the words mean

| Word | Meaning here |
|---|---|
| Implemented | The code exists and gives a result |
| Tested | A test that runs with `npm test` or `npm run test:e2e` checks its behaviour |
| Numerically verified | Its numbers were compared with numbers from outside this program and agree within a stated tolerance |
| Independently validated | Someone other than the author has checked the method against its source, or the result against a river. **Nothing here has reached this step** |

## Summary

| Evidence | Source of the reference values | Compared | Result | What it does not show |
| --- | --- | --- | --- | --- |
| **The professor’s solved examples** | Not supplied | 0 | **None reproduced, because none exist here** | Everything the assignment asks for |
| CWC handbook 2012, spur and revetment (a rehearsal, not the assignment) | Printed worked examples | 2 examples, 26 values | 2 of 2 reproduced, largest difference 0.92% | That this is the method meant. Read from the text of the PDF; nobody has compared it with the printed page |
| FHWA HDS-4, open-channel flow | Printed worked examples | 4 examples, 10 values | 4 of 4 reproduced | The same: read from text, so the methods stay “under review” |
| Section geometry and conveyance | HEC-RAS 6.5, US Army Corps of Engineers | 45 sections, 450 water levels | Area, perimeter and width within 0.0025%, conveyance within 0.0038% | 16 sections with ineffective flow areas are left out |
| Statistics and a trained forecast | NumPy 2, worked out separately | 5 values from 4,383 days of the Choptank River | Equal to 9 digits | That the forecast is useful. See below: it gains little |
| UTM coordinates | PROJ 9.8.1 | 13 places | Within 0.06 mm | Other map projections, which are refused |
| Buffers on the map | GEOS through shapely 2.2.0 | 4 shapes | Area within 0.2% (`src/lib/geo/geo.test.ts`) |  |
| Shapefile reader | GeoJSON of the same layers by their publisher, Natural Earth | 2 layers | Same corners, apart from one that the publisher rounded |  |
| Formula reader of the design studio | Algebra worked out apart from it | 5,000 formulas made at random | Equal (`src/lib/river-training/hostile.test.ts`) | That an equation was typed in correctly |

## 1. The professor’s methodology

| Example | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| None supplied | – | – | – | **Not started** | The document has not been received. [PROFESSOR_REQUEST.md](PROFESSOR_REQUEST.md) lists what is needed |

When it arrives, each example goes in with its inputs, intermediate values and answers, and this page then lists them here by itself.

## 2. Published methods used as a rehearsal

They prove that the program can take in a real method from a document, run it with units and sources, and compare every intermediate value. **They are not known to be the assignment and do not count towards it.**

### CWC 2012: boulder spur with launching apron

**Design of boulder spur: an illustration**, §5.7, p. 58–59

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Silt factor, f | 0.96 | 0.963992 | 0.004 (0.42%) | Within tolerance | Printed to two decimals. |
| Factor for the slope of the bank, K | 0.447 | 0.447529 | 0.00053 (0.12%) | Within tolerance | Printed to three decimals, cut off and not rounded. |
| Weight of a stone, W | 22.349 kg | 22.3229 kg | 0.026 kg (0.12%) | Within tolerance | The handbook goes on with K = 0.447, cut off after three decimals. That alone changes the weight by 0.12 %. |
| Size of a stone, Ds | 0.25 m | 0.252303 m | 0.0023 m (0.92%) | Within tolerance | Printed to two decimals. |
| Least thickness of the pitching, against uplift, t | 0.28 m | 0.278009 m | 0.002 m (0.71%) | Within tolerance | Printed to two decimals. |
| Thickness of the pitching, as adopted, T | 0.6 m | 0.6 m | 0 m (0%) | Within tolerance | Printed to two decimals. |
| Depth of scour below the high flood level, D | 13.015 m | 12.9971 m | 0.018 m (0.14%) | Within tolerance | The handbook goes on with f = 0.96, rounded from 0.9640. That alone changes the depth by 0.14 %. |
| Scour below flood level at the nose, Dn | 26.03 m | 25.9942 m | 0.036 m (0.14%) | Within tolerance | The handbook goes on with f = 0.96, rounded from 0.9640. That alone changes the depth by 0.14 %. |
| Scour below flood level from nose to shank, and the first 30 to 60 m upstream, Dt | 19.523 m | 19.4957 m | 0.027 m (0.14%) | Within tolerance | The handbook goes on with f = 0.96, rounded from 0.9640. That alone changes the depth by 0.14 %. |
| Scour below flood level in the next 30 to 60 m upstream, Du | 13.015 m | 12.9971 m | 0.018 m (0.14%) | Within tolerance | The handbook goes on with f = 0.96, rounded from 0.9640. That alone changes the depth by 0.14 %. |
| Scour below flood level from nose to shank, and the first 15 to 30 m downstream, Dd | 13.015 m | 12.9971 m | 0.018 m (0.14%) | Within tolerance | The handbook goes on with f = 0.96, rounded from 0.9640. That alone changes the depth by 0.14 %. |
| Width of the apron at the nose, An | 33.045 m | 32.9913 m | 0.054 m (0.16%) | Within tolerance | Follows from D, whose rounding weighs more after 4 m are taken away. |
| Width of the apron from nose to shank, At | 23.285 m | 23.2435 m | 0.042 m (0.18%) | Within tolerance | Follows from D, whose rounding weighs more after 4 m are taken away. |
| Width of the apron in the next 30 to 60 m upstream, Au | 9.015 m | 8.99711 m | 0.018 m (0.2%) | Within tolerance | Follows from D, whose rounding weighs more after 4 m are taken away. |
| Width of the apron in the first 15 to 30 m downstream, Ad | 9.015 m | 8.99711 m | 0.018 m (0.2%) | Within tolerance | Follows from D, whose rounding weighs more after 4 m are taken away. |
| Thickness of the launching apron, Ta | 0.9 m | 0.9 m | 0 m (0%) | Within tolerance | Printed to three decimals. |

### CWC 2012: bank revetment with launching apron

**Design of bank revetment: an illustration**, §4.6, p. 43–44

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Silt factor, f | 0.96 | 0.963992 | 0.004 (0.42%) | Within tolerance | Printed to two decimals. |
| Factor for the slope of the bank, K | 0.447 | 0.447529 | 0.00053 (0.12%) | Within tolerance | Printed to three decimals, cut off and not rounded. |
| Weight of a stone, W | 22.349 kg | 22.3229 kg | 0.026 kg (0.12%) | Within tolerance | The handbook goes on with K = 0.447, cut off after three decimals. That alone changes the weight by 0.12 %. |
| Size of a stone, Ds | 0.25 m | 0.252303 m | 0.0023 m (0.92%) | Within tolerance | Printed to two decimals. |
| Least thickness of the pitching, against uplift, t | 0.28 m | 0.278009 m | 0.002 m (0.71%) | Within tolerance | Printed to two decimals. |
| Thickness of the pitching, as adopted, T | 0.6 m | 0.6 m | 0 m (0%) | Within tolerance | Printed to two decimals. |
| Depth of scour below the high flood level, D | 13.015 m | 12.9971 m | 0.018 m (0.14%) | Within tolerance | The handbook goes on with f = 0.96, rounded from 0.9640. That alone changes the depth by 0.14 %. |
| Greatest depth of scour below the high flood level, Dmax | 19.523 m | 19.4957 m | 0.027 m (0.14%) | Within tolerance | The handbook goes on with f = 0.96, rounded from 0.9640. That alone changes the depth by 0.14 %. |
| Width of the launching apron, A | 23.285 m | 23.2435 m | 0.042 m (0.18%) | Within tolerance | Follows from D, whose rounding weighs more after 4 m are taken away. |
| Thickness of the launching apron, Ta | 0.9 m | 0.9 m | 0 m (0%) | Within tolerance | Printed to three decimals. |

## 3. Open-channel hydraulics, FHWA HDS-4 (2001)

### Discharge at a given depth

**Example Problem 4.1 (SI)**, p. 52

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Flow area, A | 1.5 m² | 1.5 m² | 0 m² (0%) | Within tolerance | Printed to two decimals. |
| Wetted perimeter, P | 4.24 m | 4.23607 m | 0.0039 m (0.093%) | Within tolerance | Printed to two decimals. |
| Hydraulic radius, R | 0.35 m | 0.354102 m | 0.0041 m (1.2%) | Within tolerance | Printed to two decimals. |
| Mean velocity, V | 1.36 m/s | 1.37072 m/s | 0.011 m/s (0.79%) | Within tolerance | The manual rounds R to 0.35 first, which lowers V by 0.01. |
| Discharge, Q | 2 m³/s | 2.05608 m³/s | 0.056 m³/s (2.8%) | Within tolerance | Printed to one decimal (0.05), plus 0.02 from the rounded R. |

### Normal depth for a given discharge

**Example Problem 4.2 (SI)**, pp. 54–55

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Normal depth, y | 0.6 m | 0.603943 m | 0.0039 m (0.66%) | Within tolerance | Trial and error in 0.1 m steps; the manual accepts 2.96 for 3.0 m³/s. |
| Mean velocity, V | 1.85 m/s | 1.8344 m/s | 0.016 m/s (0.84%) | Within tolerance | The manual divides by the area at the trial depth of 0.60 m. |

### Critical depth for a given discharge

**Example Problem 4.5 (SI)**, p. 77

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Critical depth, yc | 0.6 m | 0.600037 m | 0.000037 m (0.0061%) | Within tolerance | Trial depth printed to one decimal. |
| Critical velocity, Vc | 2.3 m/s | 2.32308 m/s | 0.023 m/s (1%) | Within tolerance | Printed to one decimal. |

**Example Problem 4.8 (SI), critical depth**, pp. 92–93

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Critical depth, yc | 1.36 m | 1.35858 m | 0.0014 m (0.1%) | Within tolerance | Printed to two decimals. |

## 4. Cross-sections against HEC-RAS 6.5

The White River at Muncie, Indiana, from an example model of HEC-RAS (geometry of a model, not a hydrographic survey). HEC-RAS counts the water standing against a vertical wall at the ends of an overtopped section. RIVERSIGHT does not, and says so on screen, so that height is added before the perimeters are compared.

| Quantity | Compared at | Largest difference |
| --- | --- | --- |
| Flow area | 450 | 0.0025% |
| Wetted perimeter | 450 | 0.0012% |
| Top width | 450 | 0.0012% |
| Conveyance of the main channel (Manning) | 450 | 0.0038% |

## 5. A real river record

Choptank River near Greensboro, Maryland, US Geological Survey station 01491000, daily discharge from October 1999 to September 2011. Public domain.

| Quantity | NumPy | RIVERSIGHT | Difference | Status |
| --- | --- | --- | --- | --- |
| Mean discharge, m³/s | 4.59331209 | 4.59331209 | 0 | Equal |
| Median discharge, m³/s | 2.63346671 | 2.63346671 | 0 | Equal |
| Mean error of the trained model 1 day ahead, m³/s | 1.87048618 | 1.87048618 | 0 | Equal |
| 3 days ahead | 3.47394709 | 3.47394709 | 0 | Equal |
| 7 days ahead | 4.06242928 | 4.06242928 | 0 | Equal |

**How good is the forecast?** Against the simple guess that nothing changes, over 1,295 forecasts of days it had not seen, the model is 0.23% worse 1 day ahead, 3.9% better 3 days ahead, 7.4% better 7 days ahead. The program shows this beside the forecast and does not call it useful.

## 6. Not verified against anything outside

Eight groups of calculation were compared with outside values: the rows of the summary after the first. These six were not, so **8 of 14 groups, or 57%,** are numerically verified:

1. The professor's method, which does not exist here
2. Change between two surveys, and zones of deposition or erosion
3. Navigable depth along a reach
4. Geometry and volume of a spur
5. Sediment load and grain size
6. Pressure pulses

Tests check that the last five do what `docs/methods.md` says, on cases that can be worked out by hand. No outside figure was at hand to compare them with.

- The synthetic river and its readings are invented for demonstration and describe no real place.
- No result has been compared with a measurement in the river that the project is about.
