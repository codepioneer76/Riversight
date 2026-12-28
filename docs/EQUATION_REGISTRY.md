# Equation registry

*Written by `src/test/equation-registry.test.ts` from the methods themselves. Do not edit it by hand.*

Every equation that RIVERSIGHT calculates, in three groups. **No equation of the professor's methodology is among them, because the document has not been supplied.**

| Group | Equations | Source | Counts for the assignment |
|---|---|---|---|
| RTW, the professor's methodology | **0** | Not supplied | Yes |
| HYD, open-channel hydraulics | 10 | FHWA HDS-4, August 2001 | No |
| CWC, a published spur and revetment, as a rehearsal | 20 | Central Water Commission, June 2012 | No |
| GEN, geometry, statistics, maps and series | 20 | See each one | No |

## RTW: river training works, the assignment

Every field stays empty until the document is here. An entry is complete only when all twelve are filled.

| Field | Entry |
| --- | --- |
| Equation ID | RTW-01 onwards, in the order of the document |
| Source reference | Not supplied |
| Notation | Not supplied |
| Original equation | Not supplied |
| As calculated | Not supplied |
| Variables and units | Not supplied |
| Input ranges | Not supplied |
| Coefficients and their source | Not supplied |
| Implementation | Not supplied |
| Unit tests | Not supplied |
| Worked examples | Not supplied |
| Verification status | Blocked: M1 and M2 in MISSING_REQUIREMENTS.md |

## HYD and CWC: equations from a document

### HYD-01: Flow area

| Field | Entry |
| --- | --- |
| Equation ID | HYD-01 |
| Source reference | Introduction to Highway Hydraulics, Hydraulic Design Series No. 4 (FHWA-NHI-01-019), 2001, p. 51 |
| Notation | A |
| Original equation | A = (B + z·y)·y |
| As calculated | The same, in TypeScript with full precision |
| Variables and units | A: Flow area, m². From B: Bottom width, m; z: Side slope, horizontal to 1 vertical, no unit; y: Flow depth, m |
| Input ranges | B at least 0 m; z at least 0; y more than 0 m |
| Coefficients and their source | None |
| Implementation | `src/lib/hydraulics/hds4.ts` |
| Unit tests | `src/lib/core.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Example Problem 4.1 (SI), p. 51: printed 1.5, calculated 1.5 m²; Example Problem 4.1 (English units), p. 52: printed 15.52, calculated 15.52 ft² |
| Verification status | Numerically reproduced. Page compared with its picture by the author, not by a second person |

### HYD-02: Wetted perimeter

| Field | Entry |
| --- | --- |
| Equation ID | HYD-02 |
| Source reference | Introduction to Highway Hydraulics, Hydraulic Design Series No. 4 (FHWA-NHI-01-019), 2001, p. 51 |
| Notation | P |
| Original equation | P = B + 2y·√(1 + z²) |
| As calculated | The same, in TypeScript with full precision |
| Variables and units | P: Wetted perimeter, m. From B: Bottom width, m; z: Side slope, horizontal to 1 vertical, no unit; y: Flow depth, m |
| Input ranges | B at least 0 m; z at least 0; y more than 0 m |
| Coefficients and their source | None |
| Implementation | `src/lib/hydraulics/hds4.ts` |
| Unit tests | `src/lib/core.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Example Problem 4.1 (SI), p. 51: printed 4.24, calculated 4.23607 m; Example Problem 4.1 (English units), p. 52: printed 13.66, calculated 13.6554 ft |
| Verification status | Numerically reproduced. Page compared with its picture by the author, not by a second person |

### HYD-03: Hydraulic radius

