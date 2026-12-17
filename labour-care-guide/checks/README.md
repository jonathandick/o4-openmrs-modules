# Checks for the Labour Care Guide module

Written from `../specs/labour-care-guide.md` (its 24 scenarios, its clinical rules table and its
check plan) and from that spec's section "The slice's interface", without reading the module's
code. The module must pass them unchanged; a check is never changed to make the module pass.

| Folder      | What                                                                                                                       | Scenarios                              |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `clinical/` | Tests of the pure functions of `src/clinical/` (Node's own test runner). No browser, no backend.                          | 3, 5, 7, 10, 11, 13, 15 and 16 (limits), 17; the table itself |
| `browser/`  | Playwright scenarios on a site built with the module, against the O4 foundation's Docker test backend. Never dev3.        | 1 to 24                                |
| `faults/`   | Plants one of the spec's planted faults in a copy of the module.                                                           | faults 1 to 6, 8 to 10, 14, 16         |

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
- Pushing began and Birth recorded: `[data-labour-care-pushing]` and `[data-labour-care-birth]`, each
  opening `[data-labour-care-event-form]` with the field `at` and `[data-labour-care-event-save]`.
  Second-stage columns have `data-stage="second"`.
- Alerts not tied to one value: the cervix rules C1 to C5 are listed with `data-row="19"`
  (the later examination's value also red), the second-stage rule C6 with `data-key="secondStage"`.
- Initials: `[data-labour-care-initials][data-column="<time>"]` reading the initials of whoever
  recorded the entries in that column.
- Due: `[data-labour-care-due]` reading "due" inside the cell of the next column to be filled.

## What these checks do not do

- They do not run `check:module`, the rules or the smoke test: that is the foundation's.
- Scenario 9 reads O3's "Vitals & Biometrics" page for the values; it does not check which concepts
  O3 reads, only that the values appear there.
- Scenario 19 checks for no edit button, no field holding the saved value, and no write to an
  observation other than voiding; it cannot prove no screen anywhere offers an edit.
- No type check is run on these files: the modules repository has no tooling yet.
