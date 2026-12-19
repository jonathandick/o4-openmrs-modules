# Checks for the oncology status page

Written from `../specs/oncology-status.md` (main at `d37a391`): its rules E1 to E4, S1 to S5, L1
and L2, D1 to D3, T1 to T8, P1 to P3 and F1 to F6, its 19 scenarios and check plan, "The interface
a checks session needs" and "Test set-up". The module's code was not read: it was being built on
another branch at the same time. The layout and the helpers follow the medication administration
record's checks (`../../medication-administration-record/checks/`), copied and changed; nothing is
imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** none existed when they were written. Every file type-checks
(TypeScript, strict, with `noUncheckedIndexedAccess`) and Playwright lists all 24 browser tests.
The pure tests were run once against a throwaway implementation written in a scratch folder from
the spec, only to see that their own expectations agree with each other (207 of 207), and against
35 wrong variants of it (a grace of 4 days, an edge of T7, L1 or L2 excluded or included, L1
applied to In follow-up, L2 counted from the enrolment when there is a contact, the Died date
taken from the state over the death date, the next cycle shown while Died, a deferral with no new
date used, cycles counted from the plan's time instead of its day, ties broken the wrong way, an
incomplete plan counted, a state not among the five or in the future counted, a completed date
of today read as active, an ECOG of 6 or 2.5 counted, Record a cycle offered for In follow-up,
Set plan offered while Died, a past day saved at 00:00, each limit of F3 to F6 moved by one, and so
on), each of which some test failed; that is not a run against the module, and not a
planted-fault proof. The browser scenarios have not been run at all: no site with the module, and
no test backend, was at hand.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/enrolment.ts`, `status.ts`, `treatment.ts`, `performance.ts` and `forms.ts`; the shapes given to them (the spec's `types.ts`); the scenarios' records as plain values | – |
| `clinical/enrolment.test.mts` | `currentEnrolment` (E1 to E3): none; the latest date enrolled; two open; the same date (list order); completed in the future, today, before; `recordedState` (S1, S2): the latest start, a state starting today and after today, two states on one day (open first, then the later end, then list order), scenario 16's Died, a state not among the five | 21 |
| `clinical/treatment.test.mts` | `GRACE_DAYS`; `currentDiagnosis` (D1 to D3); `currentPlan` (T1): ties, seven kinds of incomplete plan; `dueState` (T7) on every edge, across a year end and a leap day; `course` (T2 to T7): scenarios 5 to 13 whole, another answer ignored, cycles before the plan day, the plan day itself, ties, more given than planned, deferrals before cycle 1, with no new date, two after the last given, one on the last given day | 55 |
| `clinical/performance.test.mts` | `ECOG_GRADES` line by line (P1); `latestEcog` (P2): scenarios 6 and 7, ties, grades 0 and 5, values 6, 2.5 and −1 ignored | 16 |
| `clinical/status.test.mts` | `LOST_TO_FOLLOW_UP`; `patientStatus` (S3 to S5, L1, L2): each recorded status, none, scenarios 13 to 17, the edges of L1 (28, 29) and L2 (180, 181; from the enrolment with no contact), L1 before L2, Died before both; `showNext` (T8) | 37 |
| `clinical/forms.test.mts` | `offers` (F1) for scenarios 3, 5, 7, 11, 13, 15, 16 and 17 and each recorded status; `recordTime` (F2); `diagnosisRefusals`, `planRefusals`, `cycleRefusals`, `statusRefusals` (F3 to F6): each refusal and each limit, scenarios 4, 5, 10, 12 and 15 | 78 |
| `browser/support.ts` | Site, backend, made-up patients and clinician, enrolments and records made through REST, reading back what was saved, voiding what was made, clock, page steps | – |
| `browser/1-page.scenario.ts` | Scenarios 1, 2, 3, 7, 8 (two), 9, 11, 13, 14 (two), 17 | 12 |
| `browser/2-forms.scenario.ts` | Scenarios 4, 5, 6, 10, 12, 15, 16 | 7 |
| `browser/3-settings-failures-panel.scenario.ts` | Scenarios 18 (three), 19 (two) | 5 |

Pure tests: 207. Browser tests: 24, covering all 19 scenarios.

## Running them

```sh
# The pure functions (seconds). ONC_MODULE_DIR is the module's folder, by default this one.
node --test oncology-status/checks/clinical/*.test.mts

# The browser scenarios: a site built with the module on port 4300 with the module's
# test-backend/site-settings.json, against the foundation's Docker test backend after
# `node oncology-status/test-backend/set-up.mjs`. Run from the repository root.
ln -sfn <foundation>/node_modules oncology-status/checks/node_modules
oncology-status/checks/node_modules/.bin/playwright test -c oncology-status/checks/browser/playwright.config.ts

# Type-checking only (needs node_modules here with @playwright/test and @types/node).
tsc -p oncology-status/checks
```

The pure tests import the module's `.ts` files with Node's own type stripping (Node 22.18 or
later): the clinical files must import each other with their `.ts` extension and use no TypeScript
that needs compiling (no `enum`, no `namespace`). They are written for Node's own test runner, as
the other modules' checks are, so `check:module` (which runs `*.test.*` with Vitest and does not
look at `.mts`) does not run them; see the repository README, "What does not work yet". The
browser scenarios log in through O3's login screens themselves, at "Outpatient Clinic", and are
written for the site served on port 4300, not for the one `check:module` serves.

`ONC_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `O4_BACKEND_URL` (else
`OPENMRS_URL`, default `http://localhost:8080/openmrs`), `O4_BACKEND_USER`, `O4_BACKEND_PASSWORD`
and `ONC_SETTINGS` may be set. The settings are read from `ONC_SETTINGS`, else from the module's
`test-backend/site-settings.json` found upwards from the folder run in, else from the ids the spec
fixes ("The concept for every setting").

Each scenario makes its own made-up patient (given name `Madeup`, family name `Oncheck` and six
random letters, female, born 14 Mar 1968) and, where the scenario says "a record", a made-up
clinician: a patient `Madeup Oncclinician…` made a provider. Afterwards it voids the patients'
encounters, then the enrolments, then the patients, and retires the provider. The patient is
enrolled through the REST API on 1 Oct 2026 with the state On treatment from that day unless the
scenario says otherwise. A record made through the REST API is one encounter at "Outpatient
Clinic", by the clinician under `encounterRoleUuid`, with the observations the spec says the module
saves, each dated as the encounter: a plan record at 09:00 on its day, a cycle record and a Vitals
encounter at 10:00. Every free text is plainly made up ("Made-up: patient travelling"). "Now" is
the browser's clock, fixed at 10:00 on Friday 18 Dec 2026 in the zone Africa/Nairobi. Scenario 18
serves the site's settings files (any `*config.json` or `*settings.json` holding the module's
settings) with one setting changed; scenario 19 answers the encounter `POST` with HTTP 400 in the
browser.

## The interface the checks expect

All from the spec's "The interface a checks session needs"; a builder must match these names.

- **Pure functions** in `src/clinical/`: `enrolment.ts` (`currentEnrolment`, `recordedState`),
  `treatment.ts` (`GRACE_DAYS`, `currentDiagnosis`, `currentPlan`, `course`, `dueState`),
  `performance.ts` (`ECOG_GRADES`, `latestEcog`), `status.ts` (`LOST_TO_FOLLOW_UP`,
  `patientStatus`, `showNext`), `forms.ts` (`offers`, `recordTime`, `diagnosisRefusals`,
  `planRefusals`, `cycleRefusals`, `statusRefusals`), with the shapes the spec gives
  (`ProgrammeState`, `Enrolment`, `DiagnosisRecord`, `PlanRecord`, `CycleRecord`, `EcogRecord`,
  `Next`, `Course`, `Refusal`; written out in `clinical/module.mts`).
- **The address** `/openmrs/spa/patient/<id>/chart/oncology-status`; the left-menu link
  "Oncology status".
- **On the page:** `[data-onc]` with `data-state`; `[data-onc-missing-setting="<name>"]`;
  `[data-onc-not-enrolled]`; `[data-onc-completed]` (`data-date`); `[data-onc-status]`
  (`data-status`, `data-since`, `data-worked-out`, `data-days`, `data-recorded`, `data-enrolled`);
  `[data-onc-diagnosis]` (`data-diagnosis`, `data-diagnosed`, `data-stage`); `[data-onc-plan]`
  (`data-name`, `data-intent`, `data-cycles`, `data-length`, `data-day`); `[data-onc-course]`
  (`data-given`, `data-planned`, `data-last`, `data-complete`); `[data-onc-next]`
  (`data-number`, `data-due`, `data-due-state`, `data-days-late`, `data-deferred`);
  `tr[data-onc-cycle]` (`data-number`, `data-day`, `data-outcome`, `data-reason`,
  `data-new-date`, `data-ecog`, `data-by`); `[data-onc-ecog]` (`data-grade`, `data-date`);
  `[data-onc-action="diagnosis|plan|cycle|status"]`.
- **In the side panel:** `[data-onc-form="diagnosis|plan|cycle|status"]`;
  `[data-onc-field="<name>"]` for `diagnosis`, `diagnosed`, `stage`, `note`, `name`, `intent`,
  `cycles`, `length`, `date`, `outcome`, `ecog`, `reason`, `newDate`, `status`;
  `[data-onc-field-error="<name>"]` with `data-reason`; `[data-onc-replaces]`;
  `[data-onc-cycle-number]`; `[data-onc-recorded-by]`; `[data-onc-no-provider]`;
  `[data-onc-save]`, `[data-onc-cancel]`, `[data-onc-save-failed]`.

## Shapes the checks fix

- `GRACE_DAYS` may be the line `{ rule: 'T7', days: 3 }` itself or a list holding that one line.
- `offers`' `recorded` is handed in as the recorded status, `Status | null`, as `showNext` takes it
  (the interface names the argument without a type).
- Refusals are compared without their order, and at most one per field (below, 4).
- A choice field is chosen by the value the spec names (`curative`, `deferred`, `II`, `followUp`,
  `1`, a concept id): an `input` with that `value` (its `label` clicked when it has one), else an
  element with `data-value`, else an `option` of a `select`, else, in a list box, the item whose
  words are the value's ("Malignant neoplasm of cervix uteri", "Stage II" or "II", "Curative",
  "Deferred", "Other", "Neutropaenia", "In follow-up", "Died", an ECOG item starting with its
  grade). What a field offers is read the same way; a list box is opened to read it.
- A date is typed in the form its input shows: `YYYY-MM-DD` for a native date input, else by its
  placeholder, else by the form of the date it starts with (today), else `dd/mm/yyyy`. A date
  field that starts as today is read as `2026-12-18`, `18/12/2026` or `12/18/2026`.
- After Save the side panel closes and the page reads the backend again (`data-state` `ready`).
- Attributes the spec gives as "empty" are present and `""`.
- Words on the page are matched with any spacing between them (the page may split them across
  elements): "Status not recorded", "Oncology programme, enrolled 1 Oct 2026", "Diagnosis not
  recorded", "No treatment plan", "Performance status not recorded", "not in the oncology
  programme"; "Made-up plan A", "Curative", "6 cycles, every 21 days", "from 18 Dec 2026"; "Cycle 4
  of 6", "last cycle 10 Dec 2026", "Cycle 5 due Thursday 31 Dec 2026", "in 13 days", "Overdue", "4
  days", "Due", "Deferred on 15 Dec 2026: Medications unavailable", "Cycle 3 of 3", "All 3 cycles
  given", "No cycle given yet", "Cycle 1 not yet given"; "ECOG 2", "15 Dec 2026", "3 days ago" and
  the grade's words; "Lost to follow-up", "Worked out, not recorded", "Cycle 3 was due 5 Nov 2026,
  43 days ago", "Recorded: On treatment since 1 Oct 2026", "No visit since 20 Jun 2026, 181 days
  ago", "In follow-up", "since 1 Jun 2026", "Died", "Oncology programme completed on 14 Dec 2026";
  "Malignant neoplasm of cervix uteri", "Stage II", "diagnosed 2 Sep 2026", "Stage not recorded";
  the sentence under the cards' first sentence; in the panels "Cycle 1 of 6", "4 of 6 cycles
  given", "Date of death", "does not mark the patient deceased", "Mark patient deceased", "Super
  User"; "not saved" in the failure line.

## Where the spec was unclear, and the reading chosen

1. **S1's "a state that is none of them is counted as no state"**: read as passed over, so the
   recorded status is the latest of the five (a later state of another kind does not make it
   none).
2. **`patientStatus`'s `since` for a worked-out Lost to follow-up** is not checked (the spec does
   not say what it is), nor the page's `data-since` then.
3. **T6's "the latest deferral later than the last given cycle"** is read in T4's order (time,
   then list order), so a deferral on the same day as the last given cycle, at a later time,
   sets the due date (F5 allows a deferral on that day). Of two deferrals with new dates, the
   later sets it.
4. **One refusal per field.** The panel shows one `[data-onc-field-error]` per field with one
   `data-reason`, so a date before the plan's day, which is also before the last cycle
   (scenario 10's 30 Sep), is refused as `beforePlan` alone: the refusals are read as checked in
   the order F5 lists them, the first that holds. The same order is assumed for the others
   (required, then future, then the rest).
5. **An empty text** (`''`) is missing, as `null` is: a name, a number of cycles, a length, a note.
   A name of spaces is missing (F4 says "blank after trimming"); its length is not checked trimmed.
6. **`Course.complete`** is read as n ≥ N, and `moreThanPlanned` as n > N.
7. **A plan record with no name** (T1 makes it no plan record) is not checked.
8. **"The panel names which and why"** is read as `[data-onc-field-error="<name>"]` shown while
   the answer is so, without pressing Save; in scenario 10 the note's `required` is expected
   though the note was never touched, as the scenario says.
9. **Scenario 2**: between enrolling and voiding, the page is read once as `ready`, so that the
   second "not in the programme" is the void's doing.
10. **Scenario 4's second diagnosis** has no date in the spec: 1 Dec 2026. It is saved with the
    clock at 10:05, so that the two diagnosis records do not share a time and the check does not
    rest on the backend's list order (D1's tie). Its observations are checked as the diagnosis and
    the date alone.
11. **Scenario 6's "with scenario 5's plan"** is not "a record", so the plan is set through the
    page first.
12. **Scenarios 15, 17 and 19** need a plan the spec does not give: a plan record dated 10 Dec
    2026 (6 × 21 days, no cycle given), so that in 15 "the next cycle is not shown and Record a
    cycle is not offered" is a change, in 17 "Record a cycle is not offered" means something, and
    in 19 Record a cycle is offered at all.
13. **Scenario 14**: enrolled on 1 Jan 2026 with In follow-up from 1 Jun 2026 as its first and only
    state; the Vitals encounter has no observation.
14. **Scenario 16**: the Died state is checked to start on 14 Dec; its end date (the backend sets
    one) is not.
15. **Scenarios 13 and 14**: "no new programme state is saved" is read on the enrolment's states.
16. **Scenario 17**: the person is marked dead with `dead`, `deathDate` and a cause (CIEL 5622,
    "Other"), as the spec's own trial did.
17. **Scenario 18**: a setting is made missing in the served settings file: `states.palliativeCare`
    and `concepts.ecog` as `""`, `deferralReasons` as `[]` ("Missing means an empty ..."). The
    patient is enrolled, so that the page would otherwise be ready.
18. **Scenario 19** records a cycle as Given with ECOG 1 for the failed save, and keeps Deferred
    with Neutropaenia across "Vitals & Biometrics", moving through O3's left menu, never by loading
    an address afresh. O3's warning is found by its "Discard changes" button.
19. **The sentence under the cards** (screen item 3) is checked once, in scenario 7, by its first
    sentence.
20. **The clinic's clock** is the browser's zone; the checks use Africa/Nairobi (UTC+3, no summer
    time), so that a time shown in the server's UTC by mistake is caught. Dates sent to the
    backend as `YYYY-MM-DD` (enrolment, state, death) are read back by their first ten characters.

## What I think may be wrong in the spec

- `offers({ active, status, recorded, plan, course })` gives no types; `recorded` could be a
  `Status` or a `ProgrammeState` (reading above).
- `GRACE_DAYS` is "one line", where `LOST_TO_FOLLOW_UP` is "two lines": whether it is a list is
  not said.
- S1's "counted as no state" can be read two ways (1 above).
- `data-since` and `patientStatus`'s `since` are not defined for a worked-out status (2 above).
- T6's "later than the last given cycle" does not say by time or by day, while F5 allows a deferral
  on the last cycle's day (3 above).
- F5 lists `beforePlan` and `beforeLast` without saying which wins when both hold; scenario 10's
  30 Sep holds both and names only `beforePlan` (4 above).
- Scenario 4's second diagnosis has no date, and would be saved at the same "now" as the first, so
  D1's tie would rest on the backend's order of two encounters at one time, which was not tried.
- Scenario 15 speaks of "with a plan" where the scenarios' default has none (12 above).
- F6's status field offers "the four statuses that are not the recorded one": with no recorded
  status there are five; not said, not checked.

## What is not checked

- The look against the mockups, colours, and the exact words beyond those listed above.
- A user with no provider record (`[data-onc-no-provider]`): the test backend's admin has one, and
  the spec did not try a user with none. That Change status needs no provider is not checked
  either.
- "No drug or dose is recorded" in the plan panel (its words are not given).
- A failed read; a clinic far from the server's zone.
- R6's names for a diagnosis or reason that is not on the site's lists (D2's "whether or not it is
  on the site's list").
- The module's own rules 2 to 4 (only `src/data/` calls the backend; no executed strings; never
  changes the person, never voids an observation) beyond what the scenarios read back (16: the
  person not marked dead; 13 and 14: no state saved), left to the foundation's contract checks.
- The test set-up (`test-backend/set-up.mjs`, `site-settings.json`) is assumed as the spec
  describes it, not checked.
