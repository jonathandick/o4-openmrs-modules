# Checks for the critical care chart module

Demonstration track. Written from the spec `../specs/critical-care-chart.md` (its rows table, its rules,
its 20 scenarios, its check plan and "The interface a checks session needs"), without reading the
module's code. They are not proven by planted faults and they do not hold the module up.

**Not run.** When they were written no module had been built, so neither the pure tests nor the
browser scenarios have run against it. What was done: every file type-checks (`tsc -p .`), Playwright
lists the 20 scenarios (`--list`), and the pure tests were run once against a throwaway
implementation of the spec's arithmetic, kept outside the repository, to make sure the tests agree with
each other and with the spec's worked examples. That is not evidence about the module.

| File | What | Spec |
| --- | --- | --- |
| `clinical/rows-table.test.mts` | `ROWS_TABLE` against the spec's rows table: 21 rows, keys, units, sources, module's limits; the printed column; each edge named in the "Out of range when" cells, read from the spec's text | the rows table; scenario 18 |
| `clinical/out-of-range.test.mts` | `outOfRange` at each edge, both sides; the rows never marked | scenario 8 |
| `clinical/worked-out.test.mts` | `meanArterialPressure`, `urinePerKgPerHour`, `columnOf`, `fluidDayOf`, `fluidLines` | scenarios 9, 11, 12, 17; rules T1, T2 |
| `clinical/expected.mts`, `clinical/module.mts` | what the checks expect; loading the module's `src/clinical/` and the spec | |
| `browser/1-finding-and-starting.scenario.ts` | not admitted, no visit, the menu entry, starting, a missing setting | 1 to 4 |
| `browser/2-recording.scenario.ts` | the side panel: what is saved, where it goes, what is refused, shown before saving, a failed save, O3's vitals | 5, 6, 7, 10, 15, 20 |
| `browser/3-out-of-range.scenario.ts` | marks on the grid, MAP, urine per kg, a value not one of the row's, the printed column | 8, 9, 12, 13, 18 |
| `browser/4-fluids-and-days.scenario.ts` | the fluid lines and the fluid day; "Earlier day", "Later day" | 11, 17 |
| `browser/5-panel-closing-and-another-nurse.scenario.ts` | the panel kept while moving around the chart, closed after discharge, a second user | 14, 16, 19 |
| `browser/support.ts` | the site, the backend, made-up patients, the clock, steps on the page (copied and adapted from the Labour Care Guide's checks) | |

Every scenario has a browser check, including those the check plan gives to the pure tests (8, 9, 11,
12, 17, 18); for those, the values are saved through the backend as "What is saved" describes and only
the grid is read.

## Running them

```sh
# The pure tests (seconds). CCC_MODULE_DIR is the module's folder, by default this one.
node --test critical-care-chart/checks/clinical/*.test.mts

# The browser scenarios. The site built with the module and the test set-up
# (test-backend/critical-care-chart/, the builder's) must be up, as for the Labour Care Guide's
# try-it.sh. The scenarios need the foundation's Playwright:
ln -sfn <foundation>/node_modules critical-care-chart/checks/node_modules
critical-care-chart/checks/node_modules/.bin/playwright test -c critical-care-chart/checks/browser/playwright.config.ts

# Type-checking only:
critical-care-chart/checks/node_modules/.bin/tsc -p critical-care-chart/checks
```

`CCC_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `CCC_SETTINGS_URL` (the site's
settings file for the module; default `<site>critical-care-chart.config.json`), `OPENMRS_URL`
(default `http://localhost:8080/openmrs`), `OPENMRS_USER` and `OPENMRS_PASSWORD` may be set.

Each scenario makes its own made-up patient (male, born 1968, family name `Ccccheck` and six random
letters) with a visit at "Inpatient Ward" from 00:01 and an "Admission" encounter at 06:00; scenario
19 also makes a made-up nurse. The browser's clock is fixed by Playwright three days before today,
in the zone Africa/Nairobi, so no time is in the backend's future and a time shown in UTC is caught.
The pure tests run in Asia/Kolkata (UTC+05:30; `CCC_TZ` changes it), so a clock hour worked out in UTC
starts at half past and is caught.

## Shapes the checks assume

The spec names these without fixing their shape. The checks read them leniently; if the module
differs, that is for the project owner to settle, not for a check to be edited to pass.

- **Where the functions are.** `ROWS_TABLE` is read from `src/clinical/rows-table.ts`; the six
  functions from whichever `.ts` file of `src/clinical/` exports them.
- **`ROWS_TABLE` lines.** `unit` and `source` are the spec's cells character for character; `label`
  is the "Row" cell or its beginning; `moduleLimits` is the cell's text or the same numbers;
  `outOfRange` is compared only when it is text (its edges are checked through the function).
- **`printed`** (and the screen's range column) is the checks' reading of "Out of range when":
  `≤50, ≥91`, `≤110, ≥220`, `<65`, `≤11, ≥21`, `≤95`, `V, P, U`, `≤36.0, ≥38.1`, `<0.5`, `see row 17` for
  urine output, `none` for never (`clinical/expected.mts`).
- **`outOfRange(key, value)`** gives `true` when marked; coded rows take their codes. It is called for
  the worked-out keys too (`map` with the rounded MAP, `urinePerKg` with the unrounded value).
- **`urinePerKgPerHour`** gives the unrounded value or the value rounded down to two decimals, and
  nothing (`null`, `undefined` or `NaN`) with no weight.
- **`fluidLines(observations, dayStart)`** is given `{ key, value, time }` (time of observation in
  milliseconds) and the fluid day's start in milliseconds. It gives, for each column, the four lines
  `inThisHour`, `outThisHour`, `balanceThisHour`, `runningBalance` (numbers or `"+100"`), as an array
  of objects carrying their column (`column`, `start` or `time`), or an object or `Map` keyed by it. A
  column with no fluid entry has no line or empty ones. An hour with only an "in" has `outThisHour` 0.
- **`columnOf`, `fluidDayOf`** give a time as milliseconds, a `Date`, or `YYYY-MM-DDTHH:MM`.
- **On screen**, worked-out values are read from `data-value` on the cell or on an element inside it
  (MAP can have several in one cell, rule T2), and their mark from `data-out-of-range` on the same
  element. Header times' `data-value` is `YYYY-MM-DDTHH:MM`. The menu entry is O3's left-menu link
  "Critical care chart". "Later day" off means a disabled control.
- **The settings file** is fetched at `CCC_SETTINGS_URL` and holds the settings under
  `@o4-modules/critical-care-chart`.

## What is not checked

- **Mocked parts.** The spec names none, so there is no check that the screen says a part is mocked.
- Rules P1 to P9 beyond scenario 14 (moving to another patient, the time of observation following the
  clock until a value is typed); the Labour Care Guide's checks cover them for that module only.
- The start form's latest weight on record shown beside the weight field; the start time in the
  future; "scrolled to the current hour" beyond the column being in view.
- The tint of a marked cell and the circle round a marked value (only the value's red is checked).
- Rule D3's lower limit in the FiO2 message: the module's 21 is narrower than the dictionary's, and the
  spec does not say which the message names, so only the upper limit is looked for.
- MAP halves: (systolic + 2 × diastolic) ÷ 3 of whole numbers never ends in .5, so "halves up" cannot
  be shown.
- A second admission in the same visit (rule A3), a visit that has ended (`data-reason="visitEnded"`),
  transfers, a site's `fluidDayStartsAt` other than 07:00 on screen (it is in the pure tests).
- The test set-up itself (`test-backend/critical-care-chart/`), which is the builder's.
- Tablets, summer time, a week of hourly entries.
