# River Training Works module

**Status: awaiting the reference methodology.** `registry.ts`, where the assignment belongs, holds no equation, coefficient, default or
solved example. Do not add any without a source.

`published.ts` holds two procedures of the Central Water Commission's handbook of 2012 as a **rehearsal**. They are marked everywhere as not the
assignment. [VERIFICATION.md](VERIFICATION.md) lists their 26 printed values beside the calculated ones.

## What exists

| File in `src/lib/river-training/` | Purpose |
|---|---|
| `units.ts` | Unit definitions and exact conversions |
| `types.ts` | Methodology, parameter, step and source types |
| `validation.ts` | Checks inputs. Missing values are errors; nothing is defaulted or clamped |
| `engine.ts` | Checks the definition, runs the steps, records a full trace |
| `iteration.ts` | One unknown between two bounds, or up to six equations solved together. The whole course is recorded |
| `verification.ts` | Compares results with published answers |
| `scenario.ts` | Site data, import and export |
| `compare.ts` | Pairs the site data of two cases |
| `report.ts` | Markdown report |
| `registry.ts` | **The methodology and reference cases go here. Both are empty** |
| `expression.ts` | Reads typed formulas: arithmetic, named functions, brackets and tables only. Checks units |
| `lookup.ts` | Tables and charts with one or two entries, linear or logarithmic. Never reads outside the printed range |
| `runs.ts` | Saved runs: what went in, what came out, and whether a repeat gives the same |
| `draft.ts` | A method typed into the design studio: checks, conversion to a runnable method, import and export |
| `extraction.ts` | Compares two readings of the reference, records how each difference was settled, and builds the agreed method |
| `doubt.ts` | How far each result may be off when an input or a chart reading is off by an amount that the user states |
| `published.ts` | Two published procedures with printed answers, as a rehearsal |
| `scrutiny.ts` | How much the solved examples prove: what they never touch, tolerances wider than their last digit, answers typed into formulas, and how many deliberate mistakes they would catch |
| `verificationReport.ts` | The full verification report |
| `selfTest.ts` | Rectangle arithmetic that exercises the engine. Not river engineering |

## How the engineering rules are enforced

| Rule | Enforcement |
|---|---|
| Every equation has a source | `checkDefinition` refuses a parameter or step without a document and locator |
| Every step is traceable | A step that reads a value it did not declare stops the calculation |
| Impossible inputs are blocked | `validRange` gives an error |
| The source's own limits are respected | `applicability` gives a warning that cites the source |
| Iteration is accountable | The start, each estimate, the residue, the limit and the greatest number of steps are kept and can be read in the trace. Not converging stops the calculation. So does a jump or a pole in place of a solution, and a second solution between the bounds |
| Inputs are kept as given | The record holds the value and unit that were typed, and the value and unit that the method used |
| Tables are not stretched | A value outside a table or chart stops the calculation |
| Conditions are visible | A step that does not apply is listed as skipped, with its condition |
| Results can be repeated | A saved run keeps its inputs, the versions of method and program, a fingerprint of the method, and a mark of the whole record. The same inputs with the same method give the same mark |
| Examples are not taken for more than they are | The Verify stage says what they do not test |
| Tolerances are justified | `compare` refuses a tolerance without a reason |
| "Verified" is never claimed by default | It needs at least one case, with every case run and passed |
| Precision is kept | Values are rounded only on screen |

## Adding the methodology

### The day it arrives

1. In the design studio, open **Two readings** and save the **reader kit**. It says what to write down and in which form.
2. Give the kit and the reference to Claude and to ChatGPT separately. Neither should see the other's file before both are finished.
3. Load both files. The program pairs their items by symbol, by place in the document and by text. It compares formulas by calculating
   both at the same test values, so `b*y` and `y*b` agree and a changed exponent does not.
4. Settle each difference: the first, the second, neither, or your own correction, always with a reason and best with the page. Save the
   list of open questions for the professor.
5. **Make the agreed method.** It becomes version 1.0.0, under review, with the reader of each item in its notes.
6. In Verify, run the solved examples, read “How much do these examples prove?”, and save the full report. Record a suspected misprint in the notes; never adjust a coefficient.

Two readers can make the same mistake. Agreement between them is not proof, so an engineer still has to check the result against the page.

### Checking that all this works before it arrives

Choose “Published method…” in the design studio, load the boulder spur, open Verify, then make a case and choose “Fill in from an example…”
in Calculate. Everything the assignment will need is then on screen, with a method that has a source.

### Other ways

Both lead to the same method record. The first needs no programming.

**Type it in.** In the design studio choose New method, then enter the document, each input with its unit and limits, each
equation with its page, and each solved example. The program refuses to run while anything lacks a source or an
equation uses a value that is not yet known. Units that do not fit are pointed out but allowed, because many published
equations are empirical. Practice shows this on a rectangle. Export the method as a file to
share it for review. A typed-in method is always "under review" and never becomes "approved" in the program.

**Put it in the code**, once it has been reviewed:

1. Fill in `RIVER_TRAINING_METHODOLOGY` in `registry.ts` with status `under-review`.
2. Add each solved example to `REFERENCE_CASES`, with its intermediate values.
3. Add tests for every case and boundary. Never adjust a coefficient to force agreement; record suspected misprints in `notes`.
4. Set the status to `approved` only after independent review.

## The second path

`independent/recalculate.py` works out the same quantities in Python, written from the documents and without a look at this code. The professor's method needs its own part there, best written by the
second reader. The form for each step, the scope matrix and the tolerance policy are in [METHODOLOGY_SPECIFICATION.md](METHODOLOGY_SPECIFICATION.md); the equations that exist are in
[EQUATION_REGISTRY.md](EQUATION_REGISTRY.md).

## Verification is not validation

**Verification** asks whether the program reproduces a published example. This module can do that.
**Validation** asks whether a design works in a real river. That needs field evidence, and this module cannot claim it.

## Known limits

- A typed-in method can solve one unknown by bisection or up to six together, choose between formulas with `if`, skip a step by a condition, read tables and
  charts, and give lists of results such as the points of a scour line. It has no loops, no optimisation and no drawings of its own.
- Unknowns are sought between bounds that must come from the method. One unknown is looked for at 153 places between them, several together from about 140 starting places. When two solutions are found, the calculation
  stops and names both; the program does not choose. Two solutions closer together than these places can still be missed, so plot the residue when a method has more than one.
- A chart read from a picture is only as good as the clicks. The error you state is carried through to every result under “How sure are the results?”.
  That changes one value at a time and adds the effects as if they were independent. It is not a statistical confidence interval.
- The pages of the reference can be shown beside the form. The program does not read them; a person or an AI outside it does.
- Whether these features are enough is not known until the methodology arrives.
- Cases and typed-in methods are stored in one browser. Export them, or download a backup in Settings.
