# Completion report

RIVERSIGHT 2.0.0-alpha.8, 27 December 2026. **This is the one status report.** Counts come from `docs/requirements.json` through [MASTER_COMPLETION_CHECKLIST.md](MASTER_COMPLETION_CHECKLIST.md); a test compares them.

## The result in four sentences

**The project is not complete, and it cannot be completed by programming alone.** The professor's methodology and its solved examples have never been supplied, so his assignment stands at **0%**. The count of the whole is
**51.7%** (51.4% in alpha.7), with the weights of the audit unchanged and no requirement left out. Almost everything that is possible without outside material has been built, tested and written down; what the program still cannot do is in [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md).

## Counts

| Status | Requirements |
|---|---|
| Completed and verified | 148 |
| Implemented, awaiting verification | 23 |
| Partially completed | 10 |
| Blocked by missing external input | 52 |
| Not started | 3 |
| Deferred with justification | 2 |
| **Total** | **238** |

| Part | Weight | Alpha.7 | Now | Why not more |
|---|---:|---:|---:|---|
| Software | 40% | 89% | 89% | Real data, devices, definitions, decisions |
| Professor's assignment | 25% | 0% | **0%** | The document |
| Testing | 10% | 75% | 75% | Safari, phones, people |
| Operation | 10% | 55% | 55% | Windows, licence, GitHub, a host |
| Documentation and specification | 15% | 20% | 20% | 33 texts that were never received |

The highest count that is possible without the assignment is 75%. The new documents of this version do not raise the count, because the list of 238 holds the missing specification sections, not the documents of the last directive.

## Five levels of evidence, kept apart

| | Implemented | Software verified | Numerically reproduced | Independently reviewed | Field validated |
|---|---|---|---|---|---|
| **Professor's methodology** | **No** | **No** | **No** | **No** | **No** |
| CWC handbook 2012, spur and revetment (rehearsal) | Yes | Yes | 26 of 26 printed values | No | No |
| FHWA HDS-4, open channels | Yes | Yes | 20 of 20 printed values | No | No |
| Sections, map, statistics, sediment, depth, change | Yes | Yes | Against other programs, see [VERIFICATION.md](VERIFICATION.md) | No | No |
| Forecasts | Yes | Yes | Errors measured on two real rivers | No | No |

“Independently reviewed” means a qualified person who did not write it. The second program in `independent/` has the same author and does not count as one.

## What was done against the directive

| Part | Done | Not possible here |
|---|---|---|
| I. Exact state | Alpha.7 files compared with the repository, bit for bit. Local tag `alpha.7` on `a784e25`. The eight questions answered in [HANDOVER.md](HANDOVER.md), section 10 | |
| II. Methodology | Searched again. Request, scope matrix, form for each step, registry with twelve fields | **Everything that needs the document** |
| III. Calculation system | Inputs as given and as used, course of an iteration, mark for repeating a run, more faults refused | |
| IV. Examples | Tolerance policy, second path in Python, scrutiny of what examples prove, fixed identifiers | The professor's examples |
| V. Design studio | From typing in a method to the report, tried with a published method | Drawing of a work: its shape comes from the method |
| VI. The rest of the software | Every workspace opened and used on three kinds of data; keys, device reports, faults, forecasts, a million readings | Real devices, real surveys |
| VII. 238 requirements | Counted again. Each open one names what it waits for | Specification 7.6 to 39 |
| VIII. Testing | See below | Safari, phones, people |
| IX. Data and devices | Provenance register, device specification, list of what a check in the field needs | A device, field data |
| X. Documents | All 27 subjects; index in [README.md](README.md) | |
| XI. Interface | All 21 workspaces in both themes and on a phone's width; two faults corrected | |
| XII. Release | Clean copy, files with checksums, Windows list | The run on Windows |

**The directive stops in section 12.4**, after “Final completion report”. What followed is not known.

## Findings of earlier audits, looked at again

| Finding | State |
|---|---|
| The register named the haversine formula, the program used Vincenty's | Corrected in alpha.7. Now also compared with GeographicLib: 0.06 mm at worst |
| Earlier contents of datasets were lost | Ten versions are kept since alpha.7; tested |
| Alert rules worked only while a page was open, but were called complete | They run on the server when storage is on; without it they still need an open page, and the page says so |
| A pass of the examples was taken for more than it is | The program now says what they do not touch |
| Wrong page numbers, a stale accuracy figure for UTM, a stale forecast figure | Corrected |
| A command without a test (the backup of the server) | Tested |
| Documents and program could drift apart | `src/test/documents.test.ts` compares them |

## Tests

In a new clone of commit `ca1c09c`; the commits after it change documents only. Details, and what was not tested: [TESTING.md](TESTING.md).

| Check | Result |
|---|---|
| `npm ci` | Pass, 13 s |
| Types, lint | Pass, no warning |
| Tests without a browser | **853 of 853** in 58 files (alpha.7: 747) |
| Coverage of calculations, stores, server and interface parts | 97% of lines, 87% of branches, 94% of functions, as in alpha.7 |
| Production build | Pass, 33 s |
| Chromium | **85 of 85**, 9.8 minutes (alpha.7: 82) |
| Firefox 153, with 3D | **26 of 26** main paths |
| WebKitGTK 2.52, with 3D | **26 of 26** main paths |
| Speed and memory | 6 of 6. Figures in [PERFORMANCE.md](PERFORMANCE.md) |
| Independent recalculation in Python | Agrees with its saved results, and the program with them: 1,153 values |
| `npm audit` | No known fault in 702 packages |

The three failures of the browser run at 13:44 on 27 December, from its log: a note looked for in one place now stood in two, because versions of a dataset had been added; and 3D reach scrolled sideways by 7 px at 1024 px, once in each theme. The first was a
fault of the test, the other two of the program. Both were corrected in `0604fb8`. The same three tests passed in each full run since.

## What must arrive before the next step

1. **The methodology with its examples.** The message to send is in [PROFESSOR_REQUEST.md](PROFESSOR_REQUEST.md). It decides a quarter of the project.
2. `RIVERSIGHT_2.0_Master_Specification_7.6-39.md`, and the ends of the two directives that were cut off.
3. One start on Windows, with the list in [WINDOWS.md](WINDOWS.md) filled in.
4. A record and two surveys of the study river, with permission.
5. Decisions: licence, names of the institutions, push to GitHub.

All of it, with who can give it: [MISSING_REQUIREMENTS.md](MISSING_REQUIREMENTS.md).

## Nothing was

pushed, published, deployed, bought, or sent to a service. No signature or approval of anyone is claimed. **The program must not be used for design, navigation, flood warning or safety.**
