# Status limits

States come from alert rules. There are two kinds:

- **Demonstration rules**, listed below. They judge simulated readings only and cannot be edited.
- **Your rules**, written in Alerts and incidents. Each one must say where its limit comes from. Only these judge imported readings, and only
  these can be sent to the server.

No demonstration limit has a cited source. All are demonstration values carried over from the original project, defined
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

## Limits that the program asks for and never suggests

| Limit | Where | Why it begins empty |
|---|---|---|
| Change that counts as a zone of deposition or erosion | GIS studio and 3D reach, Zones | No general definition of a “sediment hotspot” exists |
| Criteria of a decision | Scenarios, Decisions | They belong to the question |
| Scale and classes of risk | Scenarios, Risks | They belong to the organisation that answers for them |
| Longest silence of a station | Alerts and incidents, On the server | It depends on the logger |
| Pressure limits of an imported series | Pressure analysis | They depend on the pipe |

## Unresolved conflicts

| Metric | Conflict in the original code | Used for demonstration |
|---|---|---|
| LAD | Warning was 2.0 m on metric cards, 2.5 m in three other places | 2.5 m, the majority value |
| Discharge | Critical was 4000 m³/s on cards; an unused setting listed flood at 4500 m³/s | 4000 m³/s, the only value ever applied |

These need an authoritative source, for example from the professor. The limits shown with the
invented pressure sketch (20, 50 and 80 m of head) have no source either. An imported series starts with none.
