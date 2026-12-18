# Checks for the Labour Care Guide module

Written from `../specs/labour-care-guide.md` (its 24 scenarios, its clinical rules table and its
check plan), from its amendment 1 (`../specs/labour-care-guide-amendment-1.md`: scenarios 25 to 43,
planted faults 17 to 38, approved 18 Dec 2026), from its amendment 2
(`../specs/labour-care-guide-amendment-2.md`: scenarios 44 to 60, planted faults 39 to 60, approved
18 Dec 2026) and from the spec's section "The slice's interface" as amendment 2 changes it,
without reading the module's code. The module must pass them unchanged; a check is never changed to
make the module pass.

| Folder      | What                                                                                                                       | Scenarios                              |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `clinical/` | Tests of the pure functions of `src/clinical/` (Node's own test runner). No browser, no backend.                          | 3, 5, 7, 10, 11, 13, 15 and 16 (limits), 16 (the rule), 17; the table itself; 26 to 32 (`grid.test.mts`), 38 (`second-stage.test.mts`) |
| `browser/`  | Playwright scenarios on a site built with the module, against the O4 foundation's Docker test backend. Never dev3.        | 1 to 24; 25 (file 5); 26, 28, 29, 31 (file 6); 33 to 37, 39 to 43 (file 7); 44 to 49 (file 8); 50 to 60 (file 9) |
| `faults/`   | Plants one of the spec's planted faults in a copy of the module.                                                           | faults 1 to 6, 8 to 10, 14, 16; 18, 19, 21 to 28, 32, 35; 39, 41, 44, 56 (in the browser) |

The test files end in `.test.mts` and `.scenario.ts`, which the foundation's rule on backend calls
leaves out; the browser scenarios reach the backend through Playwright's request context, only to
set up made-up women and to read what was saved.

## Running them

`check:module` (the foundation's one command for a module) is not built yet. Until it is:

```sh
# The pure functions (seconds). LCG_MODULE_DIR is the module's folder, by default this one.
node --test labour-care-guide/checks/clinical/*.test.mts

# The browser scenarios. First, in the foundation's checkout: scripts/openmrs-wait.sh, npm ci,
# npm run site-full:install; then labour-care-guide/try-it.sh <foundation> serves the site on
# port 4300. The scenarios need the foundation's Playwright:
ln -sfn <foundation>/node_modules labour-care-guide/checks/node_modules
labour-care-guide/checks/node_modules/.bin/playwright test -c labour-care-guide/checks/browser/playwright.config.ts
```

`LCG_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `OPENMRS_URL` (default
`http://localhost:8080/openmrs`), `OPENMRS_USER` and `OPENMRS_PASSWORD` may be set. Each scenario
makes its own made-up woman (female, born 1997, family name `Lcgcheck` and six random letters)
with a visit; scenario 22 also makes a made-up second user, Grace Owusu. "The clock" is the
browser's, set by Playwright two days before today in the zone Africa/Nairobi, so that no time is
in the backend's future and a time shown in UTC by mistake is caught.

## Planted faults

```sh
node labour-care-guide/checks/faults/plant.mjs <n> <module folder> <scratch folder>   # prints the copy
LCG_MODULE_DIR=<the copy> node --test labour-care-guide/checks/clinical/*.test.mts       # must go red
```

A fault is planted through the names the interface gives (a file of `src/clinical/` is wrapped and
one thing in it made wrong), since the checks do not read the code. Fault 10 is also shown red
in the browser (scenario 5, a field left empty): the site is built from the faulty copy
(`try-it.sh` steps, with the copy's folder after `--o4-package`). Fault 16 is not: planted in
`mayStart` and in the cervix's plausibility limit, the start form still refused 4 cm, so something
the interface does not name also keeps it out; its browser half is to be planted with the code. Fault 14 is planted in the browser itself:
`LCG_PLANT=14` makes every observation's time the time of saving on its way to the backend.

Faults 7, 11, 12, 13 and 15 cannot be planted yet: 7, 11, 12 and 15 are in parts not built, and
13 is in the screens, whose code these checks do not read. They are to be planted by the session
that has the code, against these checks, once those parts are built.

**Amendment 1.** Faults 18, 19, 21 to 25 are planted in `buildGrid` (each cell's values changed on
the way out) and fault 32 in `secondStageAlert`, with `plant.mjs` as above. Faults 22 and 23 are
screen faults in the amendment's check plan; `plant.mjs` plants their pure half (every value of an
alerting cell an alert; at most three values a cell), which `grid.test.mts` also catches; their
screen half waits for the code. Faults 26, 27 and 28 are planted in the browser, in what the module
sends to the backend (`LCG_PLANT=26|27|28`: the coded ending left out; a caesarean's answer replaced
by a spontaneous birth's; the time she left saved under "Birth recorded"), and 35's backend half
(`LCG_PLANT=35`: every void the page asks for is answered as done and never reaches the backend).
Faults 17, 20, 29 to 31, 33, 34 and 36 to 38 are in the screens or the data folder, whose code
these checks do not read: they are to be planted by a session that has the code. The thinnest
slice (`05f5d47`) itself has faults 17 and 20 (the page reads the visit once; two values run
together), so scenarios 25 and 26 are red on it for those reasons.

## Names the checks fix for what is not built yet

The interface names everything the slice draws. For what it does not draw yet, the checks use the
names below, in the interface's own pattern. The builder provides them; if one should change, that
is decided before the checks are locked, not by editing a check to pass.

- Entry panel fields for every row, named by the row's `key` in `ALERT_TABLE`
  (`[data-labour-care-field="pulse"]`, `cervix`, `descent`, ...). A coded field is a `select`
  whose option values are the codes as written in "Recorded as", or radio buttons with those values.
- A row on the grid for each spec row (`tr[data-labour-care-row="15"]` and `"16"` for urine, each
  with its own printed alert), and cells as the interface has them.
- A value carries its observation's id: `[data-labour-care-value][data-obs="<uuid>"]`; a voided one
  has `data-voided="true"` and is struck through (`text-decoration-line: line-through`).
- Entered in error: clicking a value offers `[data-labour-care-entered-in-error]`, which opens
  `[data-labour-care-error-form]` with the field `errorReason` and `[data-labour-care-error-save]`
  (off until a reason is typed).
- Assessment and plan: `[data-labour-care-plan]` opens `[data-labour-care-plan-form]` (it names the
  alerts it answers) with the fields `assessment` and `plan` and `[data-labour-care-plan-save]`;
  then `[data-labour-care-plan-state="recorded"]`, and in the grid's row `tr[data-labour-care-row="plan"]`
  a `[data-labour-care-plan-mark]` in the column of the plan's time, which opens its text.
- Pushing began: `[data-labour-care-pushing]`, opening `[data-labour-care-event-form]` with the
  field `at` and `[data-labour-care-event-save]`. Second-stage columns have `data-stage="second"`.
  (A birth was `[data-labour-care-birth]` with the same form; amendment 1 replaced "Birth recorded"
  by "End the record", below, and that name is no longer used.)
- Alerts not tied to one value: the cervix rules C1 to C5 are listed with `data-row="19"`
  (the later examination's value also red), the second-stage rule C6 with `data-key="secondStage"`.
- Initials: `[data-labour-care-initials][data-column="<time>"]` reading the initials of whoever
  recorded the entries in that column.
- Due: `[data-labour-care-due]` reading "due" inside the cell of the next column to be filled.

### Added for amendment 1

The amendment names no screen element and no function. These follow the interface's pattern.

- **The grid function.** `buildGrid(rowKeys, activeLabourDiagnosedAt, observations, now, record?)` of
  `src/clinical/grid.ts`, times in milliseconds. `observations` is in the order they were saved, each
  `{ uuid, key, value, time, voided? }` (`key` as in `ALERT_TABLE`, `time` the time of observation).
  `record` is `{ pushingBeganAt? }`. It gives `{ columns, rows, alerts }`: `columns` in order, each
  `{ start, stage: 'first' | 'second' }`; `rows`, one for each key asked for, each `{ key, cells }`,
  a cell `{ column, values }` with `column` the column's `start`, its `values` top to bottom, each
  `{ uuid, value, time, alert, voided }`; `alerts`, the list at the top, each `{ uuid, key, value,
  time }`. A cell with no value may be left out. Values of equal time keep the order of saving:
  scenario 32 lists "104 struck through, the new 140, and the 140 of 10:40", and that is the only
  order of saving that gives it. (`clinical/amendment-1.mts`.)
- **The second-stage rule.** `secondStageAlert(parity, pushingBeganAt, now, endedAt?)` of
  `src/clinical/second-stage.ts` gives the time the alert was raised (pushing began plus the limit)
  or nothing (`null`, `undefined` or `false`). `endedAt` is the time of birth or of leaving.
- **A value's time and initials** (M5): pointing at or tapping a value shows
  `[data-labour-care-value-detail]` (one visible at a time, anywhere on the page) with the time of
  observation (`HH:MM`) and the recorder's initials (given name, family name). Not the `title`
  attribute: a tablet cannot point.
- **Ending a record.** `[data-labour-care-end]` ("End the record") on an open record opens
  `[data-labour-care-end-form]`. The reason is `[data-labour-care-field="endReason"]`, five radio
  buttons with the values `spontaneousVaginalBirth`, `assistedVaginalBirth`, `caesareanBirth`,
  `transferred`, `startedInError`, each labelled with the amendment's words, none checked. Then the
  fields `endedAt` (date and time of birth, or of leaving), `transferredTo` (text) and `errorReason`
  (text, for started in error). `[data-labour-care-end-save]` is off until the reason and what it
  asks are filled in. A refused time has `[data-labour-care-field-error="endedAt"]` saying why, and
  saves nothing. With started in error chosen, `[data-labour-care-end-warning]` says what will
  happen. A save the backend refuses keeps the panel open with its values and shows
  `[data-labour-care-end-failed]`.
- **The ending in the header**: `[data-labour-care-header-item="ended"]` with `data-value` the
  reason and `data-time` the time of birth or of leaving, reading "Record ended: caesarean birth"
  (or "spontaneous vaginal birth", "assisted vaginal birth", "transferred to <place>"), the time, and
  "Recorded by" with the initials. An ending marked entered in error keeps its item, with
  `data-voided="true"`, struck through. Clicking the ending offers `[data-labour-care-entered-in-error]`
  and the same error form as a value.
- **After started in error**: the page is `not-started` again, with `[data-labour-care-earlier]`
  naming the earlier record (its start time, "started in error", who and why) and
  `[data-labour-care-earlier-show]`, which shows it in `[data-labour-care-earlier-record]`: its grid,
  read only.
- **Settings** for the backend reads, under `concepts.`: `labourRecordEnded` (coded) with the answers
  `recordEndedSpontaneousVaginalBirth`, `recordEndedAssistedVaginalBirth`, `recordEndedCaesareanBirth`,
  `recordEndedTransferred`; `birthRecorded` and `transferredAt` (date and time); `transferredTo` (text).
  The test site's settings file and the test backend's dictionary gain them.

## Checks changed to follow amendment 1

Changing a check to match an approved change of the spec; none is loosened.

- **Scenario 18** (`browser/4-correcting-and-the-end.scenario.ts`). The amendment changes "A new FHR
  140 at the same time shows beside it" to "shows in the same cell, on its own line". The check
  asserted only that the new 140 was plain and the struck-through 104 still visible. It still asserts
  both, and now also: the 08:00 cell holds exactly these two values, the 104 voided and the 140 plain,
  and each is on a line of its own, wholly inside the cell, the cell not scrolling. It does not fix
  which of the two is on top: both have the same time, and scenario 18 does not say.
- **Scenarios 16 and 21** (`browser/3-alerts.scenario.ts`, `browser/4-correcting-and-the-end.scenario.ts`).
  The amendment reads "After 'Birth recorded'" as "after the record is ended with a birth", meaning
  unchanged. The step that recorded the birth through `[data-labour-care-birth]` now ends the record
  with a spontaneous vaginal birth at the same time, through "End the record". What is asserted after
  it is unchanged.

## What these checks do not do

- They do not run `check:module`, the rules or the smoke test: that is the foundation's.
- Scenario 9 reads O3's "Vitals & Biometrics" page for the values; it does not check which concepts
  O3 reads, only that the values appear there.
- Scenario 19 checks for no edit button, no field holding the saved value, and no write to an
  observation other than voiding; it cannot prove no screen anywhere offers an edit.
- No type check is run on these files: the modules repository has no tooling yet.
- Amendment 1: the time at which a record was marked started in error, and the time in "Recorded by
  ... at", are not checked: the browser's clock is set two days back and the backend's is not, so
  which clock the module shows them by cannot be told apart here. Rule E8 is checked for the header
  only (scenario 43). Whether a tall row stays readable on a small tablet is not checked. The vitals
  page is read for "96" (scenario 41) after O3 has drawn it, with a control read while the record
  stands; it does not check which concept O3 reads.

## Amendment 2: the menu entry by recorded sex, and the entry form in the chart's side panel

Scenarios 44 to 49 are `browser/8-chart-entry.scenario.ts`, 50 to 60 `browser/9-side-panel.scenario.ts`.
The amendment asks for no new pure function, so there is no new pure test. Nothing is compared with
O3: a check asks whether the warning is shown, what it names and what each answer does.

### What the checks lean on

From the amendment's "What this changes", "The slice's interface": the entry is the link reading
"Labour care" (hidden: no such link anywhere on the page); `[data-labour-care-panel]` is the form's
content in O3's side panel and not inside `[data-labour-care]`; the new `[data-labour-care-save-ended]`;
the setting `hideChartEntryFor`; the warning and the panel's ✕ are O3's. The rest are O3's own names
on screen, found the way the foundation's walk of the site finds them, and tried on 18 Dec 2026 on
O3's own "Record vitals" side panel of the reference site (framework 11.0.0, chart 13.0.1):

- **The warning**: a dialog holding a button named "Discard changes" (O3 draws it as a danger
  button, whose name a screen reader hears as "danger Discard changes") and one named "Keep
  editing". It names the form by its side panel's title ("**Record Vitals and Biometrics** has
  unsaved changes"), so scenario 53 asks that it contains "Record observations" (rule P4).
- **The panel's ✕**: the button "Close" in the side panel's header (`banner` "Workspace header")
  that sits with the form.
- **Moving around the chart, inside the app** (never by loading an address afresh, which reloads
  the browser page and loses the form whatever the module does): the chart's left menu
  (`navigation` "Left navigation"); the home page through O3's logo link; another patient's chart
  through "Search patient", her name, and her result in the list drawn as it is typed (pressing
  Enter goes to O3's search page first, which is itself leaving the chart). A mark set on the page
  shows it was not reloaded (scenarios 46, 51, 52).
- **"Settled"** for the menu: O3's "Vitals & Biometrics" entry drawn, the patient's name on screen,
  and three seconds more. Scenarios 44 and 48 also watch every link drawn from before the chart's
  first drawing, so an entry shown for a moment and then taken away is caught (fault 40); the watch
  proves itself by seeing "Vitals & Biometrics".
- **Recorded sex**: the made-up patients are made with the backend's `F`, `M`, `O` and `U` (all
  accepted by the test backend, tried 18 Dec 2026); scenario 46 changes it with `POST person/<id>`.
- **The page for a patient not recorded as female**: `data-state="not-female"` (the slice's
  interface), its text matching "recorded as female", and no start. Today's module already shows
  this for a man (scenario 49 passes on it).

### How a site gets another value of `hideChartEntryFor` (scenarios 47 and 48)

The amendment lists this as not known. The checks do it the way scenario 23 already gives the site
a setting: the site's settings file, `labour-care.config.json`, is served to the browser with the
module's `hideChartEntryFor` changed (`withSettings` in `browser/support.ts`), so the same build
serves. The values are written as the amendment writes them: `["male", "other", "unknown", "female"]`
and `[]`. Under the foundation's one command for a module (`check:module`), whether a scenario may
change what the site serves this way is not settled; this works when the scenarios are run by hand
as above.

### For the builder to state

- That `hideChartEntryFor` takes the words `male`, `other`, `unknown` (and ignores `female`), as
  above, and that the backend's `O` and `U` are read as other and unknown.
- How soon an untouched form's time of observation follows the clock. Scenario 57 moves the
  browser's clock without a reload and allows 65 seconds for the field to follow it, and waits 65
  seconds before it says a time has not moved.
- The names of the workspace and its window in `routes.json` (the amendment asks for them; no
  check leans on them).
- Whether "Assessment and plan" (`[data-labour-care-plan]`) is offered with no alert. Scenario 60
  records an alerting FHR first, so that it is.

### Changed to follow amendment 2

Both were named in the amendment's "What this changes". None is loosened.

- **Scenario 7** (`browser/2-recording.scenario.ts`). Each of its three refused entries was closed
  with "Cancel", which closed the panel. Each is a touched form, and "Cancel" on a touched form now
  raises the warning (rule P4). The check now expects the warning after "Cancel", answers "Discard
  changes", and then, as before, expects the panel gone. What it asks of the refusals is unchanged.
- **The panel is no longer inside `[data-labour-care]`.** No existing check looked for the panel or
  its fields inside `[data-labour-care]`: `panel()` already found it anywhere on the page, and
  scenario 19 already looked in both. So no check changed for it.

### Planted faults of amendment 2

Planted in the browser, through the site's settings file or what is sent to the backend, as faults
14 and 26 to 28 are (`LCG_PLANT=<n>` with the browser scenarios):

- **39** (the entry shown for every patient): the site's file is served with `hideChartEntryFor`
  empty. Scenario 44 must go red.
- **41** (shown only for a patient recorded as female): served as `["male", "other", "unknown"]`.
  Scenario 45 must go red.
- **44** (the setting is ignored): `withSettings` serves the site's file unchanged. Scenario 47 must
  go red.
- **56** (the time keeps following the clock after a value is typed, so the time saved is the time
  of saving): planted as fault 14 is. Scenario 57's first test must go red, at the backend.

None can be shown red before the amendment is built: today's module already shows the entry for
everyone and keeps the time at the minute the form opened, so scenarios 44 and 57 are red already
and 45 and 47 green whatever the setting. The planter of the builder's session shows them red.

Faults 40, 42, 43, 45 and 46 are in the menu entry's code, and 47 to 55 and 57 to 60 in the entry
form's: they need the code, for the builder's session.

### What these checks do not do

- **Scenario 55 looks at every frame the browser draws**, from the moment she sets off for the
  second woman's chart until that chart has settled after "Discard changes". At each frame whose
  address names the second woman it fails if any of these is on screen (drawn, not hidden): the
  entry form, a field holding the 140 she typed, the first woman's name, or the first woman's record
  (its header's time of diagnosis). The message says what was seen, when, whether the warning was up
  and whether the second woman's name was on screen too. **Found while writing it:** with O3's own
  "Record vitals" side panel on the same site, half typed, going to another patient's chart through
  O3's search changes the address to the other patient's first; the warning then shows over the
  first patient's chart, her name, her banner and her half-typed form, all still on screen.
  Scenario 55's own watch, run once on that panel with 140 typed, reported "a field holding 140,
  her name … under /openmrs/spa/patient/<the second patient>/chart/, the warning up", and not the
  second patient's name: so the watch sees what it is meant to see. So
  scenario 55 is likely to be red on the built module unless the module keeps the address from
  changing before the warning, which the amendment does not say it can. That is for the project
  owner to settle (the amendment's "What I do not know"); the check is not made weaker for it.
- Scenario 54 does not ask what is on screen while the warning is up: in the same trial the address
  was already the home page's.
- Not checked: tablet width; a reload or closing the tab with a form open (the amendment accepts
  that it is lost); two tabs, a session timing out, logging out; whether reading the patient for the
  menu costs a second call to the backend.
- Scenario 44 watches for a link reading "Labour care" anywhere on the page, not only in the left
  menu; so does every "no entry" check.
