# Accessibility

Aim: WCAG 2.2, level AA. **No person who depends on a screen reader, a magnifier or voice control has tried the program**, so the aim is not claimed as reached.

## What was checked

| Topic | How | Result |
|---|---|---|
| Rules that a program can judge | axe-core on all 21 workspaces and on inner views and dialogs, dark and light: `e2e/quality.spec.ts` | No fault |
| Contrast | The same, and every pair of the colour tokens: `src/theme/tokens.test.ts` | 4.5 to 1 for text, 3 to 1 for controls and lines that carry meaning |
| Keyboard | A test reaches every control of a page by Tab, sees where it stands, and is never trapped | Pass |
| Dialogs and menus | The place returns to the button that opened them; Escape closes | Pass |
| Names, labels, errors | Each field has a label. A fault is written beside it, joined to it, and announced | Pass |
| Headings, tables | One main heading; tables have captions and header cells | Pass, on every page |
| Enlarged text | 400% on 1280 px, which is 320 px | No page scrolls sideways |
| Less motion | Nothing moves by itself when the system asks for less | Pass |
| Meaning by colour alone | States have a sign and a word; series differ by dash as well | Checked by eye |
| Charts | Telemetry, Historical analytics and Sediment write lowest, highest and mean in words beside them, and export the values as a table | By eye |
| Screen reader | Orca 46 in Firefox, driven by a script; what it said is in [TESTING.md](TESTING.md) | Names, states, tables and faults are spoken |
| Single-key shortcuts | Can be switched off in Settings | As WCAG 2.1.4 asks |

## Known weak places

| Place | Why | What helps today |
|---|---|---|
| Map | Shapes cannot be drawn by keyboard | Layers can be imported; places can be typed; stations are also a list |
| 3D reach | A picture by nature | The same data as a plan, a section and numbers |
| Charts | A line is not read aloud point by point | Export to CSV; statistics beside it |
| Reading points from a picture of a chart | Needs a pointer | Type the points into the table |
| Long tables on a phone | Scroll sideways inside their frame | The frame can be reached and scrolled by keyboard |

## How to complete it

One person who uses a screen reader every day, one who uses only a keyboard, and one with low vision, each with these tasks: import a record, find its highest value, write a rule, enter a method and read its result. Write down where they
stop. That is requirement T13 in the checklist.
