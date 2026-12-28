# User guide

RIVERSIGHT opens with **simulated** readings, so that every tool can be tried at once. They describe no real river. This guide shows how to
bring your own data, study it and write it up. Nothing here needs programming.

## Five words used everywhere

| Word | Meaning |
|---|---|
| **Live, Record, Your data** | Three sources, chosen at the top. Live and Record are simulated. Your data holds only what you brought in |
| **Workspace** | One page of the list at the left. Open ones stay as tabs |
| **Inspector** | The pane at the right: details of whatever you chose |
| **Clock** | The bar at the bottom. It moves every workspace to the same moment |
| **Preliminary** | Not checked by an engineer. Everything RIVERSIGHT calculates is preliminary |

**Ctrl K** finds anything: a page, a station, a dataset, a note, an equation. The keyboard shortcuts are listed in Settings.

## Bring in a gauge record

1. **Data studio > Import a file.** Choose *Time series*. To practise, use **load a real record**: twelve years of a river in the USA.
2. Drop a CSV file. Check the time column, the way dates are written, and **the time zone**. A date such as 03/04/2026 can mean two days, and the program tells you when it cannot know.
3. For each column, say what it measures and in which unit.
4. Under *Faults in the file*, say what stands for a missing value, for example `-999`. Nothing is repaired unless you ask.
5. Give a name and **the source**, say whether the values are observed, and choose the station they belong to.
6. **Import.** Then choose **Your data** at the top. The map, the charts, the history and the reports now show your record.

A wrong reading can be left out or replaced under **Correct**, with a reason. Under **Details** you can return to any of the last ten versions.

## Bring in a survey

- **One cross-section:** columns `distance` and `elevation`.
- **A reach:** columns `chainage`, `distance`, `elevation`. Add `easting` and `northing`, or `longitude` and `latitude`, and the survey can be
  drawn on the map. Choose the UTM zone yourself: a wrong one puts the survey hundreds of kilometres away.

Then open 3D reach, Bathymetric lab or Navigable depth and choose the survey under *Reach*. Set the **water level** at the first section and the
**fall of the water** in metres for each kilometre. With a fall of 0 the surface is level, which no long river is.

With two surveys of the same sections, the Bathymetric lab shows what rose and what fell, and finds **zones of deposition or erosion by your own
limit**.

## The map

| To do | How |
|---|---|
| Add a layer | **Add layer**: GeoJSON, KML from Google Earth, a shapefile (choose its .shp, .dbf and .prj together), or a CSV of points |
| Measure | *Measure distance* or *Measure area*, then click. Save keeps it as a drawing |
| Work out a new layer | **Work out**: buffer, overlay, a surface between points, or the depth of a survey |
| Colour by value | Open the layer, then *Colour by* |

The streets come from OpenStreetMap and need the internet. A grid replaces them without it.

## Watch and warn

**Alerts and incidents > Rules.** Write a limit and where it comes from. Rules judge your data while the page is open. If the owner of the
server switched storage on, **On the server** sends the same rules there, and they go on working with every page closed. The same page notices
stations that stop reporting, shows what devices say about their battery and clock, and makes a key for each logger. These are not official warnings.

## Forecast

**Forecast lab.** Choose a method and look first at **Error on the test part**: a forecast is worth something only if its error is clearly
smaller than that of *No change*. *Trained models* learn from several series. On the American record, a model's error was 21% smaller than that of *No change* a day ahead and 30% a week ahead.
But just before the river rose it was hardly better, so it is no flood warning. [PREDICTIVE_ANALYTICS.md](PREDICTIVE_ANALYTICS.md) explains why.

## River training works

**Design studio.** The professor's method has not been supplied, so there is no design to calculate yet.

- **New method** types a method in, with a page number for each equation.
- **Published method…** opens two procedures of a handbook of the Central Water Commission. They show how the studio works. *They are not the
  assignment.*
- **Reference pages** shows a PDF or photograph beside the form, on this computer only.
- **Site data > Calculate > Verify** gives results, every step behind them, and a comparison with solved examples. “How much do these examples prove?” says what they leave untested.

Sketched walls are drawings. They calculate no scour, spacing or strength.

## Decide

**Scenarios > Decisions.** Write the question, the criteria and the source of each limit. The program looks up the values and says what follows
from *your* rule. **Risks** works the same way, on the scale of your own manual.

## Write it up

- **Reports:** choose the parts, the stations and the period, then print, or save as HTML or Markdown.
- **Charts:** the picture button at the top right of a workspace saves any chart with its source. Simulated ones say so in the picture.
- **Research library:** notes, sources, and a register of every equation.

## Keep your work safe

Everything is stored **in this browser, on this computer, for this address**. Clearing the site data deletes it.

- **Settings > Download backup** saves all of it in one file; see [BACKUP_AND_RESTORE.md](BACKUP_AND_RESTORE.md). Do this before clearing the browser or changing computers. Reference pages are not included.
- **Settings > Without a connection** keeps the program itself, so that it opens in the field.

If something fails, **Diagnostics** lists what works here and the last faults of the program.

## What it cannot do

It does not predict floods, scour or deposition, does not replace a survey, and has not been reviewed for engineering decisions or navigation.
