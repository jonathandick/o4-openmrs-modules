# Checks for nutrition follow-up

Written from `../specs/nutrition-followup.md` (main at `52dda10`): its rules G1, K0 to K6, W1 to
W3, E1 to E4, S1 to S3, F1 to F4, D1, D2, M1 and M2, its 20 scenarios, its mockups, "The interface
a checks session needs" and "Test set-up", without reading the module's code (it was being built
on another branch at the same time). The layout and the helpers follow the HIV testing checks
(`../../hiv-testing-services/checks/`), copied and changed; nothing is imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** none existed when they were written. Every file type-checks
(TypeScript, strict, `noUncheckedIndexedAccess`) and Playwright lists all 40 browser tests. The
pure tests were run once against a throwaway implementation written in a scratch folder from the
spec, only to see that their own expectations agree with each other (145 of 145); that is not a
run against the module. The browser scenarios have not been run at all: no site with the module,
and no test backend, was at hand.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/classification.ts`, `growth.ts`, `episodes.ts`, `dates.ts` and `measurements.ts`; the shapes given to them (the spec's); made-up admissions, visits and discharges, and the spec's "standard history" | – |
| `clinical/classification.test.mts` | `ADMISSION_TABLE` has one line per rule K1 to K6, in order, each as the spec's table, only K4 admitting; `classify` for K0 to K6 with the edges 114/115, 124/125 mm, +++ whatever the MUAC, the criteria named, the questions asked; agreeing with the table for every MUAC 70 to 200, every oedema and every pair of answers | 30 |
| `clinical/growth.test.mts` | W1 to one decimal (+0.2, not 0.1999…; none for the admission); W2 for scenarios 9 and 10 and mockups 4 and 8, a half rounded away from zero both ways, none on the admission day; W3 for scenario 10, exact numbers not rounded up, the settings followed, and every weight 1.0 to 30.0 kg against the spec's whole-number sum | 22 |
| `clinical/dates.test.mts` | G1 (scenario 7's four children, the birth day of the month, a birth on the 31st); `addDays` and `daysBetween` across months, a year end, a leap day; `dateRefusal`: each reason of M2 in each form, its edges, "today" handed in, and the order of the checks | 25 |
| `clinical/measurements.test.mts` | M1: each range's edges, `precision`, every one-decimal weight and height and every whole MUAC inside the range accepted | 13 |
| `clinical/episodes.test.mts` | E1 to E4 (the tie order at one date and time, an admission while open, records outside); S1 to S3 (week, next visit, overdue only after the date due, weeks when discharged); F1 to F4 with each edge (scenarios 11 to 14, mockup 6) and the settings followed; no flag once discharged; D1 (scenario 15, the admission counting as one measurement, only the two latest counting, weight not part of it) | 55 |
| `browser/support.ts` | Site, backend, made-up children, admissions, visits and discharges made through REST, reading back what was saved, clock, page steps | – |
| `browser/1-page-and-status.scenario.ts` | Scenarios 1, 2, 19 | 3 |
| `browser/2-admit.scenario.ts` | Scenarios 3, 4, 5 (three cases in one), 6 (three in one), 7 (four), 8, and 10's ration (two) | 12 |
| `browser/3-visits-and-flags.scenario.ts` | Scenarios 9, 10's gain (two), 11 (two), 12 (two), 13 (two), 14 (three) | 12 |
| `browser/4-discharge.scenario.ts` | Scenarios 15 (four), 16, 17 (four), 18 | 10 |
| `browser/5-settings-failures-panel.scenario.ts` | Scenario 20: two settings missing, a failed save, the half-filled side panel | 4 |

Pure tests: 145. Browser tests: 40, covering all 20 scenarios (10 as well, though the spec's check
plan puts it in the pure tests only).

## Running them

```sh
# The pure functions (seconds). NUT_MODULE_DIR is the module's folder, by default this one.
node --test nutrition-followup/checks/clinical/*.test.mts

# The browser scenarios: a site built with the module on port 4300 with the module's
# test-backend/site-settings.json, against the foundation's Docker test backend after
# nutrition-followup/test-backend/set-up.mjs. Run from the repository root.
ln -sfn <foundation>/node_modules nutrition-followup/checks/node_modules
nutrition-followup/checks/node_modules/.bin/playwright test -c nutrition-followup/checks/browser/playwright.config.ts
```

The pure tests are written for Node's own test runner (`node:test`) in `.mts` files, as the other
modules' checks here are. **`check:module` does not run them**: it runs `*.test.*` with Vitest,
which does not look at `.mts` files (the repository README's "What does not work yet"). Run them
by hand as above. They import the module's `.ts` files with Node's own type stripping (Node 22.18
or later): the clinical files must import each other with their `.ts` extension and use no
TypeScript that needs compiling (no `enum`, no `namespace`).

The browser scenarios are written for a site at `NUT_SITE_URL` (default
`http://localhost:4300/openmrs/spa/`), not for the address `check:module` serves; they open full
addresses rather than relative ones. The backend is `O4_BACKEND_URL`, `O4_BACKEND_USER`,
`O4_BACKEND_PASSWORD` (the names `check:module` gives the set-up), else `OPENMRS_URL`,
`OPENMRS_USER`, `OPENMRS_PASSWORD`, else `http://localhost:8080/openmrs` as `admin`/`Admin123`; an
address without `/openmrs` at its end has it added. `NUT_SETTINGS` names the settings file; by
default `nutrition-followup/test-backend/site-settings.json`, found upwards from the folder run in.

Each scenario makes its own made-up child (given name `Amani`, family name `Nutcheck` and six
random letters, born 12 Mar 2025 unless scenario 7 says otherwise) and their records, at
"Outpatient Clinic", through the REST API. A record made this way is one encounter of the
admission, follow-up or discharge type with the observations the spec says the module saves (an
admission with appetite passed and complications No, as only K4 is saved; MUAC in cm, the mm
divided by 10; the oedema grade only with oedema), all dated as the encounter, 10:00 in the
clinic's zone unless the scenario says otherwise. No provider is put on them. "Today" is the
browser's clock, fixed at 09:00 on 18 Dec 2026 (17 Dec in the second half of scenario 13) in the
zone Africa/Nairobi. Scenarios 10 and 20 serve the site's settings file (any `*config.json`
holding the module's settings) with one setting changed; scenario 20 answers the encounter `POST`
with HTTP 400 in the browser.

The backend refuses an encounter dated in the future by its own clock: scenario 16's visit at
08:00 on 18 Dec 2026 and every save "today" need the backend's clock past that hour.

## Shapes the checks fix

- A field's answer is chosen by the value the spec names (`none`, `plus2`, `passed`, `no`,
  `cured` ...): an `input` with that `value` (a radio button; its `label` is clicked when it has
  one), else an element with `data-value` (then `aria-pressed="true"` is read as chosen), else an
  `option` of a `select`. "Cured" not offered is that input, element or option disabled.
- Numbers are typed as a user types them ("7.1", "76.0", "108"); dates as `YYYY-MM-DD` in a
  browser date field, else in the field's placeholder format (dd/mm/yyyy or mm/dd/yyyy).
- A `data-*` attribute the spec calls "signed, one decimal" carries "+" when above zero
  ("+0.2") and "-" or "−" (U+2212) below ("-0.7"). Unsigned numbers (`data-weight`,
  `data-height`, `data-months`) are compared as numbers, so "76" and "76.0" both pass.
- Attributes the spec says may be empty (`data-care`, `data-classification`, `data-weight-change`
  for the admission, `data-kg` and `data-g-per-kg-day` at the admission, the visit panel's three
  until a weight is typed) are present and `""`.
- Space-separated dates (`data-dates`) are compared as a set, in any order.
- After Save the side panel closes and the page reads the backend again.
- A saved coded answer reads back as its concept id; MUAC as cm (10.8 for 108 mm).

## Where the spec was unclear, and the reading chosen

1. **Scenario 5, "appetite Failed: inpatient (K3)".** By the table's own order, K2 ("appetite or
   complications not yet answered") comes before K3, so with complications unanswered the answer
   is K2. The browser check answers complications No as well, which is K3 under either reading;
   the pure tests check K3 only with both answered and do not decide "failed, complications
   unanswered".
2. **Oedema +++ with no MUAC yet.** K0 is read first, so it is K0 (checked).
3. **`ask` and `criteria`.** `ask` holds both questions for K2, K3 and K4 (the panel asks both
   whenever the SAM criteria apply and the oedema is not +++), in any order; empty for K0, K1, K5,
   K6. `criteria` is empty for K5 and K6; not checked for K0.
4. **"The panel says which" field is unanswered.** Read as: while a required field shown is empty
   and the rest are answered, `[data-nut-field-error="<name>"]` with `data-reason="required"` is
   there, without pressing Save (which is off). Checked for the sachets in scenario 3.
5. **The sachets field for a child not admitted.** Mockup 3 does not draw it; scenarios 5 and 6
   do not fill it. Save is off there whatever it holds.
6. **"Before the latest discharge"** is read strictly: an admission on the discharge's day is
   accepted. **A visit or a discharge** is not refused for the age or the birth date (M2 names
   those for an admission only). **The age** is on the date of admission, not today.
7. **`slowResponse.weeks`** (`data-weeks`): whether it is `nonResponseWeeks` or the whole weeks
   since admission is not said. Checked only at 112 days with the default 16, where both give 16.
8. **The order of two dates** (`weightLoss.dates`, `curedCriteria(...).dates`, `data-dates`) is
   not said; compared in any order.
9. **`[data-nut-gain]`** is the gain at the latest measurement (mockup 4: "over 21 days", to the
   11 Dec visit, not to today).
10. **W2's rounding** is checked with values exact in binary (a half such as 1.25 and -1.25), so
    that a floating-point error in the subtraction cannot decide it; "half away from zero" is
    checked on both sides.
11. **Scenario 10 in the browser.** The check plan puts it in the pure tests; it is also checked
    through the Admit panel's ration hint and the page's gain line, so each numbered scenario has a
    browser test.
12. **Scenarios 13 and 14 in the browser.** The browser's clock can be set, so 13's edge (17 Dec)
    runs there too; 14's edges are by the admission date.
13. **Scenario 17's date check** is done on the Defaulted case (saved on 11 Dec); Transferred,
    Non-responder and Died are each saved today on a child of their own. The status line's words
    are checked only for "cured" and "defaulted", the two the spec writes out.
14. **Scenario 20's half-filled panel** moves by the chart's left menu inside the app ("Vitals &
    Biometrics", matched in any case, then "Nutrition"), never by loading an address afresh; O3's
    warning is found by its "Discard changes" button, as the Labour Care checks find it.
15. **An admission's saved height** is compared as the number 76 (76.0 reads back as 76).

## What I think may be wrong in the spec

- Scenario 5's "MUAC 108 mm, oedema None, appetite Failed: inpatient (K3)" against the table's
  order, which gives K2 while complications are unanswered (1 above). Either K3 should come before
  K2 for a failed appetite, or the scenario should answer complications too.
- The check plan names scenarios 1 to 9 and 11 to 20 for the browser; scenario 10 is only pure in
  it. Not wrong, but a builder's `check:module` run will show no browser test for 10 unless these
  checks are used.

## What is not checked

- The look against the mockups, colours (a loss "in red", flags red or amber), and the words of
  notices beyond what is named above.
- The encounter's location, provider and role, that it has no visit, and that a past date is saved
  at 12:00: the spec says so, no scenario does. Scenario 16 checks only that the discharge sorts
  after the 08:00 visit.
- That the date fields start as today (only that the form saves today when left alone).
- A failed read; more than 100 encounters of one type; time zones far from the server's.
- The module's own rules 2 to 4 (only `src/data/` calls the backend; no executed strings; no
  changed or voided observation) are left to the foundation's contract checks.
- The test set-up (`test-backend/set-up.mjs`) is assumed as the spec describes it, not checked;
  the browser scenarios need its settings file to exist.
