# Checks for the mortuary

Written from `../specs/morgue.md` (main at `abb1ab6`): its rules T1, T2, I1, M1 to M5, A1, A2, R1,
H1, H2, U1, U2, L1 to L3 and C1 to C4, the made-up starting list, its 24 scenarios and check plan,
"What is read and what is saved", "The interface a checks session needs" and "Test set-up". The
module's code was not read: none existed, and it is being built on another branch at the same time.
The layout and the helpers follow the theatre scheduling checks (`../../theatre-scheduling/checks/`),
copied and changed; nothing is imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** none existed when they were written. Every file type-checks
(TypeScript, strict, with `noUncheckedIndexedAccess` and no unused names) and Playwright lists all
23 browser tests. The pure tests were run once against a throwaway implementation written in a
scratch folder from the spec, only to see that their own expectations agree with each other (282 of
282), and against 51 wrong variants of it, each of which some test failed but two that turned out
to behave exactly as the right one (a `\d` for `[0-9]` in the phone rule, ids padded to one digit
with twelve seeds). The variants: days shown with minutes, 24 hours shown in hours, no "+ 1" in
days held, medium to 8, free below 0, empty before full, 8 days of releases, releases after today
counted, full only when over, the body being admitted counted, a time equal to the death refused,
now refused, two refusals at one field, tags compared with case, released tags counted, the last
duplicate named, tags not trimmed, an unknown compartment accepted, `placeOfDeathId` as the field's
name, 8-digit phones, dashes, 16 digits, spaces not removed, a release at the admission refused, a
permit always asked, a clearance always asked, "Other" fixed in the code, an empty phone invalid,
L3's ties ascending, an unknown compartment first, L1 newest first, a list sorted in place, no
mismatch, no `admit` for awaiting in the chart, five lines in `TRANSITIONS`, A1 in another order,
a birthday not reached on the day, D2 before D1, `policeCleared` kept for a body not a police case,
notified at now, the age at today, an empty `relationshipOther`, permit or police reference kept as
text, no transition check before A2, the mock kept in memory only, MB-06 dated a day off, MB-12's
note lost, `resetMock` ignoring its load. That is not a run against the module, and not a
planted-fault proof. The browser scenarios have not been run at all: no site with the module, and
no test backend, was at hand.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/time.ts`, `identity.ts`, `status.ts`, `admission.ts`, `release.ts`, `stay.ts`, `compartments.ts`, `lists.ts`, `chart.ts`, and (for the data tests only) `src/data/mortuary.ts` and `src/data/mock/bodies.ts`; an in-memory `sessionStorage`; the spec's shapes and settings; the starting list as the spec's tables give it; made-up bodies and candidates | – |
| `clinical/time.test.mts` | `addMinutes`, `minutesBetween` (T1: negative, across days, a year, a leap day), `daysBetweenDates` (T1), `formatDuration` (T2: 0 to 11 days, "1 h 0 min", "1 d 0 h", hours rounded down), and the same answers in a zone behind UTC, one far ahead and one with summer time | 48 |
| `clinical/identity.test.mts` | `ageInYears` (I1: scenario 24's ages, a birthday on the day, the day before, at birth, `null`) | 12 |
| `clinical/status.test.mts` | `TRANSITIONS` exactly the six lines in order, `nextStatus` and `ruleFor` for each pair, `actionsFor` (A1) for each status, a police case, the starting list | 20 |
| `clinical/admission.test.mts` | `admissionRefusals` (A2): each field's refusals and their edges (scenarios 8, 9, 16, 19, 24), an unknown compartment, capacity 0, over capacity, the capacity read from what is handed in, released bodies and the body itself not counted, duplicates by trimmed text without case, released tags free, the first by number, "now" handed in, at most one per field, the fields' order | 36 |
| `clinical/release.test.mts` | `releaseRefusals` (R1): each field (scenarios 10, 11, 14), the setting `otherRelationship` read, scenario 12 whole, `isValidPhone` at 9 and 15 digits and around them, the fields' order | 54 |
| `clinical/stay.test.mts` | `daysHeld` (H1: scenario 24's edges, the starting list, across a year and a leap day), `STAY_BANDS`, `stayBand` (H2) | 26 |
| `clinical/compartments.test.mts` | `occupancy` (U1: scenario 4, the settings' order, `over`, `full` at 0 of 0, `empty`, `available`, bodies in L2 order, ties) and `totals` (U2: scenario 3, after scenarios 8 and 10, the 7-day edges, "today" handed in, over-full compartments, an unknown compartment) | 13 |
| `clinical/lists.test.mts` | `awaitingList`, `admittedList`, `releasedList` (L1 to L3: scenarios 5 to 7, after scenarios 8, 10 and 16, ties, an unknown compartment last, the input left unchanged) | 11 |
| `clinical/chart.test.mts` | `chartState` (C2: each state, `deathMismatch`) and `chartActions` (C3) | 15 |
| `clinical/data.test.mts` | `seedBodies` field by field at two loads, `listBodies`, `bodyOfPatient`, the storage key, `resetMock` with and without a load; `admit` (scenario 8's body whole, trimming and `null`s, A2 again as `AdmissionRefused`, `settings` read); `release` (scenarios 10, 11, 14, R1 again as `ReleaseRefused`); `admitFromChart` (scenario 16's body whole, ids, I1, scenarios 18 and 19); scenario 23 whole (`NotFound`, M3 to M5, D1, D2, before A2 and R1, each leaving the list unchanged); the changes read back by a fresh copy of the data folder from the tab's storage; `resetMock` after changes | 47 |
| `browser/support.ts` | Site, login, clock, the module's settings and how a scenario changes one, the logged-in user's name, the made-up chart patients and their deaths, the starting list's rows, page steps | – |
| `browser/1-list.scenario.ts` | Scenarios 1 (app menu), 2 (mortuary page), 3, 4, 5, 6, 7, 13 | 8 |
| `browser/2-panels.scenario.ts` | Scenarios 8, 9, 10, 11, 14, 22 | 6 |
| `browser/3-chart.scenario.ts` | Scenarios 1 (chart entry), 2 (chart, in each of 15 to 21), 15, 16, 17, 18, 19, 20, 21, and C1's coded cause | 9 |

Pure tests: 282. Browser tests: 23, covering scenarios 1 to 11 and 13 to 22 as the check plan gives
them to the browser, and C1; scenarios 12, 23 and 24 and the pure edges of 8 to 11 are in the pure
tests, as it says.

## Running them

```sh
# The pure functions and the data folder against its mock (seconds). MG_MODULE_DIR is the module's
# folder, by default this one. Run from the repository root.
node --test morgue/checks/clinical/*.test.mts

# The browser scenarios: a site built with the module (and its test-backend/site-settings.json),
# served on port 4300, against the foundation's Docker test backend (for the login and the
# made-up chart patients). Run from the repository root.
ln -sfn <foundation>/node_modules morgue/checks/node_modules
morgue/checks/node_modules/.bin/playwright test -c morgue/checks/browser/playwright.config.ts

# Type-checking only (needs node_modules here with @playwright/test and @types/node).
tsc -p morgue/checks
```

The pure tests import the module's `.ts` files with Node's own type stripping (Node 22.18 or later),
so those files, and everything they import, must use no TypeScript that needs compiling (no `enum`,
no `namespace`, no parameter properties) and must import nothing but each other: **the clinical
folder and the mock (`src/data/mortuary.ts`, `src/data/mock/`) must not import
`@openmrs/esm-framework`, React or anything else at run time** (`import type` is fine: it is
stripped), or every test of that file fails to load. `src/data/death.ts` is not loaded by the pure
tests, so it may import the framework. Files may import each other with or without the `.ts`
ending: a small resolve hook in `clinical/module.mts` tries `.ts`, `.tsx` and `/index.ts`. Node has
no `sessionStorage`: the checks put an in-memory one on `globalThis` (and `window` as `globalThis`
when there is none) before the data folder loads, and clear it and call
`resetMock('2026-12-21T10:30')` before each data test. They are written for Node's own test runner
(`node:test`), as the other modules' checks here are.

`MG_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `O4_BACKEND_URL` (else `OPENMRS_URL`,
default `http://localhost:8080/openmrs`), `O4_BACKEND_USER`, `O4_BACKEND_PASSWORD`, `MG_SETTINGS`
(the site settings file; else the module's `test-backend/site-settings.json` found upwards from the
folder run in, else the spec's defaults) and `MG_RESULTS` may be set.

"Now" is the browser's clock, fixed (Playwright's `page.clock.setFixedTime`) at **Monday 21 Dec
2026, 10:30** in the zone **UTC**, as the spec's scenarios say, set before the login so that the
mock is first made at that time. Each test has a fresh browser context, so the tab's
`sessionStorage` is empty. The browser scenarios log in through O3's login screens at "Outpatient
Clinic". A chart scenario makes its own made-up patient through the REST API (given name `Madeup`,
family name `Morguecheck` and six random letters, female, born 2 May 1990, a preferred OpenMRS ID
from idgen), records the death where the scenario says (`POST /person/<uuid>` with `dead: true`,
`deathDate` in UTC or none, `causeOfDeathNonCoded` "Made-up cause for a check"; for C1,
`causeOfDeath` CIEL 142917), and voids the patient afterwards; nothing else is made in the backend.
Scenario 14 changes a setting two ways at once, before the page loads: any settings file the site
serves (`*config.json`, `*settings.json`) holding the module's settings is served with it changed,
and the same value is put in O3's temporary settings (`openmrs:temporaryConfig` in `localStorage`).

## The interface the checks expect

All from the spec's "The interface a checks session needs"; a builder must match these names.

- **Pure functions** in `src/clinical/`: `time.ts` (`addMinutes`, `minutesBetween`,
  `daysBetweenDates`, `formatDuration`), `identity.ts` (`ageInYears`), `status.ts` (`TRANSITIONS`,
  `nextStatus`, `ruleFor`, `actionsFor`), `admission.ts` (`admissionRefusals`), `release.ts`
  (`releaseRefusals`, `isValidPhone`), `stay.ts` (`daysHeld`, `STAY_BANDS`, `stayBand`),
  `compartments.ts` (`occupancy`, `totals`), `lists.ts` (`awaitingList`, `admittedList`,
  `releasedList`), `chart.ts` (`chartState`, `chartActions`), with the shapes the spec gives
  (written out in `clinical/module.mts`). A compartment is `{ id, name, capacity }`.
- **The data folder:** `src/data/mortuary.ts` (`listBodies`, `bodyOfPatient`, `admit`,
  `admitFromChart`, `release`, `resetMock`, each returning a promise; options
  `{ by, now, settings? }` with `settings` the five settings by name), `src/data/mock/bodies.ts`
  (`seedBodies(load)`); a rejection an `Error` whose `name` is `NotFound`, `TransitionRefused` (with
  `rule`: `M3`, `M4`, `M5`, `D1`, `D2`), `AdmissionRefused` or `ReleaseRefused` (with `refusals`);
  the mock under the `sessionStorage` key `o4-morgue-mock`.
- **The addresses** `/openmrs/spa/mortuary` and `/openmrs/spa/patient/<uuid>/chart/mortuary`; the
  app-menu link **"Mortuary"** (a link or menu item whose `href`, if any, has no `/chart/`; the app
  menu opened by a button named "app menu" when it is closed); the chart's left-menu link
  **"Mortuary"** (in the navigation named "Left navigation").
- **Both pages:** `[data-mg]` with `data-page` (`list`, `chart`) and `data-state` (`ready`;
  `error` on the chart when the death could not be read); `[data-mg-mocked]`, `[data-mg-reset]`;
  rows `tr[data-mg-body]` with `data-id`, `data-status`, `data-patient-key`, `data-death-at`,
  `data-place`, `data-notified-at`, `data-admitted-at`, `data-released-at`, `data-compartment`,
  `data-tag`, `data-police`, `data-days`, `data-band`, `data-waited-minutes`, `data-collector`; in a
  row of the mortuary page `[data-mg-admit]`, `[data-mg-release]`, `[data-mg-view]`, only where A1
  offers them, **in A1's order in the page**.
- **The mortuary page:** `[data-mg-total="awaiting|held|free|places|released7"]` with `data-value`;
  `[data-mg-compartment="<id>"]` in the settings' order with `data-held`, `data-capacity`,
  `data-free`, `data-state`, `data-body-ids`; `[data-mg-tab="awaiting|admitted|released"]` with
  `data-count` and `aria-selected` (`"true"` on the tab shown); `table[data-mg-list="<tab>"]` or
  `[data-mg-empty="<tab>"]`.
- **The chart page:** `[data-mg-death]` with `data-dead`, `data-death-at`, `data-cause`;
  `[data-mg-chart-state]` with `data-state`; `[data-mg-death-mismatch]`; `[data-mg-chart-error]`;
  `table[data-mg-list="patient"]` with one `tr[data-mg-body]`; `[data-mg-admit-to-mortuary]`,
  `[data-mg-release]` (and `[data-mg-admit]` for C3's `admit`), with no action inside the row.
- **The side panel** (inside `[data-mg]`): `[data-mg-panel="admit|release|view"]` with `data-id`
  (empty for an admission from the chart); `[data-mg-field="…"]` as the spec lists them (the
  attribute on the input or on what holds it; `compartment` a fieldset of radio buttons whose
  `value`s are the compartments' ids, a full one `disabled`; `placeOfDeath` and `relationship`
  `select`s with an empty first option and the settings' ids as values, in the settings' order;
  `admittedAt` and `releasedAt` `datetime-local` inputs; `policeCase` and `policeCleared`
  checkboxes); `[data-mg-view-field="…"]`; `[data-mg-save]`, `[data-mg-close]`;
  `[data-mg-field-error="<field>"]` with `data-reason` and, for `duplicate`, `data-with`;
  `[data-mg-refused]`. In View, `[data-mg-admit]` or `[data-mg-release]` open the admit or release
  panel of that body.

## Shapes the checks fix

- A list compared with `deepEqual` is compared in order; extra fields on a body are ignored (only
  the spec's are compared, in `deceased` and `collector` too); a refusal is compared as
  `{ field, reason }` plus `with` when it has one; a `TRANSITIONS` line as `{ rule, from, action, to }`.
- "Save off" is the `disabled` state of `[data-mg-save]`; the admit panel's **Admit** and the
  release panel's **"Release body"** are that button.
- A date-time is typed with Playwright's `fill` in the form a native input takes
  (`2026-12-21T10:30`), then a `change` event and Tab.
- Words on the page are matched with any spacing between them, either apostrophe, and anywhere in
  the element named: the bands' sentences; "Reset mocked list"; "Close"; the tabs' and totals'
  words, "Free places 4 of 12"; "<n> of 3 held", "Full"; "Compartment 4 · 3 of 3 held"; the dates
  and times as the spec writes them ("Mon 21 Dec 2026, 06:50"); "3 h 20 min", "35 min"; "Day <n>";
  "Police case"; "Not recorded"; "Required."; "Before the time of death (Mon 21 Dec 2026, 09:40).";
  "In the future."; "Tag T-1203 is already on Fatuma Mockpatient's body."; "Police have cleared the
  body for release"; "Other: Cousin"; "Admit to mortuary", "Release body"; the chart's sentences of
  item 12; "Died Fri 18 Dec 2026, 22:40", "Cause: …", "Time of death not recorded", "Not in the
  mortuary.", "Not recorded as deceased."; the made-up names, identifiers, tags, places, causes,
  relationships, documents, phones and permits.
- The logged-in user is the session's person's name or the user's own (`GET /session`), either.

## Where the spec was unclear, and the reading chosen

1. **The browser's zone is UTC**, as the scenarios' preamble says (the theatre checks used
   Africa/Nairobi); a time shown in another zone by mistake is not caught by the browser here. The
   pure time functions are also run with `TZ` set to America/Sao_Paulo, Pacific/Kiritimati and
   Europe/London.
2. **MB-06's death is Sat 12 Dec 2026, 23:10** (D − 9, as the starting list's table gives it). The
   mockup of the Admitted tab shows "Fri 11 Dec 2026, 23:10"; the table is followed.
3. **"Not counting the body being admitted" (A2, `full`)** and **"another body" (A2, `duplicate`)**
   leave out the body whose id is `context.body.id`, from the held count and from the tags.
4. **`formatDuration` from 24 hours drops the minutes** and rounds the hours down: 1499 is
   "1 d 0 h", 1500 "1 d 1 h".
5. **"After now (to the minute)"** and the other time comparisons are on `YYYY-MM-DDTHH:MM` values,
   a minute being the smallest step.
6. **`totals`' `releasedLast7Days`** counts a release dated from today − 6 to today; one dated after
   today (possible only in a test) is not counted. `held` counts every admitted body, one in a
   compartment not in the settings too; such a body is in no compartment line and changes no
   `free`.
7. **`occupancy`'s `bodyIds`** are in L2's order within the compartment (admittedAt, then number).
8. **A released body keeps its `compartmentId` and `tagNumber`** (the shape keeps them; nothing
   says they are cleared), and its row shows them in `data-compartment` and `data-tag`; its
   `data-days` is H1 to its release and its `data-band` empty.
9. **The duplicate's message names the held body's tag as kept** ("Tag T-1203 …" for " t-1203 ").
10. **What the data folder keeps.** The admitted tag as typed, trimmed (" t-1205 " kept as
    "t-1205"); an empty note, an empty `relationshipOther`, an empty permit, and a police reference
    for a body that is not a police case, as `null`; `policeCleared` `null` for a body that is not a
    police case even when the box was ticked. A refused call changes nothing and does not use up a
    number (the next body is still MB-13).
11. **`admit`'s and `release`'s `options.settings`** is `MortuarySettings`: `{ compartments,
    placesOfDeath, relationships, otherRelationship, requireBurialPermit }`; the data tests hand it
    in only to change a capacity or `requireBurialPermit`, and otherwise leave it out (the defaults).
12. **`admitFromChart`'s age (I1)** is at the date of `death.deathAt`, else at the date of
    `options.now`; `null` without a birth date. `notifiedAt` is the candidate's `admittedAt`.
13. **`resetMock()` without a load** dates the list from the machine's clock, local time.
14. **`bodyOfPatient`** matches `deceased.uuid` only: a seeded body (uuid `null`) is never found,
    not by its identifier either.
15. **D1 is checked before D2**, also for a patient who has a record (the spec's "in that order").
    `NotFound` and the transition rejections come before any refusal of A2 or R1, an empty candidate
    included.
16. **The lists do not change the array handed in** (pure).
17. **`isValidPhone`'s digits are 0 to 9 only** (other scripts' digits are refused); "every space"
    is read as the space character; tabs and other white space are not tried.
18. **View's parts.** An awaiting body's View shows `deceased`, `death`, `place`, `notified` and no
    other; an admitted one adds `admission` and `days` (and `police` for a police case); a released
    one every part it has. `note` is the release note (the admission note is part of `admission`).
    `death` holds the cause when there is one.
19. **Scenario 11's "Police case OB/112/2026, cleared"** and mockup 7's "Police case OB/098/2026 ·
    cleared" differ in their punctuation: only "Police case", the reference and "cleared" (any case)
    are looked for in the police part of View.
20. **Scenario 13's "home"** is the place's label "Home": matched without case.
21. **Scenario 14's "saved with `permitNumber` `null`"** is checked in the data tests; in the
    browser it is read as View having no `permit` part after the release.
22. **Scenario 2's "each side panel"**: on the mortuary page Admit (MB-01), Release (MB-03 and the
    police case MB-06), View (awaiting, admitted, released), each half-filled where it has fields
    and closed with "Close" with no question asked; on the chart, the admit and release panels
    (scenarios 16, 18, 21). The band is checked in every chart state scenarios 15 to 21 reach and
    when the death could not be read (scenario 20).
23. **Scenario 20's failing read** is a GET to `/ws/rest/v1/person/<uuid>` whose decoded address
    mentions `dead` (the spec's call), answered HTTP 500 by the check; nothing else is intercepted.
    The page's `data-state` is then `error`.
24. **Scenario 21** expects `data-dead="false"` and an empty `data-cause` and `data-death-at`
    though the backend keeps the non-coded cause (C1, item 12).
25. **C1's coded cause** is an extra browser check: CIEL 142917, which the spec's tries found kept
    by the test backend, its name read from the backend (`GET /concept/<uuid>`) and expected as
    "Cause: <name>".
26. **The chart's details** (scenarios 16 and 18: compartment, tag, the time, by whom, the
    collector's details, the permit) are looked for anywhere in the chart page, not only in the
    row; the row's attributes are checked as for the list.
27. **The app-menu link and the chart's left-menu link** have the same words: the app menu's is
    the one whose address has no `/chart/`.
28. **The chart's buttons** are `[data-mg-admit-to-mortuary]` and `[data-mg-release]` anywhere in
    `[data-mg]` on the chart page: the chart's row has no action and the chart opens no View panel.
29. **"Admitted at" in the chart's admit panel starts as now** (item 8's panel), though item 13
    names only the place of death.
30. **Rule 4 (nothing saved to the backend)** is checked in scenarios 8, 10 and 16: no request other
    than a GET to `/openmrs/ws/` after the page is open, leaving out O3's own write of the user's
    properties (`/ws/rest/v1/user/…`).
31. **C3's `admit` for an awaiting record** is checked only in the pure tests: no body made from the
    chart is ever awaiting, and a seeded body has no uuid, so no chart reaches it.

## What I think may be wrong in the spec

- Mockup 2 dates MB-06's death "Fri 11 Dec 2026", one day before the table's D − 9 (reading 2).
- Scenario 11's words for a cleared police case differ from mockup 7's (reading 19).
- C3's `awaiting` → `['admit']` cannot be reached in the browser (reading 31).

## What is not checked

- The look against the mockups: colours of the day tags (only `data-band`), the bar, the amber band
  and notice.
- The band in the `loading` state; the patient's sex and age beyond the starting list's words.
- A half-filled panel lost when leaving the page.
- `[data-mg-refused]` showing a rejection from the data folder (the page refuses first; the data
  folder's rejections are checked in the pure tests).
- `readDeath` outside the browser, and a death time turned from another zone (the browser is UTC).
- The module's rules 2 and 3 (only `src/data/` would call the backend; the mock only in
  `src/data/mock/` and `src/data/mortuary.ts`; no screen imports it; translations) beyond what the
  scenarios see.
- The settings file `test-backend/site-settings.json` itself, beyond reading it when it is there.
