# Predictive analytics: what it does, how well, and why

The forecast lab holds six simple methods and a trained linear model. This page is about the trained model, because its first test on a real river
gave a poor result: **nothing gained one day ahead, 7% a week ahead**. It explains why, what was changed, and what is still not possible.

None of the methods knows river physics, rain or the catchment. **None is a flood or navigation warning.**

## The rules of the investigation

- The record: Choptank River near Greensboro, Maryland, 4,383 days, US Geological Survey (public domain).
- It is cut by time: 52.5% training, 17.5% validation, 30% test. The cut did not change.
- The measure did not change either: mean absolute error in m³/s, compared with the guess that nothing changes.
- **Every choice was made on the validation years.** The test years were looked at afterwards. They had been used once before, for alpha.7,
  so they are no longer quite fresh. For that reason a second river, never used here before, was tested last.
- `independent/forecast_study.py` repeats all of it.

## Is there a leak?

A leak, such as a value from the future among the inputs, would make a model look better than it is. Checked:

| Possible leak | Finding |
|---|---|
| A later reading among the inputs | None. Changing every reading after the cut changes neither the weights nor the validation errors (`real.test.ts`) |
| Mean and spread taken over the whole record | No, over the training part only |
| Penalty or scale chosen on the test years | No, on the validation years |
| Test forecasts that read training days | No. The first forecast of the test part starts after its first 14 days |
| Gaps filled from later readings | Nothing is filled. A start that needs a missing reading is passed over and counted |
| Forecasts that overlap | They do, day by day. Neighbouring errors are alike, so 1,295 forecasts are worth far fewer independent ones. No significance is claimed |

## Why the first model gained nothing

1. **It minimised the wrong error.** Ridge regression makes squared errors small. The flow of this river is mostly near 2.6 m³/s and once reached 246. A few
   floods ruled the fit, and the model paid for them on all other days. The check then used the mean error, where ordinary days count.
2. **The penalty ran to the end of its list.** The largest value on offer, 10, was chosen. With 100 on offer the validation years choose that, and the model
   shrinks towards “nothing changes”. That is an honest answer: on plain values there was nothing worth learning.
3. **One day ahead, no change is hard to beat.** The flow of one day and the next go together (correlation 0.75, and 0.96 for the logarithm), while the daily
   change says little about the next change (0.07).
4. **Half of the error comes from rises that the past does not announce.** On 19% of the days the flow rises by over 10%, and these days hold 49% of the
   one-day error. Rain causes them, and there is no rain among the inputs.

Points 1 and 2 are faults of the method and could be corrected. Point 4 is a limit of the data.

## What was changed

The program now also fits the model to the **logarithms** of all series, where a change of 10% counts the same at low water and in a flood. The validation part
chooses between values and logarithms, as it chooses the penalty. It is offered only when every value is above zero.

Smaller mean error than “no change”, 14 past days:

| River and part | Model | 1 day | 3 days | 7 days | Before the greatest rises, 1 day |
|---|---|---|---|---|---|
| Choptank, validation | Values | 0% | 0% | 0% | 0% |
| | Absolute error instead of squared | 17% | 17% | 19% | 3% larger |
| | **Logarithms** | **19%** | **21%** | **23%** | 9% |
| Choptank, test | Values | 0% | 1% | 2% | 0% |
| | **Logarithms** | **21%** | **27%** | **30%** | 9% |
| Ngaruroro, test (never used before) | Values | 6% larger | 3% | 7% | 1% |
| | **Logarithms** | **15%** | **22%** | **23%** | 1% larger |

The figure of alpha.7, 7% at a week, came from the penalty of 10. By the root mean square error, which floods rule, the model on logarithms gains only 2% one
day ahead on the Choptank and 9% on the Ngaruroro.

The Ngaruroro at Kuripapango, New Zealand: 4,651 days without a gap, 8 April 1988 to 31 December 2000, from the R package `lfstat` 0.9.15 (GPL), after Gustard and
Demuth, *Manual on Low-flow Estimation and Prediction*, WMO No. 1029, 2009. It was fetched for this test on 27 December 2026 and is not part of RIVERSIGHT.

**The band was wrong as well.** It was one width for all days, and was meant to hold 80% of the readings. When the river was high, it held 32%. For a model on
logarithms the band is now a share of the forecast. It holds 75% over all days and 75% when the river is high: still less than 80%, and the program says so.

## What is still not good

- **It cannot warn.** Before the greatest rises it gains 9% on one river and nothing on the other. The screen now shows this figure beside the overall error, for
  every model.
- Two rivers are not proof for a third. The study river has no record here.
- The six simple methods still use a band of one width. On a river it will be too narrow in floods. The screen reports the share of readings that it held.
- A forecast from logarithms is nearer to the middle value than to the mean. Added up over a year it gives too little water. The bias is shown.

## What would help

| Need | Why |
|---|---|
| Rainfall, measured or forecast | It causes the rises. Without it, no model of this kind can announce them |
| A gauge upstream | Water that is on its way can be seen there. The lab takes up to eight series |
| Hourly readings of the study river | The Choptank record holds one value for each day |
| The limits of the study river, with their source | Only then can anyone judge how many hours of notice matter |
