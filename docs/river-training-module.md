# River Training Works module

**Status: awaiting the reference methodology.** The module holds no river engineering equation, coefficient, default or
solved example. Do not add any without a source.

## What exists

| File in `src/lib/river-training/` | Purpose |
|---|---|
| `units.ts` | Unit definitions and exact conversions |
| `types.ts` | Methodology, parameter, step and source types |
| `validation.ts` | Checks inputs. Missing values are errors; nothing is defaulted or clamped |
| `engine.ts` | Checks the definition, runs the steps, records a full trace |
| `iteration.ts` | Bisection with a convergence record |
| `verification.ts` | Compares results with published answers |
| `scenario.ts` | Site data, import and export |
| `compare.ts` | Pairs the site data of two scenarios |
| `report.ts` | Markdown report |
| `registry.ts` | **The methodology and reference cases go here. Both are empty** |
| `selfTest.ts` | Rectangle arithmetic that exercises the engine. Not river engineering |

## How the engineering rules are enforced

| Rule | Enforcement |
|---|---|
| Every equation has a source | `checkDefinition` refuses a parameter or step without a document and locator |
| Every step is traceable | A step that reads a value it did not declare stops the calculation |
| Impossible inputs are blocked | `validRange` gives an error |
| The source's own limits are respected | `applicability` gives a warning that cites the source |
| Iteration is accountable | A step that does not converge stops the calculation |
| Tolerances are justified | `compare` refuses a tolerance without a reason |
| "Verified" is never claimed by default | It needs at least one case, with every case run and passed |
| Precision is kept | Values are rounded only on screen |

## Adding the methodology

1. Claude and ChatGPT each extract equations, tables, limits and examples independently.
2. Compare the two lists. Settle differences from the original page, then with the professor.
3. Fill in `RIVER_TRAINING_METHODOLOGY` in `registry.ts` with status `under-review`.
4. Add each solved example to `REFERENCE_CASES`, with its intermediate values.
5. Add tests for every case and boundary. Never adjust a coefficient to force agreement; record suspected misprints in `notes`.
6. Set the status to `approved` only after independent review.
7. Build input fields from `parameters`. Site data is not yet linked to method inputs.

## Verification is not validation

**Verification** asks whether the program reproduces a published example. This module can do that.
**Validation** asks whether a design works in a real river. That needs field evidence, and this module cannot claim it.

## Known limits

- The engine runs a fixed list of steps. A method that branches (for example, a different formula for a different bed
  type) may need an addition to the step type. This waits for the methodology.
- Scenarios are stored in one browser. Export them to keep or share them.
