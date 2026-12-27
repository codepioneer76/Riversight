# Verification report

*Written by `src/test/verification-document.test.ts` from the calculations themselves. `npm test` fails when this page and the program disagree. Do not edit it by hand.*

## What the words mean

| Word | Meaning here |
|---|---|
| Implemented | The code exists and gives a result |
| Software verified | Tests that run with `npm test` or `npm run test:e2e` check its behaviour |
| Numerically reproduced | Its numbers were compared with numbers from outside this program and agree within a stated tolerance |
| Independently reviewed | A person other than the author has checked the method against its source. **Nothing here has reached this step** |
| Field validated | Results were compared with measurements in the river. **Nothing here has reached this step** |

## Summary

| Evidence | Source of the reference values | Compared | Result | What it does not show |
| --- | --- | --- | --- | --- |
| **The professor’s solved examples** | Not supplied | 0 | **None reproduced, because none exist here** | Everything the assignment asks for |
| CWC handbook 2012, spur and revetment (a rehearsal, not the assignment) | Printed worked examples | 2 examples, 26 values | 2 of 2 reproduced, largest difference 0.92% | That this is the method meant. Read from the text of the PDF; the printed pages could not be opened |
| FHWA HDS-4, open-channel flow | Printed worked examples | 8 examples, 20 values | 8 of 8 reproduced | That uniform flow suits a real river. Compared with pictures of the printed pages on 27 December 2026 by the AI system that wrote the program; no person has done it, so the methods stay “under review” |
| Section geometry and conveyance | HEC-RAS 6.5, US Army Corps of Engineers | 45 sections, 450 water levels | Area, perimeter and width within 0.0025%, conveyance within 0.0038% | 16 sections with ineffective flow areas are left out |
| Statistics and a trained forecast | NumPy 2, worked out separately | 5 values from 4,383 days of the Choptank River | Equal to 9 digits | That the forecast can warn of high water. See section 5: it cannot |
| Distances and areas on the map | GeographicLib, through PROJ 9.8.1 | 180 distances from 1 m to 18,000 km, 60 shapes | Distances within 0.06 mm, areas within 0.000002% | That a drawn shape is where the river is |
| UTM coordinates | PROJ 9.8.1 | 13 places | Within 0.06 mm | Other map projections, which are refused |
| Ten groups of calculation | NumPy, SciPy, GEOS and PROJ, in [independent/recalculate.py](../independent/recalculate.py) | 1153 values | All within their limits, see section 6 | That the method behind a group is the right one. The same author wrote both |
| Buffers on the map | GEOS through shapely 2.2.0 | 4 shapes | Area within 0.2% (`src/lib/geo/geo.test.ts`) |  |
| Shapefile reader | GeoJSON of the same layers by their publisher, Natural Earth | 2 layers | Same corners, apart from one that the publisher rounded |  |
| Formula reader of the design studio | Algebra worked out apart from it | 5,000 formulas made at random | Equal (`src/lib/river-training/hostile.test.ts`) | That an equation was typed in correctly |

## Every example at a glance

| Example | Source page | Inputs | Intermediate values compared | Final values compared | Largest difference | Result |
| --- | --- | --- | --- | --- | --- | --- |
| **The professor’s examples** | not supplied | – | – | – | – | **Not started** |
| cwc-2012-boulder-spur | §5.7, p. 57–58 | 10 | 9 | 7 | 0.92% | Reproduced |
| cwc-2012-revetment | §4.6, p. 43 | 9 | 6 | 4 | 0.92% | Reproduced |
| HDS-4 4.1 | p. 51 | 5 | 5 | 0 | 2.8% | Reproduced |
| HDS-4 4.1 ft | p. 52 | 5 | 5 | 0 | 0.41% | Reproduced |
| HDS-4 4.2 | pp. 53–54 | 5 | 1 | 1 | 0.84% | Reproduced |
| HDS-4 4.2 ft | pp. 55–56 | 5 | 1 | 1 | 0.2% | Reproduced |
| HDS-4 4.5 | p. 76 | 3 | 1 | 1 | 1% | Reproduced |
| HDS-4 4.8 | p. 91 | 3 | 1 | 0 | 0.1% | Reproduced |
| HDS-4 4.5 ft | p. 77 | 3 | 1 | 1 | 0.028% | Reproduced |
| HDS-4 4.8 ft | p. 93 | 3 | 1 | 0 | 0.21% | Reproduced |

A value counts as intermediate when a later step reads it.

## 1. The professor’s methodology

| Example | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| None supplied | – | – | – | **Not started** | The document has not been received. [PROFESSOR_REQUEST.md](PROFESSOR_REQUEST.md) lists what is needed |

When it arrives, each example goes in with its inputs, intermediate values and answers, and this page then lists them here by itself.

## 2. Published methods used as a rehearsal

They prove that the program can take in a real method from a document, run it with units and sources, and compare every intermediate value. **They are not known to be the assignment and do not count towards it.**

### CWC 2012: boulder spur with launching apron

**Design of boulder spur: an illustration**, §5.7, p. 57–58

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

