# Checks for the Labour Care Guide module

Written from `../specs/labour-care-guide.md` (its 24 scenarios, its clinical rules table and its
check plan), from its amendment 1 (`../specs/labour-care-guide-amendment-1.md`: scenarios 25 to 43,
planted faults 17 to 38, approved 18 Dec 2026), from its amendment 2
(`../specs/labour-care-guide-amendment-2.md`: scenarios 44 to 60, planted faults 39 to 61, approved
18 Dec 2026; scenario 55 reworded and fault 61 added, approved the same day), from its amendment 3
(`../specs/labour-care-guide-amendment-3.md`: scenarios 61 to 72, planted faults 62 to 81, approved
18 Dec 2026) and from the spec's section "The slice's interface" as amendments 2 and 3 change it,
without reading the module's code. The module must pass them unchanged; a check is never changed to
make the module pass.

| Folder      | What                                                                                                                       | Scenarios                              |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `clinical/` | Tests of the pure functions of `src/clinical/` (Node's own test runner). No browser, no backend.                          | 3, 5, 7, 10, 11, 13, 15 and 16 (limits), 16 (the rule), 17; the table itself; 26 to 32 (`grid.test.mts`), 38 (`second-stage.test.mts`); amendment 3's pure tests (`answers.test.mts`) |
| `browser/`  | Playwright scenarios on a site built with the module, against the O4 foundation's Docker test backend. Never dev3.        | 1 to 24; 25 (file 5); 26, 28, 29, 31 (file 6); 33 to 37, 39 to 43 (file 7); 44 to 49 (file 8); 50 to 60 (file 9); 61 to 65, 70, 71 (file 10); 66 to 69 (file 11) |
| `set-up/`   | A check of the test set-up (`../../test-backend/`) against a fresh Docker test backend. No browser.        | 72 |
| `faults/`   | Plants one of the spec's planted faults in a copy of the module.                                                           | faults 1 to 6, 8 to 10, 14, 16; 18, 19, 21 to 28, 32, 35; 39, 41, 44, 56 (in the browser) |

The test files end in `.test.mts` and `.scenario.ts`, which the foundation's rule on backend calls
leaves out; the browser scenarios reach the backend through Playwright's request context, only to
set up made-up women and to read what was saved.

## Running them

The whole module, with the foundation's one command, from the foundation's checkout. Start a FRESH test
backend first and wait for it (scenario 72 needs both, and the command starts a backend only after the
module's tests):

```sh
npm run check:module -- <this repository>/labour-care-guide
```

For the checks, `package.json` names (`o4Check`) the set-up and site settings in `../test-backend/` and
the browser settings in `browser/`. `browser/under-check-module*.ts` point the scenarios at the site the
command serves and give its settings file the name they read; `set-up/find-set-up.mts` says where the
set-up is. By hand, one kind at a time:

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
- **Settings** for the backend reads, under `concepts.` (as amendment 3 splits the ending):
  `labourRecordEnded` (coded, births only) with the answers `recordEndedSpontaneousVaginalBirth`,
  `recordEndedAssistedVaginalBirth`, `recordEndedCaesareanBirth`; `disposition` (coded) with the answer
  `recordEndedTransferred`, for a transfer; `birthRecorded` (date and time); `transferredAt` (a date:
  the time she left is the time of observation of the transfer's observations); `transferredTo` (text).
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

- **Scenario 55** is described under "Scenario 55, reworded", below. It does not judge the
  address: while the warning shows, the address may already name the second woman.
- Scenario 54 does not ask what is on screen while the warning is up: in the same trial the address
  was already the home page's.
- Not checked: tablet width; a reload or closing the tab with a form open (the amendment accepts
  that it is lost); two tabs, a session timing out, logging out; whether reading the patient for the
  menu costs a second call to the backend.
- Scenario 44 watches for a link reading "Labour care" anywhere on the page, not only in the left
  menu; so does every "no entry" check.

### Scenario 55, reworded

The project owner reworded scenario 55 and added fault 61 on 18 Dec 2026, after the check first
written for it was found to fail on O3's own side panel. That change to the check is approved; no
other check changed with it. `browser/9-side-panel.scenario.ts` has two tests for it, and
`watchMix`, `disarm`, `searchResult` and the planted faults 53 and 61 in `browser/support.ts` are
for it alone (`searchAndOpen`, which scenario 46 uses, is unchanged in what it does).

**What went.** The old watch failed whenever anything of the first woman was on screen while the
address named the second. O3 changes the address before it asks, so that part is gone. The address
is no longer looked at for the verdict.

**The watch now** (`watchMix`). From the move (her click on the second woman's result in O3's
search, caught as the click itself) until she has answered and the chart she is on has settled, at
every frame the browser draws, it notes what of each woman is on screen, drawn and not hidden, under
O3's dimmed layer included: her name (the family name, which is each made-up woman's alone; both
are "Abena"), her identifier (as her banner shows it), her record (the header's time of diagnosis,
06:00 for the first and 07:00 for the second), and for the first woman the entry form and any field
holding the 140 she typed. A frame with anything of both women fails the scenario, and the message
says what of each, when, under which address and whether the warning was up. Before the click, the
second woman's name in O3's search list beside the first woman's chart is her search, not a move,
and is not watched; the watch is also paused after "Keep editing" has brought her back, until she
clicks again.

**First test, "Never beside another patient":** the move; while the warning shows, the first
woman's name and her form holding 140 are on screen, and not the second woman's name or identifier;
"Keep editing": the first woman's chart, the form holding 140; the move again; the same while the
warning shows; "Discard changes": the second woman's address, her chart settled, her name on screen,
no entry form, not the first woman's name or identifier; the watch found no mix; "Record
observations" on her record opens an untouched form; nothing saved for either woman.

**Second test, "A save pressed while the warning shows is the first woman's or none":** the move;
while the warning shows, "Save" is tried by every means a user has, and what each did is written
into the test's result: the keyboard (Tab, up to 40 times, through whatever it reaches; Enter on the
form's "Save", or in one of its fields; nothing in the warning is pressed), then the pointer (a click
where "Save" is drawn, whatever is on top there, and what that was). Then "Discard changes" if she is
still asked, the chart settles, and the backend is read: nothing for the second woman; for the first,
nothing or exactly the 140. The watch runs through it too. It is a test of its own because a save
that the scenario allows (for the first woman) would close the form, and the first test needs it
open.

**Planted faults 53 and 61, in the browser** (`LCG_PLANT=<n>` with the browser scenarios):

- **53** (the form, with the first woman's values, is open on the second woman's chart): on the
  screen. The entry form as it last stood, with its values, is drawn again at the right once the
  module's own has gone while the address names another patient than the one whose chart it was
  opened on. The first test must go red: the watch sees her form and 140 with the second woman's
  name, and "no entry form" fails.
- **61** (a save pressed while the warning shows is made for the patient the address names): in two
  parts. On the screen, the pointer passes through the layer under O3's warning, so "Save" can be
  pressed (the scenario allows that); on the way to the backend, a new encounter is made for the
  patient the address names, in her active visit, whatever patient the module sent. The second test
  must go red: the backend holds the 140 for the second woman.

**In the code, for the builder's session.** 53: keep the form's state when the side panel closes
(or do not close the module's window when the chart's patient changes), so that after "Discard
changes" the second woman's chart opens the panel with 140. 61: read the patient for the save from
the address (or from the chart's current patient) at the moment of saving, not from the patient the
form was opened for; with O3's warning blocking the pointer and the keyboard, it is caught only if
"Save" can be reached, so plant it with the screen half above.

**Tried on O3's own side panel** (18 Dec 2026, O3's "Record vitals" on the reference site, framework
11.0.0, chart 13.0.1, Pulse 140 typed, the same move through O3's search, with `watchMix` and a
script of the same steps): no mix in 314 frames; while the warning showed, the address already
named the second patient and the screen held the first patient's name and her form, nothing of the
second; "Keep editing" and "Discard changes" did what the scenario says. With the form drawn again
after "Discard changes" (fault 53 in kind), the watch reported the form's 140 with the second
patient's name and identifier. **The keyboard reaches O3's own form under its warning:** Tab went
past the warning into the form's fields, and Enter in one saved the 140 for the first patient,
nothing for the second, with the warning still up. So the second test's save is not idle.

**Not shown red yet.** The amendment is not built: today's module draws its form in its own panel,
raises no warning when she leaves, and so both tests are red at the first "the warning shows",
before the watch or a save attempt can say anything. The plants are for the builder's planter.

**Not checked.** The watch reads the page's visible text and what is drawn, at each frame; a woman's
details shown only as a picture would not be seen. The pointer is tried at "Save"'s centre only, and
not after scrolling; a "Save" not drawn in view is said to be out of the pointer's reach. Keys other
than Tab and Enter (an access key, Escape) are not tried: Escape answers the warning.


## Amendment 3: saving under existing concepts

Written from `../specs/labour-care-guide-amendment-3.md` and its "Interface names", without reading
the module's code. What these checks expect of the amendment's tables is written once, in
`clinical/answers.mts` (each coded row's codes and their answer settings, the codes that alert, the
26 new settings, the CIEL concept each setting is where the amendment says one), and shared by the
pure tests, the browser scenarios and the set-up's check.

| Check plan line | Where |
| --- | --- |
| D1's table, the round trip, the urine rows of the alert table, descent to a number and back | `clinical/answers.test.mts` (`ANSWER_SETTINGS`, `descentNumber`, `descentCode`, `outsideDictionary` of `src/clinical/answers.ts`; `ALERT_TABLE`, `isAlert`) |
| 61 (a settings file with one setting left out, served as scenarios 23, 47 and 48 are) | `browser/10-existing-concepts.scenario.ts` |
| 62 to 65 (63 as three tests: rows 1 to 4, 6 to 10, 15 and 16) | `browser/10-existing-concepts.scenario.ts` |
| 66 to 69 (67 with a second user, 68 with the clock set) | `browser/11-ending-split.scenario.ts` |
| 70 (two tests: limits read from the backend; one limit changed through the backend between two openings of the form, and put back) | `browser/10-existing-concepts.scenario.ts` |
| 71 (one observation added through the backend) | `browser/10-existing-concepts.scenario.ts` |
| 72 | `set-up/72-set-up.test.mts` |

```sh
node --test labour-care-guide/checks/clinical/*.test.mts       # with the pure tests above
# Scenario 72 runs the set-up itself, twice: give it a FRESH backend (the foundation's
# harness/reset.sh), before try-it.sh or anything else runs the set-up.
node --test labour-care-guide/checks/set-up/*.test.mts
```

### What the checks lean on

- **Reading the backend by the settings' names**, through the site's settings file, as before. A
  coded observation's answer is its value's `uuid`; descent's value must be a number.
- **A date**: `transferredAt` is compared by the first ten characters of the value the backend
  returns (`YYYY-MM-DD`), with the day of the clinic's clock (the browser's, Africa/Nairobi).
