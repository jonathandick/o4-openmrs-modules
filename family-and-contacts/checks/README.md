# Checks for family and contacts

Written from `../specs/family-and-contacts.md` (main at `ee1dafb`): its rules K1 to K5, A1 to A4,
I1, R1, X1 to X4 (the table `ELIGIBILITY`), T0 to T6 and F1 to F6, its 19 scenarios and check
plan, "The interface a checks session needs" and "Test set-up", without reading the module's code
(it was being built on another branch at the same time). The layout and the helpers follow the
mental health checks (`../../mental-health-followup/checks/`), copied and changed; nothing is
imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** none existed when they were written. Every file type-checks
(TypeScript, strict) and Playwright lists all 23 browser tests. The pure tests were run once
against a throwaway implementation written in a scratch folder from the spec, only to see that
their own expectations agree with each other (129 of 129), and against 20 wrong variants of it
(an end date today read as current, the age of 15 counted as a child, the tie order reversed, a
result after today counted, a month's last day not clamped, and so on), each of which some test
failed; that is not a run against the module, and not a planted-fault proof. The browser scenarios
have not been run at all: no site with the module, and no test backend, was at hand.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/contacts.ts`, `age.ts`, `testing.ts`, `forms.ts` and `dates.ts`; the shapes given to them (the spec's); made-up people, relationship types and results | – |
| `clinical/contacts.test.mts` | `listContacts`: the contact and its label on either side (K1, K3), listed types and `others` with one label per relationship left out (K2), an end date before, on and after today and none (K4), the order of current rows by name without regard to case then by label, a person with two rows, ended rows newest first then by name (K5); `contactRole` for each role and with the types handed in (R1) | 29 |
| `clinical/age.test.mts` | `ageOn`: 39 y, a birthday today, 15 that day, 12 and 11 months, 7 and 6 months, 0 mo, born 29 Feb, estimated, unknown (A1 to A3); `birthdateFromAge`: 10, 0, 120, 29 Feb today, 121, −1, 2.5 and not a number (A4), and agreeing with `ageOn` | 22 |
| `clinical/testing.test.mts` | `ELIGIBILITY` as the spec's seven lines, and `countedForTesting` agreeing with it; `inHivCare` with a completion today and tomorrow, a start today and tomorrow, the earliest enrolment in care (I1); `countedForTesting` with the patient 0, 12, 14, 15, 36 and unknown, dead, ended (X1 to X4); `testingStatus` for every status, scenarios 8 to 10, the 6-month edge, a result after today, an answer not among the three, the tie order, a later time on the same day (T1 to T6) | 49 |
| `clinical/forms.test.mts` | `relationshipOptions`: the test site's seven choices in order, sides, a type with two equal labels offered once (F1); `alreadyListed`: same person, type and side only (F2) | 11 |
| `clinical/dates.test.mts` | `addMonths` clamped to the month's end (leap years too), `addDays` across months and years; `dateRefusal`: future, before the start, the start itself, no start, the order of the checks, "today" handed in (F4 to F6) | 18 |
| `browser/support.ts` | Site, backend, made-up patients and persons, relationships, results and enrolments made through REST, reading back what was saved, voiding what was made, clock, page steps | – |
| `browser/1-list.scenario.ts` | Scenarios 1 to 6 | 6 |
| `browser/2-testing.scenario.ts` | Scenarios 7, 8, 9 (two), 10, 11 | 6 |
| `browser/3-add-end.scenario.ts` | Scenarios 12 to 16 | 5 |
| `browser/4-settings-failures-panel.scenario.ts` | Scenarios 17 (three), 18 (two), 19 | 6 |

Pure tests: 129. Browser tests: 23, covering all 19 scenarios.

## Running them

```sh
# The pure functions (seconds). FC_MODULE_DIR is the module's folder, by default this one.
node --test family-and-contacts/checks/clinical/*.test.mts

# The browser scenarios: a site built with the module on port 4300 with the module's
# test-backend/site-settings.json, against the foundation's Docker test backend after
# `node family-and-contacts/test-backend/set-up.mjs`. Run from the repository root.
ln -sfn <foundation>/node_modules family-and-contacts/checks/node_modules
family-and-contacts/checks/node_modules/.bin/playwright test -c family-and-contacts/checks/browser/playwright.config.ts
```

The pure tests import the module's `.ts` files with Node's own type stripping (Node 22.18 or
later): the clinical files must import each other with their `.ts` extension and use no TypeScript
that needs compiling (no `enum`, no `namespace`). They are written for Node's own test runner, as
the other modules' checks are, so `check:module` (which runs `*.test.*` with Vitest and does not
look at `.mts`) does not run them; see the repository README, "What does not work yet". The
browser scenarios log in through O3's login screens themselves and are written for the site served
on port 4300, not for the one `check:module` serves.

`FC_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `O4_BACKEND_URL` (else
`OPENMRS_URL`, default `http://localhost:8080/openmrs`), `O4_BACKEND_USER`, `O4_BACKEND_PASSWORD`
and `FC_SETTINGS` may be set. The settings are read from `FC_SETTINGS`, else from the module's
`test-backend/site-settings.json` found upwards from the folder run in, else from the ids the spec
fixes ("The concept for every setting"). Each scenario makes its own made-up patient (given name
`Demo`, family name `Fc`, a word and six random letters, female, born 15 Mar 1990 unless the
scenario says otherwise) and its contacts the same way, with an "OpenMRS ID" for those who are
patients; relationships, results (observations of the result question on the contact, at 10:00 in
the clinic's zone, no encounter) and enrolments in the site's programme through the REST API. It
voids them afterwards: every relationship of the people it made, any person the module made on the
other side of one (only a made-up `Fc…` family name), the results, the enrolments, then the
patients and persons. "Today" is the browser's clock, fixed at 09:00 on 19 Dec 2026 in the zone
Africa/Nairobi. Scenario 17 serves the site's settings files (any `*config.json` or
`*settings.json` holding the module's settings) with one setting changed; scenario 18 answers the
relationship `POST` with HTTP 500 in the browser.

## The interface the checks expect

All from the spec's "The interface a checks session needs"; a builder must match these names.

- **Pure functions** in `src/clinical/`: `contacts.ts` (`listContacts`, `contactRole`, the types
  `PersonIn`, `RelationshipIn`, `Contact`), `age.ts` (`ageOn`, `birthdateFromAge`), `testing.ts`
  (`ELIGIBILITY` with lines `{ rule, role, patientUnder15, counted }`, `inHivCare`,
  `countedForTesting`, `testingStatus`), `forms.ts` (`relationshipOptions`, `alreadyListed`),
  `dates.ts` (`addMonths`, `addDays`, `dateRefusal`), with the shapes the spec gives (written out
  in `clinical/module.mts`).
- **The address** `/openmrs/spa/patient/<id>/chart/family-and-contacts`; the left-menu link
  "Family & contacts".
- **On the page:** `[data-fc]` with `data-state`; `[data-fc-missing-setting="<name>"]`;
  `[data-fc-testing]` with `data-in-care-since`, `data-counted`, `data-due`;
  `[data-fc-testing-off]`; `table[data-fc-contacts]` with `tr[data-fc-contact]` (`data-relationship`,
  `data-person`, `data-type`, `data-side`, `data-label`, `data-age-value`, `data-age-unit`,
  `data-age-estimated`, `data-dead`, `data-sex`, `data-patient`, `data-identifier`, `data-start`,
  and in care `data-counted`, `data-status`, `data-result-date`, `data-in-care-since`,
  `data-due-from`, `data-due`) each holding `[data-fc-end-action]`, or `[data-fc-contacts-empty]`;
  `table[data-fc-ended]` with `tr[data-fc-ended-contact]` (the same without the testing ones, and
  `data-end`); `[data-fc-others]` with `data-count`; `[data-fc-add]`.
- **In the side panels:** `[data-fc-add-form]` with `data-mode`; `[data-fc-mode="registered"]`,
  `[data-fc-mode="notRegistered"]`; `[data-fc-field="<name>"]` for `search`, `relationship`,
  `since`, `givenName`, `familyName`, `sex`, `birthMode`, `birthdate`, `ageYears`; `[data-fc-result]`
  (`data-person`, `data-listed`, `data-selected`); `[data-fc-search-short]`;
  `[data-fc-estimated-birthdate]` (`data-value`); `[data-fc-save]`, `[data-fc-cancel]`;
  `[data-fc-end-form]` (`data-relationship`) with the field `endDate` and `[data-fc-end-save]`;
  `[data-fc-field-error="<name>"]` with `data-reason`; `[data-fc-save-failed]`.
- **The set-up** the spec describes: the relationship type "Partner"
  (`5e3c8f1a-2b7d-4f60-9c1e-8a4d3b2f6c07`) and CIEL 159427 on the test backend, and the settings of
  its `test-backend/site-settings.json`.

## Shapes the checks fix

- A field's value is chosen by the value the spec names (`F`, `age`, `<type id>:A`): a radio
  button with that `value` (its `label` is clicked when it has one), else an element with
  `data-value`, else an option of a `select`, else, in a list box, the option with the label the
  spec shows ("Parent", "Female", "Age").
- Dates are typed as a user would: `YYYY-MM-DD` in a browser date field, else the field's
  placeholder format (dd/mm/yyyy or mm/dd/yyyy). A date is cleared by emptying its input. The search,
  names and age are typed into the field's input.
- A search result is chosen by clicking `[data-fc-result]`.
- After Save (and "End relationship") the side panel closes and the page reads the backend again.
- Dates are shown as "19 Dec 2026". Spaces around "·" are not counted.
- Attributes the spec gives as "empty" are present and `""` (`data-identifier`, `data-start`,
  `data-age-value`, `data-age-unit`, `data-result-date`, `data-in-care-since`, `data-due-from`,
  `data-listed`). Attributes given "only when the patient is in HIV care" (`data-counted` and the
  rest) are absent when not, and `data-status` is absent on a contact not counted.
- A saved date reads back as `YYYY-MM-DD`, or as that day in the clinic's zone.

## Where the spec was unclear, and the reading chosen

1. **`others`** in `listContacts` is read as one label per relationship left out (two Doctor
   relationships give `['Doctor', 'Doctor']`), compared in any order. Whether an *ended*
   relationship of an unlisted type belongs in `others` is not said; no check has one.
2. **The age of someone born on 29 February** on 28 February of a year without one is not said;
   the checks look only at 27 Feb and 1 Mar. In `birthdateFromAge`, "29 February becomes 28
   February" is checked only where the year reached has no 29 February.
3. **`countedForTesting` for a patient under a year:** the patient's age in years is read as `0`
   (counted as under 15). The interface does not say what the page hands in for an age shown in
   months.
4. **`testingStatus` for a positive contact with an enrolment:** `inCareSince` is read as the
   earliest enrolment's start even when a Positive result dates the status (scenario 8's partner E:
   `resultDate` 2024-01-10, `inCareSince` 2024-02-01), so that the page can say "In HIV care". With
   no enrolment it is `null`. For every other status it is `null`.
5. **A result dated today** counts at any time of the day: "dated on or before today" is read on
   the date, not the time.
6. **`ageOn` with `estimated`:** the result's `estimated` is the flag handed in, for months too.
7. **Scenario 3's sibling** is a made-up patient born 2 Jun 1993 (33 y), as person A; the
   scenario leaves the sibling's details open.
8. **Scenario 5's line:** the spec writes "1 other relationship of this patient (Doctor) not listed
   here", mockup 2 "… (Doctor) is not listed here". Both are accepted.
9. **Scenario 6's dead contact** is a made-up person (not a patient) as person A of Parent/Child,
   marked dead with a death date in 2024 (and a cause of death only if the backend asks for one).
10. **Scenario 8:** the contacts' ages and start dates not given are taken from mockup 2; G is given
    a Negative result so that "no request for G's results" means something. The check that F's
    results and enrolments are not read is made on the browser's requests (`/obs?` or
    `/programenrollment?` with `patient=<F>`), and the same for B (not a patient) and G (ended).
11. **Scenario 9:** "1 contact due for an HIV test", singular, and "No contact due for an HIV test"
    with none, as the spec's item 1 writes them.
12. **Scenario 10:** the result dated 1 Jan 2027 is a *Positive* one (the scenario does not say
    which), so that ignoring it is seen; the "Unknown" result is CIEL 1067.
13. **Scenario 11:** the parent has no result (never tested, due) and the sibling a Negative on 1 Mar
    2026; the aunt is person A of Aunt/Uncle.
14. **Scenario 12:** the contact is given the patient's own made-up family name, so that the search
    by it would find the patient too; "lists nothing" with one character is read as no
    `[data-fc-result]` and `[data-fc-search-short]` shown.
15. **Scenario 13:** the second relationship is "Other" with the contact as person A (`<Other>:A`),
    which F1 offers whatever the type's labels are.
16. **Scenario 15:** "the panel says which" is read as `[data-fc-field-error]` shown while the
    answer is missing or refused, without pressing Save (which is off). A missing sex and a missing
    relationship are checked before they are chosen; the family name by emptying it. Each refusal
    is undone before the next.
17. **Scenario 16:** the second, "no start date" relationship is a second partner; "1 Jan 2000 is
    accepted" is checked as no field error and "End relationship" on, without saving. An empty
    *Ended on* is checked as `required` (F6), which the scenario does not list.
18. **Scenario 17:** a setting is made missing in the served settings file: `partnerRelationshipTypes`
    and `relationshipTypes` as `[]`, `concepts.hivTestResult` as `""` (the interface's meaning of
    missing), set in a nested `concepts` object when there is one, else as a flat key.
19. **Scenario 18:** "says the contact was not added" is checked as the words "not added", and
    "says nothing was saved" as "nothing was saved". The person made in "Not registered" is found
    from the browser's `POST /person` answer and read back with `voided: true`.
20. **Scenario 19** is done by O3's left menu inside the app ("Vitals & Biometrics", then "Family &
    contacts"), never by loading an address afresh. O3's warning is found by its "Discard changes"
    button.

## What I think may be wrong in the spec

- **Scenario 5's words** differ from mockup 2's ("not listed here" and "is not listed here"; 8
  above).
- **`inCareSince` for a positive contact** is described only as "empty when the evidence is an
  enrolment or there is none" for `data-result-date`; nothing says plainly that `inCareSince` is
  filled when a Positive result *and* an enrolment are both there, though mockup 2 shows "In HIV
  care" then (4 above).
- **`countedForTesting`'s `patientAgeYears`** for a patient under one year, whose A1 age is in
  months, is not said (3 above).
- **A2 and A4 on 29 February** leave the age of someone born that day, and the estimated birth date
  when the year reached is a leap year, open (2 above).
- **K2 and ended relationships of unlisted types:** whether they count among "other relationships"
  is not said (1 above).
- **The testing line for a patient under one year, or of unknown age,** is not given words: the
  "<, and parents and siblings while the patient is under 15>" part is read as shown only when the
  patient is under 15. Not checked beyond scenario 11.

## What is not checked

- The look against the mockups, colours, the line's amber and blue, and the exact words of notices
  beyond what is named above.
- F1's leaving out a retired type, or one the backend does not return: the pure function is handed
  types, not their state, and no scenario has one.
- The search by identifier, its limit of 10, and the sex, age and identifier shown with each
  result.
- Reading more than 50 relationships page after page.
- A failed read; time zones far from the server's.
- The module's own rules 2 to 4 (only `src/data/` calls the backend; no executed strings; never
  voids or deletes except the failed half of a save; never makes a patient) beyond what scenarios
  14, 16 and 18 read back, and T0 beyond scenario 8. The rest is left to the foundation's contract
  checks.
- The test set-up (`test-backend/set-up.mjs`, `site-settings.json`) is assumed as the spec
  describes it, not checked.