| Field | Entry |
| --- | --- |
| Equation ID | HYD-03 |
| Source reference | Introduction to Highway Hydraulics, Hydraulic Design Series No. 4 (FHWA-NHI-01-019), 2001, p. 48, Eq. 15 |
| Notation | R |
| Original equation | R = A / P |
| As calculated | The same, in TypeScript with full precision |
| Variables and units | R: Hydraulic radius, m. From A: Flow area, m²; P: Wetted perimeter, m |
| Input ranges | None stated for its inputs |
| Coefficients and their source | None |
| Implementation | `src/lib/hydraulics/hds4.ts` |
| Unit tests | `src/lib/core.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Example Problem 4.1 (SI), p. 51: printed 0.35, calculated 0.354102 m; Example Problem 4.1 (English units), p. 52: printed 1.14, calculated 1.13655 ft |
| Verification status | Numerically reproduced. Page compared with its picture by the author, not by a second person |

### HYD-04: Mean velocity (Manning)

| Field | Entry |
| --- | --- |
| Equation ID | HYD-04 |
| Source reference | Introduction to Highway Hydraulics, Hydraulic Design Series No. 4 (FHWA-NHI-01-019), 2001, p. 47, Eq. 13 |
| Notation | V |
| Original equation | V = (1/n)·R^(2/3)·S^(1/2) |
| As calculated | The same, in TypeScript with full precision |
| Variables and units | V: Mean velocity, m/s. From R: Hydraulic radius, m; n: Manning roughness, s/m^(1/3); S: Energy slope (bed slope in uniform flow), no unit |
| Input ranges | n more than 0 s/m^(1/3); S more than 0 |
| Coefficients and their source | Ku = 1 for metric units, p. 47. Inputs in feet are converted first |
| Implementation | `src/lib/hydraulics/hds4.ts` |
| Unit tests | `src/lib/core.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Example Problem 4.1 (SI), p. 51: printed 1.36, calculated 1.37072 m/s; Example Problem 4.1 (English units), p. 52: printed 4.45, calculated 4.43183 ft/s |
| Verification status | Numerically reproduced. Page compared with its picture by the author, not by a second person |

### HYD-05: Discharge

| Field | Entry |
| --- | --- |
| Equation ID | HYD-05 |
| Source reference | Introduction to Highway Hydraulics, Hydraulic Design Series No. 4 (FHWA-NHI-01-019), 2001, p. 24, Eq. 3 |
| Notation | Q |
| Original equation | Q = V·A |
| As calculated | The same, in TypeScript with full precision |
| Variables and units | Q: Discharge, m³/s. From V: Mean velocity, m/s; A: Flow area, m² |
| Input ranges | None stated for its inputs |
| Coefficients and their source | None |
| Implementation | `src/lib/hydraulics/hds4.ts` |
| Unit tests | `src/lib/core.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Example Problem 4.1 (SI), p. 51: printed 2, calculated 2.05608 m³/s; Example Problem 4.1 (English units), p. 52: printed 69.06, calculated 68.7821 ft³/s |
| Verification status | Numerically reproduced. Page compared with its picture by the author, not by a second person |

### HYD-06: Froude number

| Field | Entry |
| --- | --- |
| Equation ID | HYD-06 |
| Source reference | Introduction to Highway Hydraulics, Hydraulic Design Series No. 4 (FHWA-NHI-01-019), 2001, p. 75, Eq. 36 |
| Notation | Fr |
| Original equation | Fr = √(Q²·T / (g·A³)),  T = B + 2z·y |
| As calculated | The same, in TypeScript with full precision |
| Variables and units | Fr: Froude number, no unit. From Q: Discharge, m³/s; A: Flow area, m²; B: Bottom width, m; z: Side slope, horizontal to 1 vertical, no unit; y: Flow depth, m |
| Input ranges | B at least 0 m; z at least 0; y more than 0 m |
| Coefficients and their source | g = 9.81 m/s², as in the metric examples |
| Implementation | `src/lib/hydraulics/hds4.ts` |
| Unit tests | `src/lib/core.test.ts`, `src/test/independent.test.ts` |
| Worked examples | No printed value of this step |
| Verification status | Tested, but no printed value to compare |

### HYD-07: Normal depth (Manning), by iteration

| Field | Entry |
| --- | --- |
| Equation ID | HYD-07 |
| Source reference | Introduction to Highway Hydraulics, Hydraulic Design Series No. 4 (FHWA-NHI-01-019), 2001, p. 49, Eq. 17 |
| Notation | y |
| Original equation | Q = (1/n)·A·R^(2/3)·S^(1/2), solved for y |
| As calculated | The same, in TypeScript with full precision |
| Variables and units | y: Normal depth, m. From B: Bottom width, m; z: Side slope, horizontal to 1 vertical, no unit; n: Manning roughness, s/m^(1/3); S: Energy slope (bed slope in uniform flow), no unit; Q: Discharge, m³/s |
| Input ranges | B at least 0 m; z at least 0; n more than 0 s/m^(1/3); S more than 0; Q more than 0 m³/s |
| Coefficients and their source | Ku = 1 for metric units, p. 47. Inputs in feet are converted first |
| Implementation | `src/lib/hydraulics/hds4.ts` |
| Unit tests | `src/lib/core.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Example Problem 4.2 (SI), pp. 53–54: printed 0.6, calculated 0.603943 m; Example Problem 4.2 (English units), pp. 55–56: printed 1.96, calculated 1.96182 ft |
| Verification status | Numerically reproduced. Page compared with its picture by the author, not by a second person |

