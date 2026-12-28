# Developer guide

From a fresh computer to a change that is tested. On Windows read [WINDOWS.md](WINDOWS.md) first. How the parts fit together is in [ARCHITECTURE.md](ARCHITECTURE.md).

## Set up

```bash
git clone riversight-2.0.0-alpha.8.bundle riversight     # or unpack the ZIP
cd riversight
git switch upgrade/riversight-2.0                        # not needed with the ZIP
npm ci
npm run dev                                              # http://localhost:3000
```

No setting is needed. `.env.example` lists the optional ones; copy it to `.env.local`, which Git ignores. For storage: `npm run storage:on`.

## Every day

| Command | Use |
|---|---|
| `npm run dev` | Program with instant reload |
| `npm run check` | Types, lint, tests. **Before each commit** |
| `npx vitest run src/lib/river-training` | Only some tests |
| `npm run test:watch` | Tests again after each change |
| `npx vitest run src/test -u` | Writes [VERIFICATION.md](VERIFICATION.md) and [EQUATION_REGISTRY.md](EQUATION_REGISTRY.md) again, after a change that is meant |
| `npm run docs:checklist` | Writes the checklist again from `docs/requirements.json` |
| `npm run build`, then `npm run test:e2e` | Browser tests on the built program. Once before: `npx playwright install chromium` |
| `node scripts/deliberate-mistakes.mjs ../copy 100` | How many single mistakes the tests notice. It needs a copy of the repository, whose files it changes |
| `npm run test:performance` | Speed and memory. Close other programs |

## Find a calculation, and where it comes from

1. Look in [EQUATION_REGISTRY.md](EQUATION_REGISTRY.md): each equation names its source, page, file and test.
2. The files are in `src/lib/`. They hold no React and no screen.
3. The values beside published ones are in [VERIFICATION.md](VERIFICATION.md). In the program: Verification, “Run every example”.
4. `python independent/recalculate.py` works them out again by other routes. It needs `pip install numpy scipy shapely pyproj`.

## Add a calculation

1. Write it as a plain function in `src/lib/<topic>/`. Units in the names or comments. Return `null` or a reason when it cannot be worked out, never a guess.
2. Put a test beside it with an answer from **outside** this program: a printed example, a textbook, another program. Name the source in the test.
3. Add it to `src/lib/research/register.ts` with source, file and test. `src/test/equation-registry.test.ts` fails when the test does not read the file.
4. Run `npx vitest run src/test -u` and look at what changed in the documents.
5. If it can be worked out by another route, add it to `independent/recalculate.py` and `src/test/independent.ts`.
6. Show it in a workspace in `src/features/`. Say there what it cannot do.

## Add a river training method

Never from memory. The source must be at hand. In the program: Design studio, New method. In the code: `src/lib/river-training/registry.ts` for the professor's method, with the pattern of `published.ts`. The steps, the form of each record and the
tolerance policy: [METHODOLOGY_SPECIFICATION.md](METHODOLOGY_SPECIFICATION.md) and [river-training-module.md](river-training-module.md).

## Rules of the code

| Rule | Guarded by |
|---|---|
| Strict types, no `any` | `npm run typecheck`, `npm run lint` |
| Colours only as tokens in `src/app/globals.css` | `src/theme/tokens.test.ts` |
| Whatever is read back from storage is checked like a stranger's file | `src/data/stores.test.tsx` |
| Simulated values say so wherever they appear | `src/features/workspaces.test.tsx` |
| Documents agree with the program | `src/test/documents.test.ts` |
| Coverage never falls below the limits in `vitest.config.mts` | `npm run coverage` |

## Common troubles

| What you see | Reason |
|---|---|
| `VERIFICATION.md` does not match | A value or a text of a method changed. If that was meant: `npx vitest run src/test -u` |
| `the completion checklist agrees with the list` fails | Edit `docs/requirements.json`, not the checklist, then `npm run docs:checklist` |
| Browser tests cannot find Chromium | `npx playwright install chromium`, or `CHROMIUM_PATH=/path/to/chrome` |
| `EADDRINUSE :::3111` | A server of an earlier test run is still there. Stop it |
| `ExperimentalWarning: SQLite` | Harmless. Node.js calls its SQLite experimental |
| A page is old after a build | The offline copy. Settings, Without a connection, Remove |

## Commits and releases

Work on `upgrade/riversight-2.0`. `main` and the tag `baseline-phase0` are the original project and stay as they are. A release: raise the version in `package.json`, `package-lock.json` and `src/config/siteConfig.ts`, add it to
[CHANGELOG.md](../CHANGELOG.md), run everything in a clean clone, write the results into [TESTING.md](TESTING.md), then `git archive` and `git bundle`. **Pushing, publishing and deploying need the owner's word each time.**