**Design of bank revetment: an illustration**, §4.6, p. 43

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

### How much these examples prove

Single mistakes were put into copies of the method: a number 5% off, a wrong sign or operation, a neighbouring symbol. An example that lets many of them pass proves little.

| Method | Mistakes caught | Results compared | Results not tested | Tolerances wider than rounding of the last digit |
| --- | --- | --- | --- | --- |
| CWC 2012: boulder spur with launching apron | 91 of 91 | 16 of 16 | 0 | 11, because the handbook goes on with rounded values |
| CWC 2012: bank revetment with launching apron | 62 of 62 | 10 of 10 | 0 | 5, because the handbook goes on with rounded values |

Not tried: a wrong unit, an equation left out, two mistakes at once, and a mistake in the document itself. One example for each work also cannot show that the program is right for other inputs.

## 3. Open-channel hydraulics, FHWA HDS-4 (2001)

Four examples in metres and the same four in feet, which also test the conversion of units. In the version in feet, Example 4.2 holds a misprint: its equations show a width of 1.5, but its results follow only from the 5.0 ft that it gives.

### Discharge at a given depth

**Example Problem 4.1 (SI)**, p. 51

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Flow area, A | 1.5 m² | 1.5 m² | 0 m² (0%) | Within tolerance | Printed to two decimals. |
| Wetted perimeter, P | 4.24 m | 4.23607 m | 0.0039 m (0.093%) | Within tolerance | Printed to two decimals. |
| Hydraulic radius, R | 0.35 m | 0.354102 m | 0.0041 m (1.2%) | Within tolerance | Printed to two decimals. |
| Mean velocity, V | 1.36 m/s | 1.37072 m/s | 0.011 m/s (0.79%) | Within tolerance | The manual rounds R to 0.35 first, which lowers V by 0.01. |
| Discharge, Q | 2 m³/s | 2.05608 m³/s | 0.056 m³/s (2.8%) | Within tolerance | Printed to one decimal (0.05), plus 0.02 from the rounded R. |

**Example Problem 4.1 (English units)**, p. 52

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Flow area, A | 15.52 ft² | 15.52 ft² | 0 ft² (0%) | Within tolerance | Printed to two decimals. |
| Wetted perimeter, P | 13.66 ft | 13.6554 ft | 0.0046 ft (0.034%) | Within tolerance | Printed to two decimals. |
| Hydraulic radius, R | 1.14 ft | 1.13655 ft | 0.0035 ft (0.3%) | Within tolerance | Printed to two decimals. |
| Mean velocity, V | 4.45 ft/s | 4.43183 ft/s | 0.018 ft/s (0.41%) | Within tolerance | The manual uses 1.49 for 1.4859 (0.012 ft/s), rounds R to 1.14 first (0.009) and prints two decimals (0.005). |
| Discharge, Q | 69.06 ft³/s | 68.7821 ft³/s | 0.28 ft³/s (0.4%) | Within tolerance | The tolerance of the velocity, 0.03 ft/s, times the area of 15.52 ft². |

### Normal depth for a given discharge

**Example Problem 4.2 (SI)**, pp. 53–54

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Normal depth, y | 0.6 m | 0.603943 m | 0.0039 m (0.66%) | Within tolerance | Trial and error in 0.1 m steps; the manual accepts 2.96 for 3.0 m³/s. |
| Mean velocity, V | 1.85 m/s | 1.8344 m/s | 0.016 m/s (0.84%) | Within tolerance | The manual divides by the area at the trial depth of 0.60 m. |

**Example Problem 4.2 (English units)**, pp. 55–56

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Normal depth, y | 1.96 ft | 1.96182 ft | 0.0018 ft (0.093%) | Within tolerance | Trial and error to two decimals; the manual accepts 105.11 for 105 ft³/s and uses 1.49. |
| Mean velocity, V | 6.01 ft/s | 5.99777 ft/s | 0.012 ft/s (0.2%) | Within tolerance | The manual divides by the area at the trial depth, where 0.01 ft changes the velocity by 0.045 ft/s. |

### Critical depth for a given discharge

**Example Problem 4.5 (SI)**, p. 76

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Critical depth, yc | 0.6 m | 0.600037 m | 0.000037 m (0.0061%) | Within tolerance | Trial depth printed to one decimal. |
| Critical velocity, Vc | 2.3 m/s | 2.32308 m/s | 0.023 m/s (1%) | Within tolerance | Printed to one decimal. |

**Example Problem 4.8 (SI), critical depth**, p. 91

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Critical depth, yc | 1.36 m | 1.35858 m | 0.0014 m (0.1%) | Within tolerance | Printed to two decimals. |

**Example Problem 4.5 (English units)**, p. 77

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Critical depth, yc | 1.95 ft | 1.9502 ft | 0.0002 ft (0.01%) | Within tolerance | Printed to two decimals. |
| Critical velocity, Vc | 7.59 ft/s | 7.59216 ft/s | 0.0022 ft/s (0.028%) | Within tolerance | Printed to two decimals (0.005), from a hydraulic depth rounded to 1.79 ft (0.01). |