### HYD-08: Mean velocity

| Field | Entry |
| --- | --- |
| Equation ID | HYD-08 |
| Source reference | Introduction to Highway Hydraulics, Hydraulic Design Series No. 4 (FHWA-NHI-01-019), 2001, p. 24, Eq. 3 |
| Notation | V |
| Original equation | V = Q / A |
| As calculated | The same, in TypeScript with full precision |
| Variables and units | V: Mean velocity, m/s. From Q: Discharge, m³/s; A: Flow area, m² |
| Input ranges | Q more than 0 m³/s |
| Coefficients and their source | None |
| Implementation | `src/lib/hydraulics/hds4.ts` |
| Unit tests | `src/lib/core.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Example Problem 4.2 (SI), pp. 53–54: printed 1.85, calculated 1.8344 m/s; Example Problem 4.2 (English units), pp. 55–56: printed 6.01, calculated 5.99777 ft/s |
| Verification status | Numerically reproduced. Page compared with its picture by the author, not by a second person |

### HYD-09: Critical depth, by iteration

| Field | Entry |
| --- | --- |
| Equation ID | HYD-09 |
| Source reference | Introduction to Highway Hydraulics, Hydraulic Design Series No. 4 (FHWA-NHI-01-019), 2001, p. 75, Eq. 36 |
| Notation | yc |
| Original equation | Q²/g = A³/T, solved for y |
| As calculated | The same, in TypeScript with full precision |
| Variables and units | yc: Critical depth, m. From B: Bottom width, m; z: Side slope, horizontal to 1 vertical, no unit; Q: Discharge, m³/s |
| Input ranges | B at least 0 m; z at least 0; Q more than 0 m³/s |
| Coefficients and their source | g = 9.81 m/s², as in the metric examples |
| Implementation | `src/lib/hydraulics/hds4.ts` |
| Unit tests | `src/lib/core.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Example Problem 4.5 (SI), p. 76: printed 0.6, calculated 0.600037 m; Example Problem 4.8 (SI), critical depth, p. 91: printed 1.36, calculated 1.35858 m; Example Problem 4.5 (English units), p. 77: printed 1.95, calculated 1.9502 ft; Example Problem 4.8 (English units), critical depth, p. 93: printed 4.52, calculated 4.52938 ft |
| Verification status | Numerically reproduced. Page compared with its picture by the author, not by a second person |

### HYD-10: Critical velocity

