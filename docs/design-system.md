# RIVERSIGHT design system

Built from specification sections 7.1 to 7.5. Later parts of section 7, and all of section 8, have not been received.

## Idea

RIVERSIGHT should look like a river surveyor's instrument, not a dashboard template.

- **The staff gauge** is the signature. It is the graduated board used to read river level. It appears in the symbol, the
  loading mark and the depth display, and nowhere else.
- **Diagonal hatching** marks provisional work on engineering drawings. Here it marks simulated data and unverified results.
- **Strips and tables** come before cards. Related figures share one ruled panel; telemetry shares one time axis.

## Rules

1. Colours are defined only in `src/app/globals.css`. Tailwind's own palette is off, and `tokens.test.ts` fails if a colour is written elsewhere.
2. State is shown by icon and words, never colour alone.
3. Chart colours identify series. Status colours are never used for series.
4. An area is filled only when its axis starts at zero.
5. Motion only answers an action or shows loading. All motion stops when reduced motion is requested.
6. No logo or name may imply endorsement by an institution or government body.

## Layout

- `Workspace` gives each page its title, data statement and toolbar. `Pane` and `PaneGrid` dock its parts edge to edge, with
  one-pixel rules and no gaps. Cards (`Panel`) remain only in the list of sample alerts.
- `Split` puts two panes side by side with a border the user can drag, or move with the arrow keys. Sizes are saved with the layout.
- The timeline appears below the workspace when the 90-day record is on and the page has readings. It is the only place to
  choose the range and the clock.
- The clock line is a layer over a chart, not part of it, so playing the record does not redraw charts. A component that need
  not follow the clock uses `useTelemetryFrame` in place of `useTelemetryState`.
- Details of whatever is selected go in the `Inspector`, not in the workspace. It stacks below the page on small screens.
- From 1024 px up, the window does not scroll; panes do.

## Colour tokens

| Role | Tailwind name | Dark | Light |
|---|---|---|---|
| Primary background | `canvas` | #111413 | #e8ebe8 |
| Secondary background | `chrome` | #171b1a | #f3f5f2 |
| Panel | `surface` | #1c2120 | #fcfdfb |
| Elevated surface | `raised` | #262c2a | #ffffff |
| Interactive surface | `interactive` | #2d3532 | #e0e5e0 |
| Primary text | `ink` | #eef2ef | #16211d |
| Secondary text | `ink-2` | #bfc9c4 | #43524c |
| Muted text | `ink-muted` | #9caaa3 | #54635d |
| Border | `line` | #2f3735 | #d0d7d1 |
| Control border | `line-strong` | #788781 | #6d7d76 |
| Focus ring | `focus` | #93e4d8 | #0b635f |
| Primary accent | `accent` | #5bcdc6 | #0b635f |
| Secondary accent | `accent-2` | #8fc07a | #3f6b1f |
| Success | `ok` | #58c08f | #17694a |
| Warning | `warn` | #e3a83f | #855000 |
| Critical | `crit` | #f2817a | #ae2a22 |
| Informational | `info` | #79b2f2 | #1d5ba6 |
| Unavailable | `unavailable` | #a0aca6 | #55625d |
| Simulated data | `simulated` | #b3abf0 | #564aa8 |
| Unverified result | `unverified` | #e39cc6 | #963c74 |
| Chart series | `series-1` to `series-3` | #2aa5b8, #d18a2c, #8b7fe0 | #0081a0, #b86a10, #6a5bc4 |

The dark theme is graphite and the light one is chart paper. Their backgrounds are neutral, so that
colour is left for water depth, chart series and states.

Every text token has at least 4.5:1 contrast on every surface, checked by `tokens.test.ts`. The series colours passed a
colour-vision-deficiency check in both themes. Three is the tested limit; validate again before adding a fourth.

Water depth uses `depth-1` to `depth-6`, one hue from light to dark, and `land` for dry ground. A test checks that each
step is darker than the one before.

## Themes

Dark is the default. Light and "match system" are also offered, and the choice is saved in the browser. A short script in
`<head>` sets the theme before the first paint. Charts and map overlays use the tokens directly; OpenStreetMap has
one light style, which a CSS filter darkens. Reports are drawn for white paper and ignore the theme. The 3D view reads the tokens again when the theme changes. Use `useTheme()`
only where CSS cannot do the job.

## Type

IBM Plex Sans (SIL Open Font License) at two widths, served from the application itself. Its figures are tabular.

| Role | Class | Used for |
|---|---|---|
| Application title | `type-app` | Wordmark |
| Workspace title | `type-workspace` | Page heading |
| Section heading | `type-section` | Section within a panel |
| Panel heading | `type-panel` | Panel title |
| Metric label | `type-metric` | Name of a value |
| Scientific value | `type-value`, `type-value-lg` | The value |
| Measurement unit | `type-unit` | Unit after a value |
| Metadata | `type-meta` | Times, states, controls |
| Table heading, table value | `type-th`, `type-td` | Tables |
| Caption | `type-caption` | Notes under content |
| Source reference | `type-source` | Citations |
| Warning message | `type-warning` | Problems |
| Body text, equation | `type-body`, `type-equation` | Added to the specified list |

## Brand files

| File | Use |
|---|---|
| `src/components/brand/BrandSymbol.tsx` | Symbol in the interface |
| `src/components/brand/Wordmark.tsx` | Symbol with name |
| `src/components/brand/Loading.tsx` | Loading mark |
| `src/app/icon.svg`, `favicon.ico`, `apple-icon.png` | Browser and device icons |
| `siteConfig.attribution` | Footer and report attribution |
