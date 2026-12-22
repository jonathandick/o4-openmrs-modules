# Checks for HIV testing

Written from `../specs/hiv-testing-services.md` (main at `9c88dc0`): its rules A0 to A6 and S1 to
S8, its date checks, its 18 scenarios, "The interface a checks session needs" and "Test set-up",
without reading the module's code (it was being built on another branch at the same time). The
layout and the helpers follow the HIV care panel's checks (`../../hiv-care-panel/checks/`), copied
and changed; nothing is imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** none existed when they were written. Every file type-checks
(TypeScript, strict) and Playwright lists all 29 browser tests. The pure tests were run once
against a throwaway implementation written in a scratch folder from the spec, only to see that
their own expectations agree with each other (70 of 70); that is not a run against the module. The
browser scenarios have not been run at all: no site with the module, and no test backend, was at
hand.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/algorithm.ts`, `status.ts` and `dates.ts`; the shapes given to them (the spec's); made-up tests, linkage answers and CIEL ids | – |
| `clinical/algorithm.test.mts` | `ALGORITHM_TABLE` has one line per rule A0 to A6, each as the spec's table; `finalResult` for every pair of results, agreeing with the table; a confirmatory value ignored unless the screening is reactive; only A1, A3, A4 give a result | 19 |
| `clinical/dates.test.mts` | `addMonths` clamped to the month's end (31 Aug + 6 = 28 Feb 2027, leap years); `addDays` (18 Dec + 14 = 1 Jan 2027); `dateRefusal`: future, before birth, before the test, the birth date and the test date accepted, the order of the checks, "today" handed in | 15 |
| `clinical/status.test.mts` | S1 to S8: never tested; negative and inconclusive with the retest date and "due" on and after it (scenario 13's edge); the latest decides, by date and time and S7's tie order; positive stays, dated by the earliest; `positiveTestId` the latest positive; conflicting names the earliest later test; linked by a recorded Yes (earliest date) or else by any enrolment, active or ended; a No does not count against an enrolment; the newest answer of a test counts | 36 |
| `browser/support.ts` | Site, backend, made-up clients, tests (encounters with their observations) and enrolments made through REST, reading back what was saved, clock, page steps | – |
| `browser/1-page-and-status.scenario.ts` | Scenarios 1, 2, 12 (three cases), 13 (two), 14 (two), 15 | 10 |
| `browser/2-recording.scenario.ts` | Scenarios 3 to 7, 8 (two), 9 (five), 10 | 13 |
| `browser/3-linkage.scenario.ts` | Scenario 11, and 11b: Record linkage with No and a reason | 2 |
| `browser/4-settings-failures-panel.scenario.ts` | Scenarios 16 (two), 17, 18 | 4 |

Pure tests: 70. Browser tests: 29, covering all 18 scenarios.

## Running them

```sh
# The pure functions (seconds). HTS_MODULE_DIR is the module's folder, by default this one.
node --test hiv-testing-services/checks/clinical/*.test.mts

# The browser scenarios: a site built with the module on port 4300, against the foundation's
# Docker test backend after hiv-testing-services/test-backend/set-up.mjs. Run from the repository root.
ln -sfn <foundation>/node_modules hiv-testing-services/checks/node_modules
hiv-testing-services/checks/node_modules/.bin/playwright test -c hiv-testing-services/checks/browser/playwright.config.ts
```

The pure tests import the module's `.ts` files with Node's own type stripping (Node 22.18 or
later): the clinical files must import each other with their `.ts` extension and use no TypeScript
that needs compiling (no `enum`, no `namespace`).

`HTS_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `OPENMRS_URL` (default
`http://localhost:8080/openmrs`), `OPENMRS_USER`, `OPENMRS_PASSWORD` and `HTS_SETTINGS` (default
`hiv-testing-services/test-backend/site-settings.json`, found upwards from the folder run in) may
be set. Each scenario makes its own made-up client (family name `Htscheck` and six random letters,
born 1 Jun 1995) and their tests and enrolments, at "Outpatient Clinic", through the REST API. A
test made this way is one encounter of `encounterTypeUuid` with the observations the spec says the
module saves, all dated as the encounter, 10:00 in the clinic's zone unless the scenario says
otherwise. "Today" is the browser's clock, fixed at 09:00 on 18 Dec 2026 (17 Dec in the first half
of scenario 13) in the zone Africa/Nairobi. Scenarios 12, 13 and 16 serve the site's settings file
(any `*config.json` holding the module's settings) with one setting changed; scenario 17 answers
the encounter `POST` with HTTP 400 in the browser.

## Shapes the checks fix

- A field's answer is chosen by the value the spec names (`yes`, `reactive`, `notKnown`, ...): an
  `input` with that `value` (a radio button; its `label` is clicked when it has one), else an
  element with `data-value` (then `aria-pressed="true"` is read as chosen), else an `option` of a
  `select`. The testing point and the reason not linked are chosen by concept id in a `select`, by
  a radio button with that value, or else by their words in a list box.
- Dates are typed as a user would: `YYYY-MM-DD` in a browser date field, else the field's
  placeholder format (dd/mm/yyyy or mm/dd/yyyy).
- A saved Boolean reads back as `true`/`false` or as a concept named "True"/"False" (the spec's
  finding); a saved date as `YYYY-MM-DD` or as that day in the clinic's zone.
- After Save the side panel closes and the page reads the backend again.
- A test row shows its time as `HH:MM` (24 hours) and its date as "18 Dec 2026".
- `[data-hts-final-result]` keeps `data-next=""` and `data-value=""` (present, empty) when there is
  nothing to say.

## Where the spec was unclear, and the reading chosen

1. **`ALGORITHM_TABLE` where the confirmatory test is not asked (A0, A1, A5).** The interface says
   `confirmatory` is `'any'` there, but its own example line for A1 says `confirmatory: null`. The
   check takes either for those three lines; A2's `null` ("not yet chosen") is checked exactly.
2. **Scenario 6, "Changing it to Reactive turns Save on".** A positive result brings "Result given"
   and "Linked to HIV care?", both required, so Save cannot be on at once. The check answers them
   (Yes, Not yet known) and then expects Save on.
3. **When "the panel says which" field is missing.** Read as: while a required question shown is
   unanswered and the rest are answered, `[data-hts-field-error="<name>"]` with `data-reason="required"`
   is there (without pressing Save, which is off).
4. **Scenario 9, "with testing point, tested before, or result given left unanswered".** Read as
   each on its own: one test per question, each with a new client, the rest answered for a
   negative test.
5. **The reason not linked when several positive tests have a No.** Not settled by S5 or S8; the
   checks give only one positive test when a reason is checked. Across tests the pure tests take,
   per test, its newest answer (S8), then "linked" if any test's newest answer is Yes (S5).
6. **"has, or had" in S5.** An enrolment that began before the positive test still links (checked).
7. **Scenario 13 in the browser.** The browser's clock can be set, so it is run there as well as in
   the pure tests.
8. **The status line's words.** Checked as parts: "HIV positive on <date>" and "Not yet linked to
   HIV care" when not linked; "Linked to HIV care on <date>" or "Enrolled in HIV care on <date>"
   when linked; the negative and inconclusive lines in full (scenarios 3 and 5); "Retest due since
   <date>" for an inconclusive test due (scenario 14), as the page description gives it.
9. **The enrolment line** is checked only while an enrolment is active (`[data-hts-enrolment]`
   absent when ended), with the programme's name as the spec writes it, "HIV Care and Treatment".
10. **Scenario 11's reason** is checked by the name the test backend gives CIEL 127750, read from
    the backend, not by the spec's words.
11. **11b**, Record linkage answered No with a reason, is not a numbered scenario; it follows the
    spec's description of the panel ("with the date or the reason as in 5"): no date asked, the
    status stays "not linked" with the new reason, "Record linkage" still offered.
12. **`dateRefusal`'s `birthDate`** is taken as always given (the chart's patient has one).
13. **Scenario 18** is done by O3's left menu inside the app ("Vitals & Biometrics", then "HIV
    testing"), never by loading an address afresh; O3's warning is found by its "Discard changes"
    button, as the Labour Care checks find it.

## What I think may be wrong in the spec

- The A1 example line (`confirmatory: null`) against the rule that a test not asked is `'any'` (1
  above).
- Scenario 6's "Changing it to Reactive turns Save on", against item 5 of "What the user sees",
  which makes "Result given" and "Linked to HIV care?" required after a positive result (2 above).
- Which reason not linked the status names when more than one positive test has a No is not said
  (5 above).
- "Checks set aside" is an empty heading.

## What is not checked

- The look against the mockups, colours, and the exact words of notices beyond what is named above.
- The encounter's location, provider and role, that it has no visit, and that the date of a past
  test is saved at 12:00: the spec says so, no scenario does.
- That the side panel survives moving around the chart beyond scenario 18, and that the chart warns
  on leaving it.
- A failed read; the "Open HIV care" link's target page itself; time zones far from the server's.
- The module's own rules 2 to 4 (only `src/data/` calls the backend; no executed strings; no
  changed or voided observation) are left to the foundation's contract checks.
- The test set-up (`hiv-testing-services/test-backend/`) is assumed as the spec describes it, not
  checked.
