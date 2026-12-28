# Register of known limitations

What the program does not do, or does only in part. An item leaves this list only when a test or a person has shown that it is gone. What is missing from outside is in
[MISSING_REQUIREMENTS.md](MISSING_REQUIREMENTS.md).

## Science

| No. | Limitation | Effect | Way out |
|---|---|---|---|
| L1 | The professor's methodology is not in the program | No river training work can be designed | The document |
| L2 | The two procedures of the CWC handbook were read as text; their printed pages were not seen | A misread sign or exponent is possible, although all 26 printed values come out | Someone compares the pages |
| L3 | The HDS-4 pages were compared with their pictures by the same author who wrote the program | The same misunderstanding could happen twice | A second person |
| L4 | Hydraulics assumes steady, uniform flow and one roughness | Wrong near structures, bends and in floods that rise fast | A hydraulic model such as HEC-RAS |
| L5 | No scour, bed load, bank stability or movement of the bed | The program cannot say what a wall would do to the river | The methodology, then a model |
| L6 | Between surveyed sections the bed is a straight line | Depth and volumes there are assumed | Closer sections |
| L7 | Navigable depth leaves out bends, squat, waves and the turning of a vessel | The figure is too favourable for a real vessel | Rules of the waterway authority |
| L8 | Forecasts know no rain, no catchment and no physics | Hardly better than “no change” before a flood rises | Rain data, a hydrological model |
| L9 | The band of a trained model held 75% where 80% was meant, on one river | It is somewhat too narrow | More years, a check on each river |
| L10 | Doubts of inputs are combined as if independent | The combined doubt may be too small or too large | A Monte Carlo calculation, once the method is known |

## Data

| No. | Limitation | Effect | Way out |
|---|---|---|---|
| L11 | Built-in stations, readings and terrain are invented | They show how the program works, not a river | Real data |
| L12 | Demonstration limits have no source | Their states mean nothing | Sourced limits |
| L13 | The river line is traced by hand, good to 50 to 100 m | Not for survey or design | A surveyed line |
| L14 | 50,000 rows for each imported dataset | A longer record must be cut, or sent to the server | – |
| L15 | WGS 84 and its UTM zones only | Older Indian maps must be converted first | A surveyor, or QGIS |

## Software

| No. | Limitation | Effect | Way out |
|---|---|---|---|
| L16 | Work is kept in one browser, for one address | Clearing the site data deletes it | Backup, or storage on the server |
| L17 | No accounts, one token | Not for a public site with storage on | A decision, then an account system |
| L18 | One server process, one SQLite file | Not for many servers | Another database |
| L19 | The server passes events to one address and warns nobody | No email or text message | A service, chosen and paid by the owner |
| L20 | A typed-in method has no loops and no optimisation | A method that needs them must be written in code | Seen when the method arrives |
| L21 | Moving through all 21 workspaces adds about 0.5 MB of memory each time. The reason was not found | None seen in eight rounds. Over days it might matter | Load the page again |
| L22 | Shapes on the map cannot be drawn by keyboard | See [ACCESSIBILITY.md](ACCESSIBILITY.md) | Import |

## Checks that nobody has done

| No. | Not checked | Way out |
|---|---|---|
| L23 | The program on Windows, in this version | [WINDOWS.md](WINDOWS.md), once |
| L24 | Safari, a real phone or tablet, a computer with a graphics card | The devices |
| L25 | Real map tiles in place of stand-ins | One look on a normal connection |
| L26 | A real sensor or broker | [DEVICE_INTEGRATION.md](DEVICE_INTEGRATION.md), section 6 |
| L27 | Months of running, and many users at once | A trial |
| L28 | People who use it for their work, or with a screen reader | A trial |
| L29 | Security, by another person | A review |

**RIVERSIGHT must not be used for design, navigation, flood warning or any decision about safety.**