**Example Problem 4.8 (English units), critical depth**, p. 93

| Example value | Reference | Software result | Difference | Status | Explanation |
| --- | --- | --- | --- | --- | --- |
| Critical depth, yc | 4.52 ft | 4.52938 ft | 0.0094 ft (0.21%) | Within tolerance | The manual cuts off after two decimals: its own numbers give 4.529 and it prints 4.52. |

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
| Mean error of the trained model 1 day ahead, m³/s | 1.46550834 | 1.46550834 | 0 | Equal |
| 3 days ahead | 2.64645315 | 2.64645315 | 0 | Equal |
| 7 days ahead | 3.07259152 | 3.07259152 | 0 | Equal |

**How good is the forecast?** Smaller mean error than the simple guess that nothing changes, over 1,295 forecasts of days it had not seen:

|  | 1 day ahead | 3 days ahead | 7 days ahead |
| --- | --- | --- | --- |
| On the values as measured | no gain | 0.97% smaller | 1.6% smaller |
| On logarithms, which the validation years chose | 21% smaller | 27% smaller | 30% smaller |
| The same, by root mean square error, which floods rule | 2.1% smaller | 24% smaller | 26% smaller |
| The same, on the tenth of the days before the greatest rises | 9.4% smaller | – | 0.91% LARGER |

So it is a fair guide to an ordinary week and **no warning of a flood**: before a rise it knows hardly more than anyone who looks at the gauge. Its band was meant to hold 80% of the readings; it held 75%, and 75% when the river was high. How this was found out, and what else was tried: [PREDICTIVE_ANALYTICS.md](PREDICTIVE_ANALYTICS.md).

## 6. Worked out a second time, by other routes

[independent/recalculate.py](../independent/recalculate.py) is a separate program in Python. It never calls or reads the code of RIVERSIGHT, and where a library has the operation, the library does it (Python 3.13.18, NumPy 2.5.3, SciPy 1.18.1, shapely 2.2.0 with GEOS 3.14.1, PROJ 9.8.1). The first survey is real ground, the geometry of the model of section 4. The second survey, the concentrations and the pressures are invented.

| Group | How it was done there | Values | Largest difference | Allowed |
| --- | --- | --- | --- | --- |
| Open-channel hydraulics (HDS-4), every step of eight examples | Polygons for the section, Brent’s method for the normal depth, least specific energy for the critical depth. The program stops within 0.1 mm of depth | 22 | 1.2e-4 | 2e-4 |
| CWC handbook 2012, every step of two examples | Written again from the equations, in degrees and cube roots | 26 | below 0.000000001 | 1e-12 |
| Change between two surveys | Areas gained and lost cut out as polygons (GEOS), volumes by NumPy | 82 | below 0.000000001 | 1e-9 |
| Zones of change | Runs of sections labelled in an array (SciPy) | 10 | below 0.000000001 | 1e-9 |
| Navigable depth along a reach | The level is raised until a stretch of the wanted width is free | 20 | below 0.000000001 | 1e-8 |
| Shape of a spur in a section | The wall as a box, cut with the water as polygons (GEOS) | 240 | 1.7e-7 | 1e-5 |
| Suspended load and grain sizes | Sums and interpolation by NumPy, on base-10 logarithms | 11 | below 0.000000001 | 1e-10 |
| Pressure pulses, crossings and trailing mean | Runs labelled in an array (SciPy), slopes and a convolution by NumPy | 502 | below 0.000000001 | 1e-10 |
| Distances on the map, in metres | Geodesics of GeographicLib, through PROJ, from 1 m to 18,000 km | 180 | 5.7e-5 | 1e-3 |
| Areas on the map | Sides straight in longitude and latitude, cut into 200 pieces each, then GeographicLib through PROJ; up to 50 km across. The pieces themselves leave 2e-8 | 60 | 1.9e-8 | 1e-7 |

Differences are relative for values above 1 and absolute below. **This comparison found two faults.** The area that a sketched wall covers was up to 0.09 m² too large in 9 of 40 cases, where the ground rises through the crest. Areas on the map took their sides as straight on another kind of map than GeoJSON does, which changed shapes 50 km across by up to 0.06%. Both have been corrected.

## 7. How far each group has come

Fifteen groups of calculation. **9 of 15 (60%)** were compared with figures that others published or that other software produced: the rows of the summary, without the professor's method and without the recalculation. **14 of 15** were worked out a second time or compared with outside figures. The one left is the professor's method, which does not exist here.

| Group | Outside figures | Recalculated |
|---|---|---|
| The professor's method | No, not supplied | No |
| Change between two surveys, and zones of deposition or erosion | No | Yes |
| Navigable depth along a reach | No | Yes |
| Geometry of a spur in a section | No | Yes |
| Sediment load and grain size | No | Yes |
| Pressure pulses | No | Yes |
| The other nine, in the summary above | Yes | Three of them also here |

- The synthetic river and its readings are invented for demonstration and describe no real place.
- No result has been compared with a measurement in the river that the project is about.
