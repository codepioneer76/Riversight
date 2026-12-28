# River training works: specification of the methodology

**Status: empty, because the source has not been supplied.** This page is the form that the professor's methodology will be written into. It holds
the scope matrix, the record of each step, the rules for examples and the tolerance policy. Nothing in it is guessed. The search for the source and the
message to send are in [PROFESSOR_REQUEST.md](PROFESSOR_REQUEST.md).

The assignment, in the professor's words:

> “There is a methodology for designing river training works. Program it and validate it with the examples in that.”

## 1. Scope matrix

The rows come from the assignment itself. Everything that only the document can say is marked “not supplied”.

| Requirement | Reference location | Required input | Required calculation | Required output | Implementation status |
|---|---|---|---|---|---|
| Which works are covered | Not supplied | Not supplied | Not supplied | Not supplied | **Impossible** without M1 |
| Design cases and conditions | Not supplied | Not supplied | Not supplied | Not supplied | **Impossible** without M1 |
| Every equation of the method | Not supplied | Not supplied | Not supplied | Not supplied | **Impossible** without M1. The engine that runs any set of equations exists |
| Every table and design chart | Not supplied | Not supplied | Not supplied | Not supplied | **Impossible** without M1. Tables and digitised charts can be entered |
| Checks and limits of the method | Not supplied | Not supplied | Not supplied | Not supplied | **Impossible** without M1. Limits and conditions can be entered |
| Every solved example | Not supplied | Not supplied | Not supplied | Printed answers, not supplied | **Impossible** without M2. The comparison exists |
| “Program it” | The whole document | – | – | The method as steps in `registry.ts` | Blocked. `registry.ts` is empty on purpose |
| “Validate it with the examples” | The examples | – | – | The matrix of section 4 | Blocked |

M1 and M2 are the numbers in [MISSING_REQUIREMENTS.md](MISSING_REQUIREMENTS.md).

### What stays impossible without the document

- Naming the works, inputs, equations, coefficients, limits or outputs of the method.
- Reproducing a single example of it.
- Saying whether the engine has everything the method needs. It was tried on two procedures of another document only.
- Any percentage above 0 for the assignment.

## 2. Record of a step

One table for each step, in the order of the document. A field that the source leaves open says so, and the question goes to the professor.

This is **not** from the professor's method. It shows the form, filled in from the rehearsal with the handbook of the Central Water Commission, June 2012.

| Field | Example (rehearsal) |
|---|---|
| Step | `D`, the seventh step of both procedures |
| Description | Depth of scour below the high flood level |
| Source | §4.9.4, Eq. 6.1 |
| Inputs and units | Q, design discharge, m³/s; f, silt factor, no unit |
| Equation as printed | D = 0.473 (Q / f)^(1/3) |
| Constants and coefficients | 0.473, printed in the equation. It has a unit, because the equation is empirical and holds for Q in m³/s and D in m |
| Assumptions | The general case. For some rivers the handbook uses Eq. 6.2 with the discharge for each metre of width |
| Result | D, m |
| Used by | Greatest scour, then the width of the apron |
| Limits | None printed for this equation. Q is at least 0 |
| Decision rule | None in this step |
| Rounding | The handbook goes on with f = 0.96 in place of 0.9640. The program does not round, which changes D by 0.14% |
| Validity | Alluvial rivers, as the section says |
| Ambiguity | None here. In Eq. 3 of the same handbook, `V2/2g (Ss-1)` can be read in two ways; only one gives the printed answer |

## 3. Examination before programming

| Look at | How the program helps |
|---|---|
| Dimensions | The studio works out the unit of each formula and points at one that does not fit. An empirical equation may stay so, with a note |
| Conversions | Each value is kept as given and as used, with both units. Inputs in feet are converted by exact factors |
| Signs, domains, division by zero | The calculation stops with the reason. No later result is shown |
| Order and dependence of steps | A step that reads something it did not name stops the calculation |
| The same symbol for two things, or two symbols for one | The comparison of two readings shows it. The registry keeps the symbol of the source |
| Charts | Read by clicks on the page, with a stated reading error that is carried through to the results |
| Tables | Never read outside the printed range. Linear or logarithmic, as the source says |
| Something that looks wrong in the source | Written down as a suspected misprint. Never corrected in silence |

## 4. Examples

Each example gets an identifier that never changes, such as `RTW-EX-01`, even when it fails. An example that fails stays in the matrix.

| Example | Source page | Inputs checked | Intermediate checks | Expected | Actual | Difference | Result |
|---|---|---|---|---|---|---|---|
| None supplied | – | – | – | – | – | – | Blocked |

For each one: document, edition, page, statement, inputs with units, intermediate values, answers, rounding, and assumptions. The inputs are typed twice by different
readers and compared. The software holds the printed answers only as something to compare with; `ScrutinyPanel` reports a formula that contains
a printed answer as a number.

The same matrix for the methods that do exist is in [VERIFICATION.md](VERIFICATION.md).

## 5. Tolerance policy

| Kind of value | Tolerance | Why |
|---|---|---|
| Printed value, calculated from exact inputs | Half of its last printed digit | Rounding cannot explain more |
| Printed value that was cut off instead of rounded | One unit of its last digit | The same, for cutting off |
| Printed value that the book worked out from an earlier rounded value | The effect of that rounding, calculated and written down with the case | A fixed percentage would be a guess |
| Value read from a chart | The stated reading error, carried through | The chart limits it, not the program |
| Inputs converted from another unit | As above. The factors are exact, so nothing is added | |
| A result found by iteration | As above. The solver stops at a residue far below any printed digit | |
| The source states its own tolerance | That one | The source decides |

Rules: every tolerance needs a reason, or the program refuses it. A tolerance is set before the comparison. When a value does not match, look first for a
mistake of reading, then in the program, then for a misprint. **Never widen a tolerance or change a printed value to make a comparison pass.** A tolerance
wider than its last digit explains is listed in the Verify stage with the number of times it is wider.

How much an example proves is measured too. The program puts single mistakes, such as a number 5% off or a wrong sign, into copies of the method and counts
how many the examples would catch. In the rehearsal all were caught: 91 of 91 and 62 of 62.

## 6. Independent path

`independent/recalculate.py` is a second program in another language, written from the documents and not from the TypeScript. For the professor's method it must be written the
same way, best by the second reader. It imports nothing from RIVERSIGHT.

## 7. Levels of evidence

| Level | Means | Professor's method today |
|---|---|---|
| Implemented | The steps are programmed | No |
| Software verified | The program does what the steps say, shown by tests and by the independent path | No |
| Numerically reproduced | The printed examples come out within the tolerances above | No |
| Independently reviewed | A qualified person who did not write it has checked it against the book | No |
| Field validated | Tried against observations of real works | No |

A higher level never follows from a lower one.
