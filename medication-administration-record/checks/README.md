# Checks for the medication administration record

Written from `../specs/medication-administration-record.md` (main at `ee1dafb`): its rules O1 to O4,
S1 to S3, W1 to W7 and D1 to D5, its 19 scenarios and check plan, "The interface a checks session
needs" and "Test set-up", without reading the module's code (it was being built on another branch
at the same time). The layout and the helpers follow the mental health follow-up checks
(`../../mental-health-followup/checks/`), copied and changed; nothing is imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** none existed when they were written. Every file type-checks
(TypeScript, strict, with `noUncheckedIndexedAccess`) and Playwright lists all 25 browser tests.
The pure tests were run once against a throwaway implementation written in a scratch folder from
the spec, only to see that their own expectations agree with each other (189 of 189), and against
20 wrong variants of it (a due time at the order's end, a window edge excluded, the first record
counting instead of the latest, a record with no status counted, the refusals checked in another
order, an as-needed dose recordable on a past day, and so on), each of which some test failed;
that is not a run against the module, and not a planted-fault proof. The browser scenarios have
not been run at all: no site with the module, and no test backend, was at hand.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/orders.ts`, `schedule.ts`, `doses.ts` and `recording.ts`; the shapes given to them (the spec's `Order`, `DoseRecord` and `marDay`'s result); the scenarios' orders A to J as plain values | – |
| `clinical/orders.test.mts` | `ordersOnDay` (O1): scenario 9's three orders, DISCONTINUE, an end before the day, an end exactly at 00:00, a start exactly at the next 00:00, the edges a minute either side; the rows' order (O3): scenarios 3 and 9, case ignored, the concept's name for an order with no drug, the same name by start; `orderKind` (O2) for each line of the table, as needed whatever its frequency, no set times for no frequency, free text and frequencies not in the table; nothing worked out from free text (O4) | 38 |
| `clinical/schedule.test.mts` | `DUE_TIMES` (S1) and `WINDOWS` (W1) line by line, each naming its rule; `windowMinutes`; `dueTimes` (S2) for every line, scenarios 3, 9, 12 and 13, a start exactly at a due time and a minute after, an end exactly at one and a minute after, an end at the next 00:00; none for as needed and no set times (S3) | 53 |
| `clinical/doses.test.mts` | `marDay`: scenario 3 whole; the edges of W3 for 1, 4 and 24 a day (scenarios 13 and 14); W4 (scenario 5's 07:00, 07:01 and 07:30; 14's 10:00 and 10:01; 13; not given and held never late); a day before today; a dose recorded the day after (W2 to W6); W2's records (scenario 15, the latest time, the same minute, three records, another order, another day); W5 (scenario 16, a status none of the three); W6 (scenarios 10 and 11, time order, the day's edges, a record whose scheduled time is no due time, an order not on the page); W7's counts throughout | 51 |
| `clinical/recording.test.mts` | `canRecord` (D1): due and missed, not yet due, already recorded, scenario 15 and 16, a past day; as-needed and no-set-times doses only on today, while active now, with no limit; `givenTimeRefusal` (D2): scenario 8's edges, the order of the checks, as needed never too early, scenarios 13 and 14's windows, a dose recorded the next day; `recordRefusals` (D3, D4): the outcome, the reason, the note for "Other" (scenario 7), the outcomes as needed does not offer | 47 |
| `browser/support.ts` | Site, backend, made-up patients, orders and dose records made through REST, reading back what was saved, voiding what was made, clock, page steps | – |
| `browser/1-page.scenario.ts` | Scenarios 1, 2, 3, 9, 12, 14 (four: 09:30, 10:00, 10:01, and the page's minute), 15, 16 | 11 |
| `browser/2-recording.scenario.ts` | Scenarios 4, 5, 6, 7, 8 (two), 10, 11, 13 | 9 |
| `browser/3-settings-failures-panel.scenario.ts` | Scenarios 17 (three), 18, 19 | 5 |

Pure tests: 189. Browser tests: 25, covering all 19 scenarios.

## Running them

```sh
# The pure functions (seconds). MAR_MODULE_DIR is the module's folder, by default this one.
node --test medication-administration-record/checks/clinical/*.test.mts

# The browser scenarios: a site built with the module on port 4300 with the module's
# test-backend/site-settings.json, against the foundation's Docker test backend after
# `node medication-administration-record/test-backend/set-up.mjs`. Run from the repository root.
ln -sfn <foundation>/node_modules medication-administration-record/checks/node_modules
medication-administration-record/checks/node_modules/.bin/playwright test -c medication-administration-record/checks/browser/playwright.config.ts
```

The pure tests import the module's `.ts` files with Node's own type stripping (Node 22.18 or
later): the clinical files must import each other with their `.ts` extension and use no TypeScript
that needs compiling (no `enum`, no `namespace`). They are written for Node's own test runner, as
the other modules' checks are, so `check:module` (which runs `*.test.*` with Vitest and does not
look at `.mts`) does not run them; see the repository README, "What does not work yet". The
browser scenarios log in through O3's login screens themselves, at "Inpatient Ward", and are
written for the site served on port 4300, not for the one `check:module` serves.

`MAR_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `O4_BACKEND_URL` (else
`OPENMRS_URL`, default `http://localhost:8080/openmrs`), `O4_BACKEND_USER`, `O4_BACKEND_PASSWORD`
and `MAR_SETTINGS` may be set. The settings are read from `MAR_SETTINGS`, else from the module's
`test-backend/site-settings.json` found upwards from the folder run in, else from the ids the spec
fixes ("The concept for every setting").

Each scenario makes its own made-up patient (given name `Madeup`, family name `Marcheck` and six
random letters, born 2 Apr 1971) and voids it afterwards: its encounters first (which voids their
orders), then the patient. Orders are made through the REST API in one encounter of type "Order"
at "Inpatient Ward", dated 16 Dec 2026 10:00 (before every order, as the backend requires), by the
admin's provider, each with a different drug (the backend refuses a second active order for the
same drug). A dose record made through the REST API is one encounter of `encounterTypeUuid` at the
ward, with the admin's provider under `encounterRoleUuid`, and the observations the spec says the
module saves, each naming the order and dated as the encounter. Every free text is plainly made
up ("Made-up: pulse 48 before the dose"). "Now" is the browser's clock, fixed at 11:20 on
18 Dec 2026 (09:30, 10:00 and 10:01 in scenario 14) in the zone Africa/Nairobi. Scenario 17 serves
the site's settings files (any `*config.json` or `*settings.json` holding the module's settings)
with one setting changed; scenario 18 answers the encounter `POST` with HTTP 400 in the browser.

## The interface the checks expect

All from the spec's "The interface a checks session needs"; a builder must match these names.

- **Pure functions** in `src/clinical/`: `orders.ts` (`ordersOnDay`, `orderKind`), `schedule.ts`
  (`DUE_TIMES` with lines `{ rule: 'S1', perDay, times }`, `WINDOWS` with lines
  `{ rule: 'W1', perDay, minutes }`, `dueTimes`, `windowMinutes`), `doses.ts` (`marDay`),
  `recording.ts` (`canRecord`, `givenTimeRefusal`, `recordRefusals`), with the shapes the spec
  gives (`Order`, `DoseRecord`, `marDay`'s result; written out in `clinical/module.mts`).
- **The address** `/openmrs/spa/patient/<id>/chart/medication-administration`; the left-menu link
  "Medication administration".
- **On the page:** `[data-mar]` with `data-state`; `[data-mar-missing-setting="<name>"]`;
  `[data-mar-day]` with `data-day`, `data-today`; `[data-mar-previous]`, `[data-mar-next]`;
  `[data-mar-empty]`; `[data-mar-summary]` with `data-missed`, `data-due`, `data-upcoming`,
  `data-given-on-time`, `data-given-late`, `data-not-given`, `data-held`, `data-other-given`;
  `table[data-mar-grid]` with `tr[data-mar-order]` (`data-order`, `data-kind`, `data-window`,
  `data-start`, `data-end`); `td[data-hour]`; `[data-mar-dose]` (`data-due`, `data-dose-state`,
  `data-at`, `data-records`, `data-reason`); `[data-mar-other]` (`data-at`, `data-status`);
  `[data-mar-record-new]`.
- **In the side panel:** `[data-mar-dose-form]` with `data-order` and `data-due`;
  `[data-mar-field="<name>"]` for `outcome`, `date`, `time`, `reason`, `note`;
  `[data-mar-given-by]`; `[data-mar-no-provider]`; `[data-mar-field-error="<name>"]` with
  `data-reason`; `[data-mar-save]`, `[data-mar-cancel]`, `[data-mar-save-failed]`.

## Shapes the checks fix

- `dueTimes` returns `YYYY-MM-DDTHH:MM` times, earliest first (the spec's "Times are
  `YYYY-MM-DDTHH:MM`"), not `HH:MM`. `DUE_TIMES`' `times` are `HH:MM`, as the spec's example line.
- An outcome is chosen by the value the spec names (`given`, `notGiven`, `held`): an `input` with
  that `value` (a radio button; its `label` is clicked when it has one), else an element with
  `data-value` (then `aria-pressed="true"` is read as chosen), else an `option` of a `select`. A
  reason is chosen by concept id in a `select`, by a radio button with that value, or else by its
  name in a list box.
- The time given is typed as `HH:MM` into the time field's input; it starts as `11:20`. The date
  starts as today, read as `2026-12-18`, `18/12/2026` or `12/18/2026`. A note is typed into the
  field's input or text area.
- A dose that can be recorded "is a button": the `[data-mar-dose]` element is a `button` or has
  `role="button"`, or holds one; it is clicked to open the panel. A dose that cannot is neither.
- A dose sits in its hour's column: the nearest `td[data-hour]` around it (or itself).
- After Save the side panel closes and the page reads the backend again.
- Attributes the spec gives as "empty" are present and `""` (`data-end` with no end, `data-window`
  unless scheduled, `data-at` and `data-reason` with no record, the panel's `data-due` for as
  needed and no set times).
- Words on the page: "Friday 18 Dec 2026" and "Today"; "Thursday 17 Dec 2026"; "No inpatient
  medication orders on Friday 18 Dec 2026"; "Missed 4", "Due now 1", "Not yet due 2" on the
  summary; "Due", "Missed", "✓ 11:15", "✓ Late 07:30", "✕ Not given", "Held", "2 records" in the
  cells; "As needed: pain", "No set times" and the dosing instructions, "Started 17 Dec 2026 07:00",
  "Until 18 Dec 2026 12:00" (a comma before the time is allowed) in the first column; "Due 12:00",
  "As needed" and "No set times" in the panel; "Super User" in a recorded dose's details; "not
  saved" in the failure line. Spaces between "✓", "Late" and the time may be any.

## Where the spec was unclear, and the reading chosen

1. **The window of an as-needed or no-set-times row** in `marDay` is read as `null`, as the
   page's `data-window` is "empty unless scheduled", though `windowMinutes` of an as-needed
   order's frequency gives a number.
2. **`canRecord`'s `records`** are read as all the records handed in, as `marDay`'s are: the
   function finds the dose's own (W2) and leaves out those with no status (W5). One test hands in
   other doses' and another order's records and expects them not to stop a recording; the other
   tests hand in only the dose's own or none.
3. **`recordRefusals` for an as-needed or no-set-times order with Not given or Held** (which D4
   says it does not offer): read as no answer, so the result holds
   `{ field: 'outcome', reason: 'required' }`, the only refusal the interface names. This is what
   `kind` is handed in for.
4. **An empty note** (`''`) is missing, as `null` is. A note of spaces is not checked.
5. **W6 and a scheduled order's record with no scheduled time**, made on the day: read as rule W6
   is written ("the records of an order on the page that have no scheduled time"), so it is
   another record and, given, counts in `otherGiven`; the bracket "(as-needed and no-set-times
   doses)" is read as an example, not a limit.
6. **Not given and held other records** are shown (W6) and counted in none of W7's numbers
   (`otherGiven` is for given; the seven others are over scheduled doses).
7. **A dose recorded the day after it was due** (a late 20:00 dose given at 00:30) counts on its
   due day (W2) and is not shown on the day it was given: W6 takes a record with a scheduled time
   only when that time is on the day.
8. **W5's "not one of the three answers"**: the data folder hands such a record in with
   `status: null` (the spec's "or none"); one pure test also hands one in with another string and
   expects it treated as absent.
9. **A record not counted (W5) is `data-records="0"`** on the page (scenario 16).
10. **The clinic's clock** is the browser's zone; the checks use Africa/Nairobi (UTC+3, no summer
    time), so that a time shown in the server's UTC by mistake is caught.
11. **"Unless the scenario says otherwise: A, B, C"**: every scenario with orders has A, B and C,
    and its own besides (D, E, F, G, H or J). Scenario 14 ("With B") has all three; only B's dose
    is checked. Scenario 8's as-needed D, started 18 Dec 09:00, is a second test with its own
    patient, so that it does not meet scenario 10's D, started the day before.
12. **Scenario 14** is checked by opening the page afresh with the clock at 09:30, 10:00 and 10:01.
    The page's own minute (screen item 9, no numbered scenario) is checked once more: opened at
    10:00, the clock set to 10:01, the dose reads missed within 75 seconds with no `GET` of
    `/order` or `/encounter`.
13. **Scenario 4's "details name Super User"**: the recorded dose is hovered and focused, and its
    `title`, `aria-label`, what its `aria-describedby` names, and any visible tooltip or popover
    are read for the name. Scenario 4 also checks, from "What is saved", the encounter's location
    (the ward logged in at), the admin's provider under `encounterRoleUuid`, no visit and no form.
14. **"The panel names which"** answer is missing or refused is read as
    `[data-mar-field-error="<name>"]` shown while it is so, without pressing Save, which is off.
15. **The reasons offered** (scenarios 6 and 7) are compared with the site's list only when the
    field shows its values without being opened (radio buttons or a `select`); a list box is not
    opened to read them.
16. **Scenario 17**: a setting is made missing in the served settings file:
    `concepts.scheduledTime` and `careSettingUuid` as `""`, `heldReasons` as `[]` ("Missing means
    an empty ..."). "No action" is read as no dose, no "Record a dose", no previous or next day.
17. **Scenario 18** records A's 12:00 dose as given at 11:15; scenario 19 records B's 08:00 as not
    given, "Medications unavailable", and moves around the chart through O3's left menu, never by
    loading an address afresh. O3's warning is found by its "Discard changes" button.
18. **The drugs** are found on the test backend by the scenario's name, exactly, else the first
    whose name starts with it ("Azithromycin"). The outpatient order of scenario 2 is "Once daily",
    325 mg oral, 30 tablets and 1 refill. G is activated 17 Dec 07:00 and scheduled
    (`ON_SCHEDULED_DATE`) for 19 Dec 08:00; F has an auto-expire date of 18 Dec 12:00.

## What I think may be wrong in the spec

- `Order` carries no dosing type, so `orderKind` cannot tell a free-text order (O2: no set times)
  from a simple one when both have a frequency per day; the interface relies on the data folder
  handing in `perDay: null` for free text. The spec does not say so.
- O1's "a drug order in the care setting `careSettingUuid`" and O3's "an order with no drug uses
  its concept's name" cannot be decided by the pure functions: `Order` has no care setting, and
  its `name` is already the drug's or the concept's. They are left to the data folder; only
  scenario 2 (an outpatient order is not shown) checks the first.
- D5 (the record's time and scheduled time) has no function in the interface, so it is checked only
  in the browser (scenarios 4, 6 and 10).
- `canRecord`'s `records`, an as-needed row's `window`, and `recordRefusals` with an outcome not
  offered are not settled by the interface (1 to 3 above).
- W6's bracket "(as-needed and no-set-times doses)" reads as narrower than its rule (5 above).
- Scenario 14 says "With B" where the scenarios' default is A, B and C (11 above).
- The two accounts of the failed order voids differ: "Backend assumptions, tried" gives the error
  as "A collection with cascade=all-delete-orphan was no longer referenced"; "Notes for
  `docs/backend-friction.md`" calls it "a Hibernate error about a person's addresses".

## What is not checked

- The look against the mockups, colours, the shaded hour, the key under the grid and its sentence,
  and the exact words beyond those listed above.
- A user with no provider record (`[data-mar-no-provider]`): the test backend's admin has one, and
  the spec did not try a user with none.
- A failed read; a clinic far from the server's zone.
- The module's own rules 2 to 4 (only `src/data/` calls the backend; no executed strings; no
  changed order and no changed or voided observation) are left to the foundation's contract
  checks.
- The test set-up (`test-backend/set-up.mjs`, `site-settings.json`) is assumed as the spec
  describes it, not checked.
