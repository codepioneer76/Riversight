# Status limits

No limit in RIVERSIGHT has a cited source. All are demonstration values carried over from the original project, defined
once in `src/config/demoThresholds.ts`.

| Metric | Warning | Critical | Worse when |
|---|---|---|---|
| Water level (m) | 10 | 12 | High |
| LAD (m) | 2.5 | 1.5 | Low |
| Discharge (m³/s) | 3500 | 4000 | High |
| Turbidity (NTU) | 300 | 400 | High |
| Sediment concentration (mg/L) | 600 | 800 | High |
| Rainfall (mm/hr) | 50 | 75 | High |
| Flow velocity (m/s) | 3.5 | 4.0 | High |

A reading equal to a "high" limit has reached it. A LAD equal to a limit still satisfies it.

## Unresolved conflicts

| Metric | Conflict in the original code | Used for demonstration |
|---|---|---|
| LAD | Warning was 2.0 m on metric cards, 2.5 m in three other places | 2.5 m, the majority value |
| Discharge | Critical was 4000 m³/s on cards; an unused setting listed flood at 4500 m³/s | 4000 m³/s, the only value ever applied |

These need an authoritative source, for example from the professor. The pipeline pressure limits in
`src/lib/pressure/analysis.ts` (7, 20, 50 and 80 m of head) also have no source.
