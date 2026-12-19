# Checks for the audit trail

Written from `../specs/audit-trail.md` (main at `be5cf53`): its rules E1 to E8, F1 to F5, U1, L1
and L2, the mocked list, its 17 scenarios and check plan, "The interface a checks session needs"
and "Test set-up", without reading the module's code (it was being built on another branch at the
same time). The layout and the helpers follow the procedures and imaging worklist's checks (a page
of its own with mocked data) and the medication administration record's (records made through the
REST API), copied and changed; nothing is imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** none existed when they were written. Every file type-checks
(TypeScript, strict, with `noUncheckedIndexedAccess` and no unused names) and Playwright lists all
20 browser tests. The pure tests were run once against a throwaway implementation written in a
scratch folder from the spec, only to see that their own expectations agree with each other (129
of 129), and against 19 wrong variants of it (a void's own change not left out, a fold that
ignores the reason, an edit's old version given a void, an edit with no old value, seconds kept
in an encounter's label, an empty reason kept, ties in the wrong order, `pageSize` 2.5 or 101
taken, a page past the last not brought back, From's own day left out, To applied when refused,
the patient text not trimmed, users ordered with case, an event with no user kept while a user is
chosen, logins kept while there is patient text, three faults in the made-up list), each of which
some test failed; that is not a run against the module, and not a proof by planted faults. The
browser scenarios have not been run at all: no site with the module, and no test backend, was at
hand.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/events.ts`, `filters.ts`, `list.ts`, and (for the made-up list's tests only) `src/data/mock/events.ts`; the spec's shapes (`src/clinical/types.ts` as the spec writes it); made-up records, users and events; clinic-time arithmetic to the second | – |
| `clinical/events.test.mts` | `eventsFromRecords` and `recordLabel`: E1 (each kind; no date created, none; no creator, no user), E2 (no old or new value; equal to the void to the second, none; a second apart, one), E3 (reason; missing or empty, none; no user), E4 (a change, not a creation; old and new value; the replaced version's void left out, its creation kept; the old version not handed in; the same value; a chain of edits; an edit later voided), E5 (scenario 13's shape: one void counting 2 and 1; a second later, another user, another reason, an order with no encounter, an encounter not handed in: not folded; counted per encounter), E6, E7 (each kind and each missing part, to the minute), E8 and the other fields; scenario 12's shape | 41 |
| `clinical/filters.test.mts` | `filterEvents`: F1 (by id; no user left out), F2 (trimmed, case, name or ID, logins left out, a patient with no ID), F3, F4 (00:00:00 of From and 23:59:59 of To in; one side open; To before From applies neither date but keeps the other filters), F5 and the order kept; `dateRangeRefusal`; `usersIn` (U1: once each, by name ignoring case, then username, no user adds none) | 23 |
| `clinical/list.test.mts` | `sortEvents` (L1: to the second; ties by id; any order in); `pageOf` (L2: scenario 9's pages of 10; past the last; below 1; an exact number of pages; no event; `pageSize` 0, 101, 2.5, missing and not a number as 25; 1 and 100 taken) | 15 |
| `clinical/seed.test.mts` | `seedEvents(load)` against the spec's table at the mockups' load and at another (with seconds, across a year's end): the 18 events in order, every field of each row, one id per made-up user and patient, the counts under the table, the same list twice; and scenarios 3 to 8's lists by the rules on that list | 50 |
| `browser/support.ts` | Site, backend, the one made-up user (looked for first, made once, reused, never removed), made-up patients and records made through REST, reading back the times and users the backend kept, voiding what was made, clock, settings, page steps | – |
| `browser/1-all-activity.scenario.ts` | Scenarios 1, 2 (All activity, the panel, no match, the patient tab), 3, 4, 5, 6, 7, 8, 9 (two), 10 (two) | 12 |
| `browser/2-patient-record.scenario.ts` | Scenarios 11, 12, 13, 14, 15, 2 (a patient's record, a failed search) | 6 |
| `browser/3-tabs.scenario.ts` | Scenario 16 (two) | 2 |

Pure tests: 129. Browser tests: 20, covering scenarios 1 to 16; scenario 17 and the pure parts of
7, 9, 12 and 13 are the pure tests, as the check plan says.

## Running them

```sh
# The pure functions and the made-up list (seconds). AUDIT_MODULE_DIR is the module's folder, by
# default this one. Run from the repository root.
node --test audit-trail/checks/clinical/*.test.mts

# The browser scenarios: a site built with the module (and its test-backend/site-settings.json),
# served on port 4300, against the foundation's Docker test backend, after
# `node audit-trail/test-backend/set-up.mjs`. Run from the repository root.
ln -sfn <foundation>/node_modules audit-trail/checks/node_modules
audit-trail/checks/node_modules/.bin/playwright test -c audit-trail/checks/browser/playwright.config.ts
```

The pure tests import the module's `.ts` files with Node's own type stripping (Node 22.18 or
later), so those files must use no TypeScript that needs compiling (no `enum`, no `namespace`, no
parameter properties) and must import nothing but each other (`import type` from elsewhere is
fine: it is stripped). They may import each other with or without the `.ts` ending: a small
resolve hook in `clinical/module.mts` tries `.ts`, `.tsx` and `/index.ts`. They are written for
Node's own test runner, as the other modules' checks here are; `check:module`'s Vitest does not run
`.mts` files (see the repository README, "What does not work yet"). The browser scenarios log in
through O3's login screens themselves, at "Outpatient Clinic", and are written for the site served
on port 4300, not for the one `check:module` serves.

`AUDIT_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `O4_BACKEND_URL` (else
`OPENMRS_URL`, default `http://localhost:8080/openmrs`; `/openmrs` is added when missing),
`O4_BACKEND_USER`, `O4_BACKEND_PASSWORD`, `AUDIT_REGISTRAR_PASSWORD` and `AUDIT_SETTINGS` may be
set.

**The made-up user.** Scenarios 12 to 14 make records as "Registrar Mock E"
(`mock.registrar.e`), the one made-up user the spec's test set-up adds. A user who has made
records cannot be purged from the backend (the spec tried it), so the checks never remove it and
never make a second. Before the first record they look for it as the admin (retired users too):
if it is not there, they make it (person "Registrar Mock E", role System Developer, the checks'
made-up password); if it is retired, they bring it back; if it is there and the password does not
work (the module's set-up gave it its own), they set the password to theirs as the admin, through
`POST password/<id>`, else `POST user/<id>`. Nothing else of the user is changed.
`AUDIT_REGISTRAR_PASSWORD` names the password to use (the set-up's, to change nothing).

**Records.** Scenarios 11 to 16 each make their own made-up patient (given name `Madeup`, family
name `Audcheck` and six random letters, born 4 Mar 1979, an OpenMRS ID from the backend's own
source) and records through the REST API at the real time: encounters of type "Vitals" or
"Consultation" at "Outpatient Clinic", dated a minute before the real time; observations Weight
(kg) (CIEL 5089) and Temperature (c) (CIEL 5088); a free-text drug order (an amoxicillin of the
test backend, else its first drug) in the Inpatient care setting, the admin's provider as
orderer. Every free text is plainly made up ("Made-up: wrong patient"). Afterwards each voids what
it made: the patient's encounters first (which voids their observations and orders), then the
patient. The times and users each record kept are read back from the backend (`auditInfo`), turned
to the clinic's clock, and the expected list is built from them by L1, so a record made a second
later than another does not fail a check.

**The clock.** The browser's zone, the clinic's clock, is Africa/Nairobi (UTC+3, no summer time):
not UTC, so a backend time shown in the server's zone by mistake is caught. Scenarios 1 to 10 fix
the clock at Saturday 19 Dec 2026, 10:30:00 before the login, so the data folder's load is that
time however early the site reads it; scenarios 11 to 16 fix it at the real time, after making
their records. Scenario 9 serves the site's settings files (any `*config.json` or
`*settings.json` holding the module's settings) with `pageSize` 10, and puts the same in O3's
temporary settings (`openmrs:temporaryConfig`). Scenario 15 answers every request to
`/ws/rest/v1/encounter` with HTTP 500 in the browser; scenario 2 does the same for the patient
search.

## The interface the checks expect

All from the spec's "The interface a checks session needs"; a builder must match these names.

- **Pure functions:** `src/clinical/events.ts` (`eventsFromRecords({ patient, encounters,
  observations, orders })`, `recordLabel(kind, record)`), `src/clinical/filters.ts`
  (`filterEvents(events, filters)`, `dateRangeRefusal({ from, to })`, `usersIn(events)`),
  `src/clinical/list.ts` (`sortEvents(events)`, `pageOf(events, page, pageSize)` giving
  `{ events, page, pages, first, last, total }`), with the shapes of the spec's `types.ts`
  (`UserRef`, `AuditInfo`, `PatientRef`, `PatientRecord`, `EncounterRecord`, `ObservationRecord`,
  `OrderRecord`, `Action`, `AuditEvent`, `Filters`), written out in `clinical/module.mts`.
- **The made-up list:** `src/data/mock/events.ts` exporting `seedEvents(load)`, `load` a
  `YYYY-MM-DDTHH:MM:SS` string. `src/data/audit.ts` is not loaded by the pure tests (it calls the
  backend); its `mockedEvents`, `searchPatients` and `readPatientRecord` are checked only through
  the page.
- **The address** `/openmrs/spa/audit-trail`; the app menu link "Audit trail".
- **On the page:** `[data-audit]` with `data-tab` (`all`, `patient`); `[data-audit-band]`;
  `[data-audit-tab="all|patient"]` with `aria-selected`; `select[data-audit-filter="user"]` (`""`
  first, then user ids), `input[data-audit-filter="patient"]`, `select[data-audit-filter="action"]`
  (`""`, `created`, `changed`, `voided`, `loggedIn`, `loginFailed`),
  `input[type=date][data-audit-filter="from|to"]`, `[data-audit-filter-error="to"]` with
  `data-reason="toBeforeFrom"`, `[data-audit-clear]`; `table[data-audit-list]` with
  `tr[data-audit-event]` (`data-id`, `data-at`, `data-user`, `data-action`, `data-record-kind`,
  `data-record`, `data-patient`, `data-source`, `data-folded-observations`, `data-folded-orders`),
  a row opening the panel when clicked; `[data-audit-empty]`; `[data-audit-count]` with
  `data-first`, `data-last`, `data-total`; `[data-audit-previous]`, `[data-audit-next]` with
  `disabled`.
- **The patient tab:** `[data-audit-patient]` with `data-state` (`search`, `searching`, `noMatch`,
  `results`, `loading`, `ready`, `failed`); `input[data-audit-patient-search]`,
  `[data-audit-patient-search-go]`; `[data-audit-patient-result]` with `data-patient` holding
  `[data-audit-patient-choose]`; `[data-audit-patient-chosen]` with `data-patient` holding
  `[data-audit-patient-change]`; `[data-audit-failed]` with `data-read` (`search`, `record`).
- **The side panel:** `[data-audit-detail]` with `data-id`; `[data-audit-detail-field="when|who|
  action|record|patient|value|whatChanged|reason|folded|where|source"]`, each absent where item 6
  does not show it; `[data-audit-open-chart]`; `[data-audit-detail-close]`.
- **E8's ids** on backend rows: `<kind>:<record id>:<action>`, with the record kinds `patient`,
  `encounter`, `observation`, `order` and the backend's uuids as record ids; `data-user` the user's
  uuid; `data-patient` the patient's uuid.

## Shapes the checks fix

- `data-at` and the functions' times are `YYYY-MM-DDTHH:MM:SS` on the browser's clock.
- A user is chosen by the option whose words begin with the user's name (the option may add the
  username after it).
- A date is typed into the date input as `YYYY-MM-DD`, then a `change` event is sent; a date is
  cleared by typing nothing.
- The patient text is typed into its box; no key is pressed (the list follows the box).
- Row words: a time as "19 Dec 2026, 09:50:00"; the user's name and username both somewhere in
  the row; an old value as "<label>, was <old>"; a void's count as "with 3 observations" and "with
  2 observations and 1 order"; a login's place as "at Inpatient Ward"; "mocked" in any case. An
  encounter's label on screen as "Vitals, 19 Dec 2026 09:05" (the day with or without its 0, a
  comma after the year or not).
- Panel words: "When" holds "Saturday", "19 Dec 2026" and "08:20:00" (in any arrangement); "Who"
  holds "<name> (<username>)"; "Record" holds "Encounter: Consultation, 19 Dec 2026 08:05";
  "Value" holds "<old> → <new>"; "Voided with it" holds "3 observations" (with no "order"), or "2
  observations" and "1 order"; "Source" holds "mocked" and "Made up inside the module; not read
  from the backend.", or "Read from the backend".
- The band is checked sentence by sentence (item 1's three, the first at the start), quotes and
  apostrophes straight or curly. The blue notice of item 7, which has no name in the interface, is
  checked by its words anywhere in `[data-audit]`.
- "No table" when nothing matches: `table[data-audit-list]` absent; `[data-audit-empty]` visible.
- The panel is "closed" when `[data-audit-detail]` is absent or hidden.

## Where the spec was unclear, and the reading chosen

1. **The clinic's clock.** The spec turns the backend's times "into the clinic's clock" and names
   no zone or setting. Read as the browser's zone; the checks run in Africa/Nairobi.
2. **Registrar Mock E's password.** "A made-up password written in the script", not given. The
   checks take `AUDIT_REGISTRAR_PASSWORD`, else their own, and set it on the user when the user's
   own does not work (see "The made-up user").
3. **E4's "A missing value is shown 'no value'".** Whether the function gives "no value" or null
   for an observation with no value (as old or new), or the screen writes it, is not said. Not
   checked.
4. **E5's "the same voided-by user and the same reason"** when both are missing on the
   encounter and the observation. Not checked; every fold checked has a user and a reason.
5. **E7's two forms.** The function gives `Consultation, 2026-12-19T09:05`; the screen shows
   "Consultation, 19 Dec 2026 09:05". The pure tests ask for the function's form (from
   `recordLabel`, `eventsFromRecords` and `seedEvents`, MOCK-E10 included); the browser asks for
   the screen's.
6. **The made-up patients' and users' ids** are not in the table. Checked only that each made-up
   user and patient has one id, and four different ones.
7. **MOCK-E03 and MOCK-E15's labels** ("Vitals", "Consultation"): no time is given for them, so
   their labels are checked as those words alone.
8. **F4's empty date.** `Filters` types `from` and `to` as `string | null`; the pure tests give
   null for an empty date. An empty string is not given to the function.
9. **L2's "not a whole number".** `null`, `NaN` and a string (`'ten'`) count as 25 with 0, 101,
   -10, 2.5 and missing.
10. **L1's "by event id, A to Z"** between upper and lower case (code-point order and the
    locale's differ). The checks compare only ids of one case, so either passes.
11. **Scenario 12's order.** The spec lists the five rows assuming the encounter and its
    observation were saved in the same second. The checks build the order by L1 from the times
    the backend kept.
12. **Scenario 14's "the day after today"** is the day after the real time's day on the clinic's
    clock.
13. **Scenario 2's "with a failed read"** is checked with a failed patient search (scenario 2's
    test in `2-patient-record.scenario.ts`) and a failed record read (scenario 15).
14. **Scenario 9's settings.** As the worklist's checks: a served settings file and O3's temporary
    settings, both changed; the failure message says whether a served file held the module's.
15. **Scenario 1's app menu.** The link "Audit trail" is clicked when visible, else a button named
    "App menu" (any case) is pressed first.
16. **"Each tab keeps its own filters"** (scenario 16) is also read as: a user chosen on All
    activity is not chosen on the patient tab.
17. **"Changing a filter, the page or the tab closes it"** is checked for each of the three.

## What I think may be wrong in the spec

- **The made-up user's password is not stated** (2 above). A check cannot log in as the user the
  set-up makes without it. A builder should state it in "Built: what the builder states", or the
  checks will set their own on that user.
- **E7 gives a label with a time inside a string** (`Consultation, 2026-12-19T09:05`) and the
  screen must show "19 Dec 2026 09:05", so the screen has to find and rewrite a time inside a
  label. A label in parts (type, time) would not need that.
- **E4 and E2 could give two `changed` events of one observation** (an edit is `changed` by E1;
  a date changed on the same new version would be `changed` by E2), against E8's "a record has at
  most one of each". The backend does not change an observation in place (an edit makes a new
  one), so this may not happen; the spec does not say which wins. Not checked.
- **MOCK-E10's encounter is dated on load's day at 08:05**, so a load before 10:15 voids an
  encounter dated after the void. The checks' load is 10:30, so nothing fails; the second load of
  the pure tests (15:45:30) is also after.
- **The check plan says scenarios 1 to 10 need the backend only for the login**; scenario 2's
  "failed read" needs the patient tab's search (intercepted here).
- **"Checks set aside" is an empty heading** ("None so far").

## What is not checked

- `[data-audit-patient-more]` ("More patients match; narrow the search."): it needs more than ten
  patients matching one search on the backend, which the checks do not make.
- `[data-audit-patient-no-id]` (a patient with no ID): the REST API refuses a patient with no
  identifier, so a check cannot make one this way.
- The look against the mockups: the tags' colours, the band's amber, the notice's blue, the side
  panel's place.
- "Reloading the page builds the made-up list afresh from the new load time" beyond scenario
  16's reload (the clock is fixed, so the list is the same).
- `mockedEvents()`, `searchPatients()` and `readPatientRecord()` by themselves (only through the
  page), the backend calls they make, and that the mock is imported by no screen.
- The module's own rules 2 to 4 (only `src/data/` calls the backend, only with `GET`; no executed
  strings; nothing written; mocked and backend events never in one list beyond what the scenarios
  show) are left to the foundation's contract checks, and `package.json`, `routes.json` and the
  site settings file are assumed as the spec states them.
- The module's `test-backend/set-up.mjs` itself: the checks make the made-up user themselves when
  it is missing.
