# Checks for theatre scheduling

Written from `../specs/theatre-scheduling.md` (main at `237d929`): its rules T1 to T3, S1 to S8,
I1, RB1, A1, B1 to B7, R3 to R6, F1 to F3, L1, L2, U1 and U2, the made-up starting list, its 26
scenarios and check plan, "What is read and what is saved", "The interface a checks session needs"
and "Test set-up". The module's code was not read: none existed, and it is being built on another
branch at the same time. The layout and the helpers follow the oncology status checks
(`../../oncology-status/checks/`) and the procedures and imaging worklist's (a page of its own and a
mock), copied and changed; nothing is imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** none existed when they were written. Every file type-checks
(TypeScript, strict, with `noUncheckedIndexedAccess` and no unused names) and Playwright lists all
28 browser tests. The pure tests were run once against a throwaway implementation written in a
scratch folder from the spec, only to see that their own expectations agree with each other (322 of
322), and against 30 wrong variants of it (late or over at exactly the limit, over counted from the
slot start, an end at closing refused, touching counted as overlap, an In theatre case not held
past its end, B7 naming again what B6 named, a start at now refused, decimals accepted, a postponed
booking occupying, emergencies held to B4 and B5, `excludeId` ignored, ties the wrong way, percent
rounded down or given on a closed day, cancelled bookings counted, a weekday read in the machine's
zone, "60 min" for an hour, a note of spaces accepted, R3 checked the wrong way round, Into theatre
on any day, Rebook offered twice, I1 not enforced by the data folder, a second rebooking let
through, three-digit ids, the wrong stop time, the starting list dated a day off), each of which
some test failed; that is not a run against the module, and not a planted-fault proof. The browser
scenarios have not been run at all: no site with the module, and no test backend, was at hand.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/time.ts`, `status.ts`, `booking.ts`, `times.ts`, `flags.ts`, `list.ts`, and (for the data tests only) `src/data/theatre.ts`, `src/data/mock/bookings.ts`, `src/data/mock/surgeons.ts`; an in-memory `sessionStorage`; the spec's shapes; the starting list as the spec's table gives it; made-up bookings and candidates | – |
| `clinical/time.test.mts` | `addMinutes` (T1: across midnight, a month, a year, a leap day, backwards), `minutesBetween` (negative, across days), `weekday` (T3: every day), `formatDuration` (T2: 0 to 1500, "1 h 0 min"), and the same answers in a zone behind UTC and one far ahead | 44 |
| `clinical/status.test.mts` | `TRANSITIONS` (S1 to S4 exactly as written, S5 to S8 refusals, every status and action covered once), `nextStatus` for all 20 pairs and agreeing with the table, `actionsFor` (A1, I1, RB1) for each status, day and rebooking, scenario 8 whole, "today" handed in | 44 |
| `clinical/booking.test.mts` | `slotOf`, `occupiedUntil`; `bookingRefusals`: B1 (each field, empty, spaces, scenarios 15 and 16), B2 (scenario 20's values and more), which refusals stop B3 to B7, B3 (scenario 19, now handed in), B4 (scenario 18, Sunday, the setting read), B5 (scenario 18's Minor theatre edges, ending the next day, other hours), B6 (scenario 17, touching, Done, In theatre past its end, postponed and cancelled not occupying, a slot past midnight, order, `excludeId`), B7 (scenario 21, B6 first, by key alone, order), every refusal in the order of the rules | 92 |
| `clinical/times.test.mts` | `inAtRefusal` (R3: scenario 10 and its order), `outAtRefusal` (R4: scenario 11 and its order), `stopRefusals` (R5), `signInRefusal` (R6: each of the eight ticks) | 33 |
| `clinical/flags.test.mts` | `bookingFlag`: the starting list (scenario 5), scenario 26's setting, F1 at 30 and 31 minutes and the setting read, F2 at in + duration and a minute later (from the time in, across midnight, from an earlier day), F3 yesterday, today, tomorrow; final statuses never flagged | 25 |
| `clinical/list.test.mts` | `dayList` (L1, U1: 21, 22, 18 and 26 Dec; closed days; minutes inside the hours at each edge; rounding half up at .5; the settings' order; ties; scenarios 9, 11, 12, 13), `openEarlier` (U2), `patientList` (L2, scenario 23) | 37 |
| `clinical/data.test.mts` | `seedBookings` field by field at two loads, `SURGEONS`, `listSurgeons`, `listBookings` after `resetMock`, the storage key; `bookTheatre` (scenario 17's booking whole, ids, B1 to B7 again with `BookingRefused`, scenario 21); `intoTheatre`, `outOfTheatre`, `postpone`, `cancel` (scenarios 9 to 13, R3 to R6 as `TransitionRefused`); scenario 25 (I1, S5 to S8, each leaving the list unchanged); `rebook` (scenarios 15 and 23, RB1, B6); the changes read back by a fresh copy of the data folder from the tab's storage; `resetMock` after changes | 47 |
| `browser/support.ts` | Site, login, clock, the module's settings and how a scenario changes one, the logged-in user's name, the made-up chart patients, the starting list's rows, page steps | – |
| `browser/1-list.scenario.ts` | Scenarios 1 (app menu), 2 (list), 3, 4, 5, 6, 7, 8, 26 | 9 |
| `browser/2-panels.scenario.ts` | Scenarios 9, 10, 11, 12, 13, 14, 15, 24 | 8 |
| `browser/3-chart.scenario.ts` | Scenarios 1 (chart entry), 2 (chart), 16, 17, 18 (two), 19, 20, 21, 22, 23 | 11 |

Pure tests: 322. Browser tests: 28, covering scenarios 1 to 24 and 26 as the check plan gives them to
the browser; scenario 25 and the edges of 5, 10, 11 and 18 to 21 are in the pure tests, as it says.

## Running them

```sh
# The pure functions and the data folder against its mock (seconds). TS_MODULE_DIR is the
# module's folder, by default this one. Run from the repository root.
node --test theatre-scheduling/checks/clinical/*.test.mts

# The browser scenarios: a site built with the module (and its test-backend/site-settings.json),
# served on port 4300, against the foundation's Docker test backend (for the login and the
# made-up chart patients). Run from the repository root.
ln -sfn <foundation>/node_modules theatre-scheduling/checks/node_modules
theatre-scheduling/checks/node_modules/.bin/playwright test -c theatre-scheduling/checks/browser/playwright.config.ts

# Type-checking only (needs node_modules here with @playwright/test and @types/node).
tsc -p theatre-scheduling/checks
```

The pure tests import the module's `.ts` files with Node's own type stripping (Node 22.18 or
later), so those files, and everything they import, must use no TypeScript that needs compiling (no
`enum`, no `namespace`, no parameter properties) and must import nothing but each other: **the data
folder (`src/data/theatre.ts` and `src/data/mock/`) must not import `@openmrs/esm-framework`, React
or anything else at run time** (`import type` is fine: it is stripped), or every data test fails to
load. They may import each other with or without the `.ts` ending: a small resolve hook in
`clinical/module.mts` tries `.ts`, `.tsx` and `/index.ts`. Node has no `sessionStorage`: the checks
put an in-memory one on `globalThis` (and `window` as `globalThis` when there is none) before the
data folder loads, and clear it and call `resetMock('2026-12-21T10:30')` before each data test. They
are written for Node's own test runner (`node:test`), as the other modules' checks here are;
`check:module`'s Vitest does not run `.mts` files (see the repository README, "What does not work
yet").

`TS_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `O4_BACKEND_URL` (else `OPENMRS_URL`,
default `http://localhost:8080/openmrs`), `O4_BACKEND_USER`, `O4_BACKEND_PASSWORD`, `TS_SETTINGS`
(the site settings file; else the module's `test-backend/site-settings.json` found upwards from the
folder run in, else the spec's defaults) and `TS_RESULTS` may be set.

"Now" is the browser's clock, fixed (Playwright's `page.clock.setFixedTime`) at **Monday 21 Dec
2026, 10:30** in the zone **Africa/Nairobi** (UTC+3, no summer time, so a time shown in UTC by
mistake is caught), set before the login so that the mock is first made at that time. Each test has
a fresh browser context, so the tab's `sessionStorage` is empty. The browser scenarios log in through
O3's login screens at "Outpatient Clinic". A chart scenario makes its own made-up patient through
the REST API (given name `Madeup`, family name `Theatrecheck` and six random letters, female, born
2 May 1990, a preferred OpenMRS ID from idgen) and voids it afterwards; nothing else is made in the
backend. Scenarios 18 and 26 change a setting two ways at once, before the page loads: any settings
file the site serves (`*config.json`, `*settings.json`) holding the module's settings is served with
it changed, and the same value is put in O3's temporary settings (`openmrs:temporaryConfig` in
`localStorage`).

## The interface the checks expect

All from the spec's "The interface a checks session needs"; a builder must match these names.

- **Pure functions** in `src/clinical/`: `time.ts` (`addMinutes`, `minutesBetween`, `weekday`,
  `formatDuration`), `status.ts` (`TRANSITIONS`, `nextStatus`, `actionsFor`), `booking.ts`
  (`slotOf`, `occupiedUntil`, `bookingRefusals`), `times.ts` (`inAtRefusal`, `outAtRefusal`,
  `stopRefusals`, `signInRefusal`), `flags.ts` (`bookingFlag`), `list.ts` (`dayList`,
  `openEarlier`, `patientList`), with the shapes the spec gives (written out in
  `clinical/module.mts`).
- **The data folder:** `src/data/theatre.ts` (`listBookings`, `listSurgeons`, `bookTheatre`,
  `rebook`, `intoTheatre`, `outOfTheatre`, `postpone`, `cancel`, `resetMock`, each returning a
  promise), `src/data/mock/bookings.ts` (`seedBookings(load)`), `src/data/mock/surgeons.ts`
  (`SURGEONS`); a rejection an `Error` whose `name` is `BookingRefused` (with `refusals`) or
  `TransitionRefused` (with `rule`); the mock under the `sessionStorage` key
  `o4-theatre-scheduling-mock`.
- **The addresses** `/openmrs/spa/theatre-list` and `/openmrs/spa/patient/<uuid>/chart/theatre-bookings`;
  the app-menu link **"Theatre list"** (a link or menu item, the app menu opened by a button named
  "app menu" when it is closed); the chart's left-menu link **"Theatre bookings"**.
- **Both pages:** `[data-ts]` with `data-page` (`list`, `chart`) and `data-state` (`ready`);
  `[data-ts-mocked]`, `[data-ts-reset]`; rows `tr[data-ts-booking]` with `data-id`, `data-date`,
  `data-theatre`, `data-start`, `data-end`, `data-duration`, `data-status`, `data-priority`,
  `data-flag`, `data-flag-minutes`, `data-in-at`, `data-out-at`, `data-stopped-at`, `data-reason`,
  `data-rebooked-as`, `data-rebooked-from`, `data-patient-key`; in a row `[data-ts-into-theatre]`,
  `[data-ts-out-of-theatre]`, `[data-ts-postpone]`, `[data-ts-cancel]`, `[data-ts-rebook]`,
  `[data-ts-view]`, only where A1 offers them, **in A1's order in the page**.
- **The list:** `input[data-ts-date]` (`type="date"`), `[data-ts-prev-day]`, `[data-ts-next-day]`,
  `[data-ts-today]` (disabled on today); `[data-ts-open-notice]` with `data-count`, holding
  `[data-ts-open-date="YYYY-MM-DD"]`; `section[data-ts-theatre]` with `data-cases`,
  `data-booked-minutes`, `data-hours-minutes`, `data-percent`, `data-closed`, holding
  `table[data-ts-list]` or `[data-ts-empty]`.
- **The chart page:** `[data-ts-book]`; `table[data-ts-patient-list="open|closed"]`;
  `[data-ts-empty]`.
- **The side panel** (inside `[data-ts]`): `[data-ts-panel="book|rebook|intoTheatre|outOfTheatre|postpone|cancel|view"]`
  with `data-id`; `[data-ts-field="…"]` as the spec lists them (the attribute on the input or on
  what holds it; `priority` and `reason` fieldsets of radio buttons with those `value`s; the lists
  `select`s whose option values are the ids; `date` a `date` input, `start` a `time` input,
  `inAt` and `outAt` `datetime-local` inputs, the three sign-in fields checkboxes);
  `[data-ts-ends-at]` with `data-end`; `[data-ts-conflict]` with `data-reason` and `data-with`;
  `[data-ts-view-field="…"]`; `[data-ts-save]`, `[data-ts-close]`;
  `[data-ts-field-error="<field>"]` with `data-reason`; `[data-ts-refused]`.

## Shapes the checks fix

- A list compared with `deepEqual` is compared in order; extra fields on a booking are ignored (only
  the spec's are compared); a refusal is compared as `{ field, reason }` plus `with` when it has one.
- "Save off" is the `disabled` state of `[data-ts-save]`; the booking form's **Book** and the Cancel
  panel's **"Cancel booking"** are that button.
- A date, time or date-time is typed with Playwright's `fill` in the form a native input takes
  (`2026-12-22`, `08:30`, `2026-12-21T10:30`), then a `change` event and Tab.
- Words on the page are matched with any spacing between them, either apostrophe, and anywhere in
  the element named: the bands' sentences; "Reset mocked list"; "6 h 0 min of 9 h 0 min booked (67
  %)", "45 min of 9 h 0 min booked (8 %)", "30 min of 5 h 0 min booked (10 %)"; "08:00–17:00" (any
  dash); "Closed for elective lists on Saturdays"; "No booking."; "over by 5 min", "late by 1 h 30
  min", "left open since Fri 18 Dec"; "1 booking on an earlier day is still marked Booked: Fri 18
  Dec 2026."; "since 09:25", "in 08:05 … out 09:20"; the statuses' words; the sign-in's three
  sentences; "Tick all three to continue."; "rebooked as TB-13", "rebooked from TB-07", "Rebooked
  from TB-07" (the view); "No theatre booking for this patient."; "Book theatre"; "Booked or in
  theatre", "Done, postponed or cancelled" (inside their tables); "Ends at 09:30.", "Ends at 00:30
  the next day."; the made-up names, identifiers, procedures, surgeons and reasons.
- The logged-in user is the session's person's name or the user's own (`GET /session`), either.

## Where the spec was unclear, and the reading chosen

1. **A refusal's `field`** is the form's field name: `procedure`, `priority`, `date`, `theatre`,
   `start`, `duration`, `surgeon`, `anaesthesia` (as B2's `duration` and B4's `date` already are),
   not the candidate's keys (`procedureId` …).
2. **`TRANSITIONS`, "one line per rule S1 to S8"**, while S5 names two actions and S6 three
   statuses and every action: S1 to S4 must each be one line exactly as written; for S5 to S8 a
   line's `from` or `action` may be one value or a list, or a rule may have several lines; every
   status and action pair is covered once, by its rule, `to: null`.
3. **The starting list's notes.** "note 'Mesh repair, no complications.'" (TB-01) and "note 'Live
   baby; …'" (TB-05) are read as `outNote` (S2's "outNote"); the seeds' booking `note` is not
   checked. TB-05's sign-in is not said, and not checked. TB-08's "no note" may be `''` or `null`,
   as may any `outNote` or `stopNote` the spec calls empty.
4. **S3's "note"** is the booking's `stopNote`.
5. **What the data folder is handed.** `bookTheatre(candidate, { by, now })`: the candidate is
   `bookingRefusals`' candidate **plus `patient`** (the booking's patient shape) **and `note`**,
   since a booking needs both and the spec's candidate has neither. The options are the spec's
   `{ by, now }` (and `inAt`, `signIn`, `outAt`, `note`, `reasonId` as each call names them) **plus
   the settings' defaults** (`theatres`, `electiveDays`, `lateStartMinutes`, `minDurationMinutes`,
   `maxDurationMinutes`, `defaultDurationMinutes`, `stopReasons`, `otherReason`) in the same object,
   since the data folder must check B4, B5 and R5 and the spec gives it no settings; it may use them
   or its own copy of the defaults (every data test uses the defaults). `by` is a name, as the
   starting list's "Clinician Mock A".
6. **Which rule a `TransitionRefused` names**, when more than one holds: the status table (S5 to
   S8) first, then I1, then the time and form rules (R3, R4, R5, R6). So `intoTheatre` on TB-10
   with the time now is `I1`, though R3 (`beforeDay`) also holds, as scenario 25 names it. I1 is
   also checked on TB-12 (an earlier day), where R3 holds not. Rebooking a booking already rebooked,
   or one not postponed, is `TransitionRefused` with `rule: 'RB1'`, checked before B1 to B7.
7. **A refused call changes nothing**, and a refused booking does not use up a number (the next
   booking made is still TB-13).
8. **B7's own order**, when two of the patient's bookings overlap: as B6's (slot start, then
   number).
9. **`excludeId`** leaves the booking with that id out of B6 and B7.
10. **`occupiedUntil`** gives a date-time; for Booked and Done, the slot end.
11. **`signInRefusal`** gives the refusal or `null`; **`stopRefusals`** a list (empty when
    accepted); a `null` note is as empty.
12. **B2** refuses `"0"`, `"-30"` and `"15 min"` as `outOfRange`. Spaces around a number,
    `"060"` and `"1e2"` are not checked.
13. **"Given" for B3 to B7** means not missing under B1; the duration must also pass B2.
14. **U1** counts only the bookings dated that day; `hoursMinutes` is `closes − opens` on a closed
    day too; booked minutes on a closed day are those inside the hours, as on an open one.
15. **L2's "ties by booking number, the same way"**: open bookings' ties ascending, closed
    bookings' descending, as their slot order.
16. **`dayList`** leaves out a booking in a theatre not in the settings.
17. **The pure functions do not depend on the machine's zone** (the clinic's clock is whatever the
    browser's is): `weekday`, `addMinutes` and `minutesBetween` are also run with `TZ` set to
    America/Sao_Paulo and Pacific/Kiritimati.
18. **Overlaps on the form** are shown only as `[data-ts-conflict]` lines (the field-error reasons
    the interface lists do not include them); "accepted" on the form means no
    `[data-ts-field-error]` at all, no `[data-ts-conflict]`, and Save on. Two refusals at one field
    (`past` and `outsideHours` at `start`) are looked for as an element with that field and that
    `data-reason` each.
19. **A refusal shown "as soon as the panel opens"**: scenario 16's six fields and scenario 15's
    three are expected as `required` before anything is touched; on Into theatre, unticked checks
    need no field error (Save off and "Tick all three to continue." say so); the postpone note's
    `required` appears once "Other" is chosen ("the note says why").
20. **The Rebook button inside View** (item 10) is `[data-ts-rebook]` in the panel; the interface
    names it only for rows. View is read only: no `[data-ts-save]`.
21. **View's fields**: `in` and `out` hold the time and who recorded it; `signIn` the three
    sentences; `rebooked` is absent until there is one.
22. **Scenario 2's "each side panel"**: on the list, Into theatre, Out of theatre, Postpone, Cancel,
    View (twice) and Rebook; on the chart, Book and Postpone. Each is closed with "Close" (after
    half-filling two of them), and no question is asked; the band is also checked on 18 and 26 Dec.
23. **Scenarios 18 to 21 and 23** do not give every field: the procedure is Repair of inguinal
    hernia, the surgeon Surgeon Mock A, the anaesthesia Spinal; scenario 23's minutes 60. Scenarios
    18 to 20 are tried in the form without booking.
24. **Scenario 18's setting** is a test of its own; the Saturday booking at 16:30 is then still
    refused `outsideHours`, and at 10:00 accepted; "26 Dec shows the theatres open" is read as
    `data-closed="false"` and `data-percent="0"`.
25. **Scenario 7**: "Previous day" from 21 Dec shows 20 Dec; on 22 Dec "Today" is on.
26. **Scenario 12**: the reasons offered are the default `stopReasons` in the settings' order.
27. **Scenario 22** opens the app menu from the chart and the list then shows 21 Dec before 22 Dec
    is chosen.
28. **Scenario 24**: the panel open at the reset is View on TB-01; after the reset a reload shows
    the starting list still.
29. **Rule 4 (nothing saved to the backend)** is checked in scenarios 9 and 17: no request other
    than a GET to `/openmrs/ws/` after the page is open, leaving out O3's own write of the user's
    properties (`/ws/rest/v1/user/…`, its recently viewed patients).
30. **A chart patient's key** is the patient's uuid (`data-patient-key`), as the spec says.

## What I think may be wrong in the spec

- `TRANSITIONS` is "one line per rule S1 to S8" with a line shape of one `from` and one `action`,
  but S5 and S6 cover several (reading 2).
- S3 records "`note`" where the booking's field is `stopNote`; the starting list's "note" on two
  Done bookings is most likely `outNote` (readings 3, 4). TB-05's sign-in is not given.
- `bookTheatre(candidate, { by, now })` cannot make a booking from the candidate as the spec shapes
  it (no patient details, no note), nor check B4, B5 and R5 without the settings (reading 5).
- I1 and R3 both refuse `intoTheatre` on a later day's booking; the spec does not say which is
  named (reading 6).
- B7's order among several of the patient's bookings is not said (reading 8); `excludeId` is in the
  signature but never explained (reading 9).
- L2's "the same way" can be read as "ascending in both" (reading 15).
- The View panel's Rebook button has no name in the interface (reading 20).
- The field-error reasons listed omit the overlaps, so the form's overlaps are only conflict lines
  (reading 18).

## What is not checked

- The look against the mockups: colours, greyed and struck-through rows, the red "Emergency".
- "Worked out again every minute": the clock is fixed; flags are checked at one time in the browser
  and at the edges in the pure tests.
- The band in the `loading` state; the patient's age and sex beyond one row's words.
- A half-filled panel lost when leaving the page.
- `[data-ts-refused]` showing a rejection from the data folder (the page refuses first; the data
  folder's rejections are checked in the pure tests).
- The module's rules 2 and 3 (only `src/data/` would call the backend; the mock only in
  `src/data/mock/`; no screen imports it; translations) beyond what the scenarios see.
- The settings file `test-backend/site-settings.json` itself, beyond reading it when it is there.
