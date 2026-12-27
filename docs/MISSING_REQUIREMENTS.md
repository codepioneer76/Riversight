# Register of missing requirements

What the project needs and does not have, who can give it, and what waits for it. **Nothing on this list has been guessed.** Where work went
on without an item, the second table says how, and that work is labelled as not checked against a specification.

Kept up to date with each version. This is the state of 27 December 2026.

## What is missing

| No. | Missing | From | What waits for it | Looked for |
|---|---|---|---|---|
| M1 | **The methodology for designing river training works** | Professor | The assignment: equations, parameters, coefficients, design procedure, tests of each | Repository, all files received, Claude project, the student's mail. Not there |
| M2 | **Its solved examples**, with intermediate values | Professor | The validation asked for in the assignment | The same |
| M3 | Which works to cover, in which units, how closely to match, known misprints | Professor | Starting on M1 in the right order | – |
| M4 | An independent person who checks the program against the book | Professor | “Independently validated”, for anything at all | – |
| M5 | Specification sections 7.6 to 7.13 and 8 to 39 | Student | 32 requirements of the specification and part of another. Only the title of section 8 is known | Seven files received. All stop before them |
| M6 | The completion drive after “Support incident notes” | Student | One requirement of unknown size | The same |
| M7 | A water-level or discharge record of the study river, with units, gauge zero and permission | Professor | Results about the project's own river. The program was tried on a river in the USA instead | Public Indian records need a request to the Central Water Commission |
| M8 | Two hydrographic surveys of one reach, with positions, dates and height reference | Professor | Deposition, navigable depth and bathymetry of a real reach | – |
| M9 | Gaugings: level and discharge measured together | Professor | The rating curve compared with a real one | – |
| M10 | Warning and danger levels, and the depth that vessels need, each with its source | Professor, or the river authority | Alert rules that mean something | – |
| M11 | What counts as a sediment hotspot, and which decisions the program should support | Professor | Checking zones, decisions and risks against a definition | – |
| M12 | A sensor, logger or MQTT broker, with one real message | Professor | Live readings. The bridge is built and was tested without a device | – |
| M13 | Pages 47–56, 75–77 and 91–93 of FHWA HDS-4 (2001), and pages 43 and 56–58 of the CWC handbook, compared with the program by a person | Anyone with the documents | Moving those methods from “under review” | HDS-4: the author compared the pictures of the pages on 27 December 2026. The CWC handbook opened only as text, at three addresses |
| M14 | Names, roles and wording for the professor, the college and IIT Kharagpur | Student and professor | A title page, a report, publication | The old report and the project description name different ones |
| M15 | A licence for the code, and a decision on `react-leaflet`, whose Hippocratic licence is not an open-source licence | Student and professor | Letting anyone else use it | – |
| M16 | Approval to push the branch to GitHub, and to publish | Student | Automatic checks on GitHub, a public address | – |
| M17 | This version started once on the student's Windows computer | Student | Proof that [WINDOWS.md](WINDOWS.md) is right. It was written without a Windows computer | The computer was not connected |
| M18 | Safari on a Mac or iPhone, an Android phone, and a person who uses a screen reader | Anyone who has them | The last browser checks | None available here |
| M19 | Trial with the people who should use it, and a security review by another person | Student and professor | Changes that only use can show | – |
| M20 | Decisions about use: public or private, several users or one, which host, which map provider, who gets messages of events, whether a motion library is wanted | Student and professor | Accounts, monitoring on a host, a map service, messages by email | – |
| M21 | The end of the directive “The ultimate endgame”. It stops in section 12.4 after “Final completion report” | Student | Unknown. Everything before that point was worked on | The file received has 1,387 lines and ends there |

## Built without a specification

These work and are tested, but the text that should have defined them has not arrived. They are **implemented but not fully specification-verified**.
When a section arrives, the first task is to compare it with what exists.

| Built | On what basis | May have to change when |
|---|---|---|
| Layout, panes, density, shortcuts and tabs | Section 7.1 to 7.5, the title of section 8, and the product directives | M5 arrives (7.6 and 8) |
| Every workspace beyond the original nine pages | The product directives of 24 to 26 December 2026, which describe them in a line each | M5 arrives |
| Zones of deposition and erosion | Your own limit on the change between two surveys | M11 is settled |
| Decisions and risks | Your own criteria, limits and scale of risk. The program offers none | M11 is settled |
| Alert rules and silence on the server | Your own limits | M10 arrives |
| Forecasts | Published general methods. No target accuracy is known | A target is set |
| Design studio | Built for any method that consists of equations, tables, charts and conditions. Tried on two published procedures | M1 arrives and turns out to need something else |

## When something arrives

1. Put the file beside the project and open a new session, or attach it to the chat.
2. For M1 and M2, follow “The day it arrives” in [river-training-module.md](river-training-module.md).
3. For M5, compare each section with the program before changing anything, and count its requirements into
   [MASTER_COMPLETION_CHECKLIST.md](MASTER_COMPLETION_CHECKLIST.md).
4. For M7 to M9, import the files as [USER_GUIDE.md](USER_GUIDE.md) describes. No programming is needed.
5. Strike the item here, with the date.