| Field | Entry |
| --- | --- |
| Equation ID | HYD-10 |
| Source reference | Introduction to Highway Hydraulics, Hydraulic Design Series No. 4 (FHWA-NHI-01-019), 2001, p. 24, Eq. 3 |
| Notation | Vc |
| Original equation | Vc = Q / A |
| As calculated | The same, in TypeScript with full precision |
| Variables and units | Vc: Critical velocity, m/s. From B: Bottom width, m; z: Side slope, horizontal to 1 vertical, no unit; yc: Critical depth, m; Q: Discharge, m³/s |
| Input ranges | B at least 0 m; z at least 0; Q more than 0 m³/s |
| Coefficients and their source | None |
| Implementation | `src/lib/hydraulics/hds4.ts` |
| Unit tests | `src/lib/core.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Example Problem 4.5 (SI), p. 76: printed 2.3, calculated 2.32308 m/s; Example Problem 4.5 (English units), p. 77: printed 7.59, calculated 7.59216 ft/s |
| Verification status | Numerically reproduced. Page compared with its picture by the author, not by a second person |

### CWC-01: Acceleration due to gravity (constant)

| Field | Entry |
| --- | --- |
| Equation ID | CWC-01 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §5.7, p. 57–58 |
| Notation | g |
| Original equation | g = 9.81 |
| As calculated | g = 9.81 |
| Variables and units | g: Acceleration due to gravity, m/s² |
| Input ranges | None stated for its inputs |
| Coefficients and their source | §5.7, p. 57–58 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | No printed value of this step |
| Verification status | Tested, but no printed value to compare |

### CWC-02: Layers of pitching (constant)

| Field | Entry |
| --- | --- |
| Equation ID | CWC-02 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §4.5.3 and §5.7, p. 57–58 |
| Notation | layers |
| Original equation | layers = 2 |
| As calculated | layers = 2 |
| Variables and units | layers: Layers of pitching, no unit |
| Input ranges | None stated for its inputs |
| Coefficients and their source | §4.5.3 and §5.7, p. 57–58 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | No printed value of this step |
| Verification status | Tested, but no printed value to compare |

### CWC-03: Silt factor

| Field | Entry |
| --- | --- |
| Equation ID | CWC-03 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §4.9.4, Eq. 7 |
| Notation | f |
| Original equation | f = 1.76 d^(1/2) |
| As calculated | `1.76*sqrt(d)` |
| Variables and units | f: Silt factor, no unit. From d: Mean diameter of the bed material, mm |
| Input ranges | d at least 0 mm |
| Coefficients and their source | The numbers of the equation itself, §4.9.4, Eq. 7 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 0.96, calculated 0.963992 no unit |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-04: Factor for the slope of the bank

| Field | Entry |
| --- | --- |
| Equation ID | CWC-04 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §4.5.1 |
| Notation | K |
| Original equation | K = [1 − sin²θ / sin²Φ]^(1/2) |
| As calculated | `sqrt(1 - sin(theta*pi/180)^2 / sin(phi*pi/180)^2)` |
| Variables and units | K: Factor for the slope of the bank, no unit. From theta: Angle of the sloping bank, °; phi: Angle of repose of the protection material, ° |
| Input ranges | theta at least 0 ° and at most 90 °; phi at least 0 ° and at most 90 ° |
| Coefficients and their source | The numbers of the equation itself, §4.5.1 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 0.447, calculated 0.447529 no unit |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-05: Weight of a stone

| Field | Entry |
| --- | --- |
| Equation ID | CWC-05 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §4.5.1, Eq. 1 |
| Notation | W |
| Original equation | W = 0.02323 Ss V⁶ / (K (Ss − 1)³) |
| As calculated | `0.02323*Ss*V^6 / (K*(Ss - 1)^3)` |
| Variables and units | W: Weight of a stone, kg. From Ss: Specific gravity of the stones, no unit; V: Velocity of flow, m/s; K: Factor for the slope of the bank, no unit |
| Input ranges | Ss at least 1; V at least 0 m/s |
| Coefficients and their source | The numbers of the equation itself, §4.5.1, Eq. 1 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 22.349, calculated 22.3229 kg |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-06: Size of a stone

| Field | Entry |
| --- | --- |
| Equation ID | CWC-06 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §4.5.2, Eq. 2 |
| Notation | Ds |
| Original equation | Ds = 0.124 (W / Ss)^(1/3) |
| As calculated | `0.124*(W/Ss)^(1/3)` |
| Variables and units | Ds: Size of a stone, m. From W: Weight of a stone, kg; Ss: Specific gravity of the stones, no unit |
| Input ranges | Ss at least 1 |
| Coefficients and their source | The numbers of the equation itself, §4.5.2, Eq. 2 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 0.25, calculated 0.252303 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-07: Least thickness of the pitching, against uplift

| Field | Entry |
| --- | --- |
| Equation ID | CWC-07 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §4.5.3, Eq. 3 |
| Notation | t |
| Original equation | t = V² / (2g (Ss − 1)) |
| As calculated | `V^2 / (2*g*(Ss - 1))` |
| Variables and units | t: Least thickness of the pitching, against uplift, m. From V: Velocity of flow, m/s; g: Acceleration due to gravity, m/s²; Ss: Specific gravity of the stones, no unit |
| Input ranges | V at least 0 m/s; Ss at least 1 |
| Coefficients and their source | The numbers of the equation itself, §4.5.3, Eq. 3 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 0.28, calculated 0.278009 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-08: Thickness of the pitching, as adopted

| Field | Entry |
| --- | --- |
| Equation ID | CWC-08 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §5.7, p. 57–58 |
| Notation | T |
| Original equation | T = 2 × 0.3 |
| As calculated | `layers*t1` |
| Variables and units | T: Thickness of the pitching, as adopted, m. From layers: Layers of pitching, no unit; t1: Thickness of one layer, as adopted by the designer, m |
| Input ranges | t1 at least 0 m |
| Coefficients and their source | The numbers of the equation itself, §5.7, p. 57–58 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 0.6, calculated 0.6 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-09: Depth of scour below the high flood level

| Field | Entry |
| --- | --- |
| Equation ID | CWC-09 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §4.9.4, Eq. 6.1 |
| Notation | D |
| Original equation | D = 0.473 (Q / f)^(1/3) |
| As calculated | `0.473*(Q/f)^(1/3)` |
| Variables and units | D: Depth of scour below the high flood level, m. From Q: Design discharge, m³/s; f: Silt factor, no unit |
| Input ranges | Q at least 0 m³/s |
| Coefficients and their source | The numbers of the equation itself, §4.9.4, Eq. 6.1 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 13.015, calculated 12.9971 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-10: Scour below flood level at the nose

| Field | Entry |
| --- | --- |
| Equation ID | CWC-10 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §5.7, p. 57–58 |
| Notation | Dn |
| Original equation | Dmax = (2.0–2.5) D |
| As calculated | `kn*D` |
| Variables and units | Dn: Scour below flood level at the nose, m. From kn: Scour factor at the nose, chosen between 2.0 and 2.5, no unit; D: Depth of scour below the high flood level, m |
| Input ranges | kn at least 2 and at most 2.5 |
| Coefficients and their source | None |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 26.03, calculated 25.9942 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-11: Scour below flood level from nose to shank, and the first 30 to 60 m upstream

| Field | Entry |
| --- | --- |
| Equation ID | CWC-11 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §5.7, p. 57–58 |
| Notation | Dt |
| Original equation | D′max = 1.5 D |
| As calculated | `1.5*D` |
| Variables and units | Dt: Scour below flood level from nose to shank, and the first 30 to 60 m upstream, m. From D: Depth of scour below the high flood level, m |
| Input ranges | None stated for its inputs |
| Coefficients and their source | The numbers of the equation itself, §5.7, p. 57–58 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 19.523, calculated 19.4957 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-12: Scour below flood level in the next 30 to 60 m upstream

| Field | Entry |
| --- | --- |
| Equation ID | CWC-12 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §5.7, p. 57–58 |
| Notation | Du |
| Original equation | D″max = 1.0 D |
| As calculated | `1.0*D` |
| Variables and units | Du: Scour below flood level in the next 30 to 60 m upstream, m. From D: Depth of scour below the high flood level, m |
| Input ranges | None stated for its inputs |
| Coefficients and their source | The numbers of the equation itself, §5.7, p. 57–58 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 13.015, calculated 12.9971 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-13: Scour below flood level from nose to shank, and the first 15 to 30 m downstream

| Field | Entry |
| --- | --- |
| Equation ID | CWC-13 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §5.7, p. 57–58 |
| Notation | Dd |
| Original equation | D‴max = 1.0 D |
| As calculated | `1.0*D` |
| Variables and units | Dd: Scour below flood level from nose to shank, and the first 15 to 30 m downstream, m. From D: Depth of scour below the high flood level, m |
| Input ranges | None stated for its inputs |
| Coefficients and their source | The numbers of the equation itself, §5.7, p. 57–58 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 13.015, calculated 12.9971 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-14: Width of the apron at the nose

| Field | Entry |
| --- | --- |
| Equation ID | CWC-14 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §5.7, p. 57–58 |
| Notation | An |
| Original equation | 1.5 [Dmax − (HFL − LWL)] |
| As calculated | `1.5*(Dn - (HFL - LWL))` |
| Variables and units | An: Width of the apron at the nose, m. From Dn: Scour below flood level at the nose, m; HFL: Design high flood level, m; LWL: Low water level, m |
| Input ranges | None stated for its inputs |
| Coefficients and their source | The numbers of the equation itself, §5.7, p. 57–58 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 33.045, calculated 32.9913 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-15: Width of the apron from nose to shank

| Field | Entry |
| --- | --- |
| Equation ID | CWC-15 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §5.7, p. 57–58 |
| Notation | At |
| Original equation | 1.5 [D′max − (HFL − LWL)] |
| As calculated | `1.5*(Dt - (HFL - LWL))` |
| Variables and units | At: Width of the apron from nose to shank, m. From Dt: Scour below flood level from nose to shank, and the first 30 to 60 m upstream, m; HFL: Design high flood level, m; LWL: Low water level, m |
| Input ranges | None stated for its inputs |
| Coefficients and their source | The numbers of the equation itself, §5.7, p. 57–58 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 23.285, calculated 23.2435 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-16: Width of the apron in the next 30 to 60 m upstream

| Field | Entry |
| --- | --- |
| Equation ID | CWC-16 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §5.7, p. 57–58 |
| Notation | Au |
| Original equation | 1.0 [D″max − (HFL − LWL)] |
| As calculated | `1.0*(Du - (HFL - LWL))` |
| Variables and units | Au: Width of the apron in the next 30 to 60 m upstream, m. From Du: Scour below flood level in the next 30 to 60 m upstream, m; HFL: Design high flood level, m; LWL: Low water level, m |
| Input ranges | None stated for its inputs |
| Coefficients and their source | The numbers of the equation itself, §5.7, p. 57–58 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 9.015, calculated 8.99711 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-17: Width of the apron in the first 15 to 30 m downstream

| Field | Entry |
| --- | --- |
| Equation ID | CWC-17 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §5.7, p. 57–58 |
| Notation | Ad |
| Original equation | 1.0 [D‴max − (HFL − LWL)] |
| As calculated | `1.0*(Dd - (HFL - LWL))` |
| Variables and units | Ad: Width of the apron in the first 15 to 30 m downstream, m. From Dd: Scour below flood level from nose to shank, and the first 15 to 30 m downstream, m; HFL: Design high flood level, m; LWL: Low water level, m |
| Input ranges | None stated for its inputs |
| Coefficients and their source | The numbers of the equation itself, §5.7, p. 57–58 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 9.015, calculated 8.99711 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-18: Thickness of the launching apron

| Field | Entry |
| --- | --- |
| Equation ID | CWC-18 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §5.7, p. 57–58 |
| Notation | Ta |
| Original equation | Ta = 1.5 T |
| As calculated | `1.5*T` |
| Variables and units | Ta: Thickness of the launching apron, m. From T: Thickness of the pitching, as adopted, m |
| Input ranges | None stated for its inputs |
| Coefficients and their source | The numbers of the equation itself, §5.7, p. 57–58 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of boulder spur: an illustration, §5.7, p. 57–58: printed 0.9, calculated 0.9 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-19: Greatest depth of scour below the high flood level

| Field | Entry |
| --- | --- |
| Equation ID | CWC-19 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §4.9.4 |
| Notation | Dmax |
| Original equation | Dmax = 1.5 D |
| As calculated | `1.5*D` |
| Variables and units | Dmax: Greatest depth of scour below the high flood level, m. From D: Depth of scour below the high flood level, m |
| Input ranges | None stated for its inputs |
| Coefficients and their source | The numbers of the equation itself, §4.9.4 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of bank revetment: an illustration, §4.6, p. 43: printed 19.523, calculated 19.4957 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

### CWC-20: Width of the launching apron

| Field | Entry |
| --- | --- |
| Equation ID | CWC-20 |
| Source reference | Handbook for Flood Protection, Anti Erosion & River Training Works, 2012, §4.6, p. 43 |
| Notation | A |
| Original equation | A = 1.5 [Dmax − (HFL − LWL)] |
| As calculated | `1.5*(Dmax - (HFL - LWL))` |
| Variables and units | A: Width of the launching apron, m. From Dmax: Greatest depth of scour below the high flood level, m; HFL: Design high flood level, m; LWL: Low water level, m |
| Input ranges | None stated for its inputs |
| Coefficients and their source | The numbers of the equation itself, §4.6, p. 43 |
| Implementation | `src/lib/river-training/published.ts`, run by `engine.ts` |
| Unit tests | `src/lib/river-training/together.test.ts`, `scrutiny.test.ts`, `src/test/independent.test.ts` |
| Worked examples | Design of bank revetment: an illustration, §4.6, p. 43: printed 23.285, calculated 23.2435 m |
| Verification status | Numerically reproduced. Read from the text of the PDF only |

## GEN: general formulas

Worked examples and outside figures for these are in [VERIFICATION.md](VERIFICATION.md).

| ID | Name | Equation | Gives | Source | Fixed numbers | Implementation | Test | Used in |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GEN-01 | Distance on the ellipsoid | inverse formula of Vincenty on WGS 84; on a sphere (haversine) only for places almost opposite each other | Distance, m | T. Vincenty, Survey Review 23, 1975, pp. 88–93 | WGS 84: a = 6 378 137 m, 1/f = 298.257223563 | `src/lib/geo/geodesy.ts` | `src/test/independent.test.ts` | GIS studio |
| GEN-02 | Area on the map | planar area on the authalic sphere of WGS 84; sides straight in longitude and latitude, averaged at three Gauss points | Area, m² | Snyder, USGS Professional Paper 1395, 1987, eqs. 3-11 to 3-13 | WGS 84 | `src/lib/geo/geodesy.ts` | `src/test/independent.test.ts` | GIS studio |
| GEN-03 | UTM coordinates | transverse Mercator projection by the series of Krüger to sixth order, scale 0.9996, false easting 500 000 m | Easting and northing, m | C. F. F. Karney, Journal of Geodesy 85, 2011, eqs. 7 to 36 | WGS 84; scale 0.9996 and false easting 500 000 m by definition of UTM | `src/lib/geo/project.ts` | `src/lib/geo/geo.test.ts` | GIS studio, Data studio |
| GEN-04 | Buffer | union of the ground within a distance, on a transverse Mercator plane; circles as 64-sided polygons | Area, m² | Plane geometry; union by the polygon-clipping library | 64 sides for a circle, chosen here; the area is 0.16% too small at most | `src/lib/geo/analyse.ts` | `src/lib/geo/geo.test.ts` | GIS studio |
| GEN-05 | Surface between points | z = Σ zᵢ·dᵢ⁻ᵖ / Σ dᵢ⁻ᵖ over all points | Value, as measured | D. Shepard, Proc. 23rd ACM National Conference, 1968, pp. 517–524 | The power is chosen by the user | `src/lib/geo/analyse.ts` | `src/lib/geo/geo.test.ts` | GIS studio |
| GEN-06 | Zones of change | neighbouring sections whose change of bed is at least the limit that the user enters | Length, volume, m, m³ | The user’s own limit, with its source; volumes by the trapezoidal rule | The limit is entered by the user | `src/lib/reach/zones.ts` | `src/lib/reach/zones.test.ts` | Bathymetric lab |
| GEN-07 | Change between two surveys | risen = Σ of trapezoids where the new bed is higher; lowered where it is lower; volumes by trapezoids along the river | Area, volume, m², m³ | Plane geometry and the trapezoidal rule | None | `src/lib/reach/change.ts` | `src/test/independent.test.ts` | Bathymetric lab |
| GEN-08 | Navigable depth at a section | water level less the highest ground under the channel, at the place across the river where that ground is lowest | Depth, m | Plane geometry. No allowance for bends, squat or waves | None | `src/lib/reach/navigation.ts` | `src/test/independent.test.ts` | Navigable depth |
| GEN-09 | Area that a sketched wall covers | flow area without the wall less flow area with the ground raised to its crest | Area, m² | Plane geometry. No flow, scour or strength | None | `src/lib/reach/spur.ts` | `src/test/independent.test.ts` | Design studio, 3D reach |
| GEN-10 | Trained model | change at each lead = c₀ + Σ wⱼ·zⱼ, with w = (ZᵀZ + λnI)⁻¹Zᵀy; z the standardised present values and their differences from earlier ones, on the values or on their logarithms | Forecast, as measured | A. E. Hoerl and R. W. Kennard, Technometrics 12, 1970, pp. 55–67 | λ from seven values, and the scale, by the validation part | `src/lib/analysis/regression.ts` | `src/lib/analysis/regression.test.ts` | Forecast lab |
| GEN-11 | Pressure pulse | a run of readings above a baseline; steepest rise and fall = greatest Δv/Δt within it | Peak, rate, as measured | Description of a series. No pipe or wave model | The baseline is chosen by the user | `src/lib/pressure/analysis.ts` | `src/test/independent.test.ts` | Pressure analysis |
| GEN-12 | Area under a water level | A = Σ of trapezoids between survey points | Flow area, m² | Plane geometry | None | `src/lib/section/geometry.ts` | `src/lib/section/hecras.test.ts` | Bathymetric lab |
| GEN-13 | Suspended load | Load = C·Q / 1000 | Load, kg/s | Unit conversion | 1000, from mg/L to g/m³ to kg | `src/lib/sediment/load.ts` | `src/lib/core.test.ts` | Sediment |
| GEN-14 | Grain size at a percentage | linear in log(size) between sieves | Dₙ, mm | Interpolation, no extrapolation | None | `src/lib/sediment/gradation.ts` | `src/lib/core.test.ts` | Sediment |
| GEN-15 | Correlation | r = Σ(x−x̄)(y−ȳ) / √(Σ(x−x̄)²·Σ(y−ȳ)²) | r, none | Pearson coefficient | None | `src/lib/stats.ts` | `src/lib/core.test.ts` | Telemetry, Data studio |
| GEN-16 | Exceedance | P = rank / (n + 1), largest value first | Share of hours, % | Weibull plotting position | None | `src/lib/analysis/history.ts` | `src/lib/analysis/analysis.test.ts` | Historical analytics |
| GEN-17 | Delay between two series | the shift k that gives the largest r(xₜ, yₜ₊ₖ) | Delay, h | Cross-correlation | None | `src/lib/analysis/history.ts` | `src/lib/analysis/analysis.test.ts` | Historical analytics |
| GEN-18 | Damped trend forecast | lₜ = αyₜ + (1−α)(lₜ₋₁ + φbₜ₋₁); bₜ = β(lₜ − lₜ₋₁) + (1−β)φbₜ₋₁; α 0.5, β 0.2, φ 0.95 | Forecast, as measured | Holt smoothing with a damped trend. The three constants were chosen here and not fitted. | Chosen here, or on the training part when the user asks for it | `src/lib/analysis/forecast.ts` | `src/lib/analysis/analysis.test.ts` | Forecast lab |
| GEN-19 | Autoregression of changes | Δyₜ = c + Σ aᵢ·Δyₜ₋ᵢ, i = 1 to 3, by least squares | Forecast, as measured | Least squares with a small ridge of 0.1% of the mean diagonal | Order and ridge chosen here | `src/lib/analysis/forecast.ts` | `src/lib/analysis/analysis.test.ts` | Forecast lab |
| GEN-20 | Skill against no change | 1 − MAE / MAE of the last value repeated | Skill, none | Comparison with persistence | None | `src/lib/analysis/forecast.ts` | `src/lib/analysis/analysis.test.ts` | Forecast lab |