- **Scenario 68's "19 Dec"** is the day after the checks' day (two days before today), the clock at
  00:40 on it. The header is asked for `data-time` and the time, and for the date as an en-GB page
  writes it ("17 Dec").
- **Scenario 70** reads `lowAbsolute` and `hiAbsolute` of the FHR and pulse concepts from the
  backend and asks first that they are 40 to 250 and up to 230, as the scenario says. Its second
  test changes the FHR concept's `hiAbsolute` to 200 through `POST concept/<id>` and puts it back
  in a `finally`; it closes the form between openings without reloading the page.
- **Scenario 71's "Positive"** is the answer named "Positive" among the urine protein concept's
  own answers on the backend (CIEL 1875's seventh). The observation is added with `POST obs` to her
  first "Labour care" encounter, at 11:00. The answer shown by rule D2 is
  `span[data-labour-care-value][data-unknown="true"]` in the 11:00 cell, with `data-value` the
  dictionary's name (the interface's words: `data-value`, not `data-labour-care-value`).
- **Scenario 61** serves the site's settings file without the one setting, for a woman with no
  record and for one whose record was started on the full site, and asks that only that setting is
  named. It then asks that the site's own file sets it (the scenario's site has every other).
- **Scenario 72** first asks that the backend is fresh (none of the 39 made-up ids and none of the
  27 CIEL concepts there), runs the set-up, reads every concept by id, its datatype, its mappings
  (by map type, source and code) and `?source=CIEL&code=<n>`, reads the test site's settings file,
  and runs the set-up again. The 39 made-up ids are written into the check (they leave the set-up
  with the amendment). "Related mapping" is the map type "Associated with" (the amendment). It also
  asks, from "The test set-up", that the coded CIEL questions it adds hold the module's answer
  lists, and that each setting the amendment points at a CIEL concept names that CIEL id. It also
  asks that CIEL 164148, 167151, 168727, 168728 and 168729 are each made with datatype N/A and
  class Finding, as the amendment states them (read from CIEL on Open Concept Lab).

