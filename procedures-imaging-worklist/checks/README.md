# Checks for the procedures and imaging worklist

Written from `../specs/procedures-imaging-worklist.md` (main at `6450cd0`): its rules T1 to T6, L1 to
L4, W1 to W4, R1 and R2, the made-up starting list, its 19 scenarios, "The interface a checks
session needs" and "Test set-up", without reading the module's code (it was being built on another
branch at the same time). The layout and the helpers follow the HIV testing checks
(`../../hiv-testing-services/checks/`), copied and changed; nothing is imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** none existed when they were written. Every file type-checks
(TypeScript, strict) and Playwright lists all 25 browser tests. The pure tests were run once
against a throwaway implementation written in a scratch folder from the spec, only to see that
their own expectations agree with each other (105 of 105), and a few wrong changes to that
throwaway (a stat order flagged at exactly 60 minutes, a scheduled order due one minute late, ties
in the wrong order, T6 let through, MOCK-04 seeded 30 minutes off, T4 losing the start) were each
caught; that is not a run against the module and not a proof by planted faults. The browser
scenarios have not been run at all: no site with the module, and no test backend, was at hand.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/status.ts`, `order.ts`, `waiting.ts`, `checks.ts`, and (for the data tests only) `src/data/orders.ts` and `src/data/mock/orders.ts`; the shapes given to them (the spec's); made-up orders, clinic-time arithmetic, CIEL ids | – |
| `clinical/status.test.mts` | `TRANSITIONS`: every rule T1 to T6 and no other, T1 to T4 and T6 exactly as the spec's lines, every T5 line from done or not done and refused, no state and action twice, nothing leaves done or not done; `nextStatus` for each rule (T5 for both final states and all three actions) and agreeing with the table | 23 |
| `clinical/order.test.mts` | `dueAt` (routine and stat: when ordered; scheduled: 00:00 of its date); `sortForTab` for each tab: L1 (stat first; routine and due scheduled together by due time; not yet due last, by date then ordered time; the edge at 00:00), L2 (stat first, then by start, not by order time), L3 (newest first), L4 ties by order number; the starting list's own orders; the order given in does not matter | 18 |
| `clinical/waiting.test.mts` | W1 whole minutes since due (the starting list's 80, 1590, 25; across midnight; a scheduled order from 00:00 of its date); W2 exactly 60 not over, 61 over, the setting read (90: 80 and 90 not over, 91 over), the other setting ignored; W3 exactly 24 h not over, 24 h 1 min over, for routine and a due scheduled order, the setting read; W4 not yet due until 00:00, never over; scenario 6's 60 minutes | 20 |
| `clinical/checks.test.mts` | R1 `doneAtRefusal`: scenario 11's four times, the start and now themselves accepted, across midnight, a month and a year end, `beforeStart` checked before `future`, "now" handed in; R2 `isBlank`: empty and spaces blank, words not | 14 |
| `clinical/data.test.mts` | `seedOrders(load)`: the nine orders of the spec's table at two load times (status, urgency, every time, MOCK-04's date), kinds, numbers, the two studies and none elsewhere, made-up names and IDs, L1 and the counts at load. The data folder: `listOrders` after `resetMock` is that list from its own load; T1 to T4 through `startOrder`, `recordResult`, `markNotDone` (with who, the result, the reason and note; T4 keeps the start); a study MOCK-ACC-0002 when an imaging order is started, none for a procedure; T5 (all three calls on MOCK-07, 08, 09) and T6 (MOCK-01, 03) rejected with the order unchanged; orders made final on the page stay final; `resetMock` after changes | 30 |
| `browser/support.ts` | Site, login, clock (fixed at load, or running for scenario 6), the module's settings and how a scenario changes one, the logged-in user's name (read once from the backend's session), page steps | – |
| `browser/1-page-and-list.scenario.ts` | Scenarios 1, 2, 3, 4, 5 (the setting), 6, 16 (what each tab offers), 19 | 8 |
| `browser/2-start-and-record.scenario.ts` | Scenarios 7, 8, 9, 10 (two), 11, 12 (two) | 8 |
| `browser/3-not-done.scenario.ts` | Scenarios 13, 14, 15 | 3 |
| `browser/4-filter-search-view.scenario.ts` | Scenarios 17 (five), 18 | 6 |

Pure tests: 105. Browser tests: 25, covering every scenario the check plan gives the browser (1 to
4, the setting in 5, 6 to 15, 17 to 19) and the browser half of 16. The edges of scenario 5 and
the rest of 16 are in the pure tests, as the check plan says.

## Running them

```sh
# The pure functions and the data folder against its mock (seconds). PIW_MODULE_DIR is the
# module's folder, by default this one. Run from the repository root.
node --test procedures-imaging-worklist/checks/clinical/*.test.mts

# The browser scenarios: a site built with the module (and its test-backend/site-settings.json),
# served on port 4300, against the foundation's Docker test backend (for the login only).
ln -sfn <foundation>/node_modules procedures-imaging-worklist/checks/node_modules
procedures-imaging-worklist/checks/node_modules/.bin/playwright test -c procedures-imaging-worklist/checks/browser/playwright.config.ts
```

The pure tests import the module's `.ts` files with Node's own type stripping (Node 22.18 or
later), so those files must use no TypeScript that needs compiling (no `enum`, no `namespace`, no
parameter properties) and must import nothing but each other (`import type` from elsewhere is
fine: it is stripped). They may import each other with or without the `.ts` ending: a small
resolve hook in `clinical/module.mts` tries `.ts`, `.tsx` and `/index.ts` for a relative import
not found as written. They are written for Node's own test runner (`node:test`), as the other
modules' checks here are; `check:module`'s Vitest does not run `.mts` files (see the repository
README, "What does not work yet").

`PIW_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `OPENMRS_URL` (default
`http://localhost:8080/openmrs`), `OPENMRS_USER`, `OPENMRS_PASSWORD` and `PIW_SETTINGS` (the
module's settings file; by default `procedures-imaging-worklist/test-backend/site-settings.json`,
found upwards from the folder run in, else the spec's defaults) may be set. The checks make no
patient, order or observation: every order is the module's mock, built afresh on each page load.
The browser's zone is Africa/Nairobi; its clock is fixed at Friday 18 Dec 2026, 10:30 before the
login, so the data folder's "load" is that time however early the site reads it. Scenario 6
starts the clock running at that time and moves it to 22 Dec 2026, 01:00 with Playwright's
`page.clock.pauseAt`.

## Shapes the checks fix

- **Times** in the data folder and the clinical functions are `YYYY-MM-DDTHH:MM` strings, as the
  spec says; `scheduledDate` is given to the clinical functions as `YYYY-MM-DD` and read back from
  the data folder by its first ten characters, so `YYYY-MM-DDT00:00` there passes too.
- **The data folder's orders** carry the field names of the spec's order shape (`id`, `number`,
  `urgency`, `orderedAt`, `scheduledDate`, `startedAt`, `doneAt`, `notDoneAt`), plus `status` and
  `kind` with the values of `data-status` and `data-kind`. Everything else (patient, who did what,
  the result, the reason and note, the study) is checked only as text found somewhere in the order
  (for example "MOCK-ACC-0002", "Zawadi Mockpatient", the reason's concept id), so its field names
  are the builder's.
- **The data folder's calls** may return values or promises; a refusal may be a thrown error or a
  rejected promise. Only that it is refused, and that the order is unchanged, is checked.
- **`by`** is given as a string (the user's name). `result` is given as the panel's field names:
  `{ findings, impression }` for imaging, `{ procedureNote, complications: 'none' | 'yes',
  complicationsText }` for a procedure.
- **On the page**: a reason is chosen by its concept id in a `select` or by a radio button with
  that value, else by its words in a list box; `complications` by an input with the value `none`
  or `yes`, else `data-value`, else a `select` option. "Done at" is typed into the
  `datetime-local` input as `YYYY-MM-DDTHH:MM`.
- A field's error is "there" when `[data-piw-field-error="<name>"]` is visible, and "gone" when it
  is absent or hidden. The same for a field that is "gone" (complications after "None"; the
  impression line in a view with none).
- After Save the side panel is hidden. "Start" opens no panel.
- Row text: a time as `HH:MM` (24 hours); the logged-in user as the backend's session names them
  (the person's name, e.g. "Super User", or the user's own, e.g. "admin"); a date in the view panel
  as "16 Dec 2026".
- The band is checked sentence by sentence (item 1's four sentences, the first at the start), so
  markup between them does not matter; apostrophes and quotes may be straight or curly.

## Where the spec was unclear, and the reading chosen

1. **T5 in `TRANSITIONS`.** The interface asks for "one line per rule T1 to T6" with `from` a single
   state and `action` a single action, but T5 covers two states and all three actions. The check
   takes any number of T5 lines, each from `done` or `notDone` with `to: null`, and asks
   `nextStatus` for all six pairs.
2. **In progress + Start.** No rule covers starting an order already started. Not checked.
3. **`seedOrders(load)`'s argument.** Not typed by the spec. The check gives `YYYY-MM-DDTHH:MM`; if
   the function throws on that or gives times that do not follow from it, a `Date` at that time on
   the computer's clock is tried.
4. **Where the data folder's "load" comes from.** The check derives it from the list itself
   (MOCK-03 is ordered 25 minutes before load) and checks every other time from it, and that it is
   within a day of the run.
5. **Whether the data folder refuses a time** (R1) or a blank text (R2). The spec puts both on the
   screen, so the data tests give valid values and check only T5 and T6.
6. **The settings change of scenario 5.** The spec does not say how a check changes a setting on a
   built site. The check serves any `*config.json` holding the module's settings with
   `statWaitMinutes` 90, and also writes it to O3's temporary settings in the browser's storage
   (`openmrs:temporaryConfig`); the failure message says whether a served file was found.
7. **"The panel says which" field** (item 8, scenario 12). Read as: after a required field has been
   typed into and left empty or blank, `[data-piw-field-error="<name>"]` with `data-reason="required"`
   is there (without pressing Save, which is off). Before anything is typed, only Save off is checked.
8. **Scenario 14, "the note says why".** Read as the note's field error with `required`.
9. **`data-started-at` on a Not done row.** The interface gives every row the attribute; T4 says the
   start is kept. Checked: MOCK-06 marked not done from In progress keeps `2026-12-18T09:00`, and an
   order marked not done from Ordered has it empty.
10. **Scenario 7's "started 18 Dec 2026, 10:30".** The mockups write a list's time as "18 Dec,
    10:20"; the row is checked by `data-started-at` and "10:30" only.
11. **Scenario 10's "Complications: none".** Checked as the view's `complications` field holding
    "none" in any case, since the label and value may be separate elements.
12. **Scenario 17's empty lines** beyond the one the spec quotes are built from item 10's parts:
    "No <kind> order <tab words> matches "<search>"", with no kind word for "All", e.g. "No order
    marked not done matches "Wanjiru"".
13. **The patient ID search.** "mock-1006" with "All" is read as matching MOCK-06 only (In progress
    1, the rest 0).
14. **Scenario 18's reason**, "Fever and fast breathing" in the list, lower case in the mockup:
    checked in any case.
15. **Scenario 1's app menu.** O3's app menu may need opening first: the link "Procedures and
    imaging" is clicked when visible, else a button named "App menu" (any case) is pressed first.
16. **Scenario 6's clock.** The page's minute timer is expected to run when the clock jumps
    (Playwright fires due timers once on `pauseAt`), so the page reads 22 Dec 01:00 without a
    reload.

## What I think may be wrong in the spec

- T5 cannot be "one line" in the shape the interface gives (1 above).
- No transition for Start on an order in progress (2 above); the data folder may do anything.
- Mockups 3 to 7 show a shortened band ("Mocked data. Every order on this page is made up."),
  against item 1 and scenario 2, which ask for the full text in every state. The checks follow
  item 1.
- W2's "the setting in words" for a value that is not a whole number of hours (90 minutes: "over
  1.5 h"? "over 1 h 30 min"?) is not said. Not checked: scenario 5 only needs MOCK-01 unflagged.
- `seedOrders(load)` does not say what `load` is (3 above).
- "Checks set aside" is an empty heading.

## What is not checked

- The look against the mockups: colours (red and amber flags), the side panel's place, and the
  words of the page beyond what is named above.
- "Cancel" closing a panel without asking, and a half-filled panel lost on leaving the page.
- `[data-piw-refused]`: the screen never offers a refused action, so no browser scenario reaches it;
  the refusals are checked in the data tests.
- The waiting time recomputed every minute other than through scenario 6's jump.
- The settings `notDoneReasons` and `otherReason` changed by a site.
- The module's own rules 2 to 4 (only `src/data/` would call the backend; the mock imported by no
  screen; no executed strings; nothing saved) are left to the foundation's contract checks, and
  `package.json`, `routes.json` and the site settings file are assumed as the spec states them.