### Changed to follow amendment 3

Each is on the amendment's list "Existing checks that change, and only these". None is loosened.

- **`clinical/alerts.test.mts`**, rows 15 and 16: `'+++ and over'` goes; `'+++'` and `'++++'` are
  alerts; `'trace'` is a plain value for row 16 too.
- **`clinical/table.test.mts`**: not edited; the approved spec's table it reads now has rows 15 and
  16 as the amendment says ("Recorded as" only: "negative, trace, +, ++, +++, ++++").
- **`browser/7-ending-a-record.scenario.ts`**, scenario 37's read of the backend: the coded answer
  is looked for under `disposition` (and its time of observation is 11:10, the time she left, which
  the old check asked of `transferredAt`'s value); `labourRecordEnded` is expected empty;
  `transferredAt` is compared as a date. Scenarios 33 and 39 also expect `disposition` empty.
- **`browser/support.ts`**: the table of endings names `disposition` as the question for a transfer
  (`labourRecordEnded` for a birth); planted fault 26 also strips `disposition`.
- **This README**, the line on the ending's settings.
- **`faults/plant.mjs`**: not edited.

### Planted faults of amendment 3

Described here; planting them is for a later session. Each is caught by the scenario named.

- **62** (a coded row saved as the Guide's letter in a text observation): scenario 62 (no text
  observation; each answer is its setting's concept). In the browser, on the way to the backend
  (`LCG_PLANT=62`), or in the data folder.
- **63** (D saved as "No"): scenario 62. On the way to the backend: the answer of `answerDeclined`
  replaced by that of `answerNo`.
- **64** (M++ saved with M+++'s answer): scenario 63, the baby's rows. On the way to the backend.
- **65** (a code saved right but read back as its neighbour, E shown as L): scenario 63. On the way
  back from the backend (the answer of `decelerationEarly` read as that of `decelerationLate`), or in
  `ANSWER_SETTINGS`, where `answers.test.mts` catches it too.
- **66** (four plus is not an alert) and **67** (trace is an alert): `alerts.test.mts` and
  `answers.test.mts` (with `plant.mjs`, in `ALERT_TABLE` or `isAlert`), and scenario 64.
- **68** (urine acetone does not offer trace): scenario 64. On the screen (the option taken out of
  the field as it is drawn), or in the code.
- **69** (descent saved as text) and **70** (descent saved upside down, 3/5 as 2): scenario 65, on
  the way to the backend; 70 also in `descentNumber`, which `answers.test.mts` catches.
- **71** (a transfer saved under method of delivery): scenarios 67 and 37. On the way to the backend.
- **72** (a birth also saves a disposition): scenario 66. On the way to the backend.
- **73** (the time of a transfer read from the date, so 00:00): scenario 67 (the header's 11:10, read
  back). On the way back from the backend, or in the data folder.
- **74** (the date of a transfer sent on the backend's clock): scenario 68. On the way to the backend
  (`transferredAt` given the UTC date of the time she left).
- **75** (correcting a transfer leaves its disposition live): scenario 69. As fault 35's backend half:
  the void of the `disposition` observation answered as done and never sent.
- **76** (the form's limits written into the module): scenario 70. In the browser, the concept reads
  answered without `lowAbsolute` and `hiAbsolute`, or in the code.
- **77** (FHR 40 refused): scenario 70. In the browser, the FHR concept read answered with a lowest of
  41, or in `outsideDictionary`, which `answers.test.mts` catches.
- **78** (an answer not one of the row's values left out of the grid) and **79** (shown as the
  nearest code, or as an alert): scenario 71. In the screens' code, for the builder's session.
- **80** (a missing answer setting not named, the record offered): scenario 61. In the code.
- **81** (a CIEL concept made under an id of its own, or with no mapping): scenario 72. In a copy of
  the set-up's folder (`LCG_SETUP_DIR=<the copy>`), on a fresh backend.

### Not done by these checks, or not checked

- **The test set-up is not changed here.** It is in `../test-backend/`, outside
  `checks/`, and is the builder's. Until it is changed as the amendment's "The test set-up" says, the
  test site's settings file has none of the 26 new settings, so every browser scenario of 61 to 71
  that reads one fails on that as well, and scenario 72 is red.
- **The CIEL datatype of 164148, 167151, 168727, 168728 and 168729** is no longer left out: the
  amendment now states it (N/A, class Finding), and scenario 72 checks both in a test of its own.
  Their entries in the check's list of 27 still read "not stated"; that list is left as it was. It
  checks CIEL 1170 as "Coded", as `docs/concepts.md` reads it.
- Scenario 70: limits changed while a form is open (the amendment accepts they are not seen); a
  decimal to a whole-number concept.
- Scenario 71: the page's words that the value "was not checked against the Guide's alert"
  (mockup 20) are not asked for by name: the interface names none.
- O3's results pages with the module's urine observations (the amendment did not try them).
