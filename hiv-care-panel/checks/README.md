# Checks for the HIV care panel

Written from `../specs/hiv-care-panel.md` (main at `6d8b558`): its clinical rules V1 to V6, its 20
scenarios and its "Interface names", without reading the module's code. The layout, helpers and
way of running are the Labour Care Guide's checks (`../../labour-care-guide/checks/`), copied and
cut down; nothing is imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** it was being built while they were written. Every file
type-checks (TypeScript, strict) and Playwright lists all 20 scenarios. The pure tests were run once
against a throwaway implementation in a scratch folder, only to see that their own expectations
agree with each other (37 of 37); that is not a run against the module.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/viral-load.ts` and `regimen.ts`; the shapes given to them (below); made-up settings with CIEL ids | – |
| `clinical/viral-load.test.mts` | `VL_RULES` names V1a to V6 and its sources; V1 readings at 1000/1001, 0, the four coded answers, and settings over CIEL ids; V5 latest (numeric wins a tie); V2a to V2d with the 9-month cut and the cases of scenarios 10 to 14; V4; V6 month ends; V3 on and after the due date | 33 |
| `clinical/regimen.test.mts` | `currentArvs`: one line per drug in the set, since its earliest active order; drugs outside the set left out (scenario 17) | 4 |
| `browser/support.ts` | Site, backend, made-up patients, observations, enrolments, orders, appointments, clock, page steps | – |
| `browser/1-entry-and-enrolment.scenario.ts` | Scenarios 1 to 6: menu entry, empty page, enrolling, refused dates, no second enrolment, discontinuing | 6 |
| `browser/2-summary-and-readings.scenario.ts` | Scenarios 7 to 10: summary with dates and CD4 units, the 1000/1001 boundary, undetectable, unread coded result | 4 |
| `browser/3-due-dates.scenario.ts` | Scenarios 11 to 15: due dates, overdue the day after, both notices, not worked out | 5 |
| `browser/4-history-arvs-appointments.scenario.ts` | Scenarios 16 to 18: last five of seven, the thresholds line, ARVs, next appointment | 3 |
| `browser/5-settings-and-failures.scenario.ts` | Scenarios 19 and 20: missing setting page; a refused save keeps the side panel and its values | 2 |

## Running them

```sh
# The pure functions (seconds). HCP_MODULE_DIR is the module's folder, by default this one.
node --test hiv-care-panel/checks/clinical/*.test.mts

# The browser scenarios: a site built with the module on port 4300, against the foundation's
# Docker test backend after hiv-care-panel/test-backend/set-up.mjs. Run from the repository root.
ln -sfn <foundation>/node_modules hiv-care-panel/checks/node_modules
hiv-care-panel/checks/node_modules/.bin/playwright test -c hiv-care-panel/checks/browser/playwright.config.ts
```

`HCP_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `OPENMRS_URL` (default
`http://localhost:8080/openmrs`), `OPENMRS_USER`, `OPENMRS_PASSWORD` and `HCP_SETTINGS` (default
`hiv-care-panel/test-backend/site-settings.json`, found upwards from the folder run in) may be set.
Each scenario makes its own made-up patients (family name `Hivcheck` and six random letters) and
their results, enrolments, orders and appointments through the REST API. "Today" is the browser's
clock, fixed at 09:00 on 18 Dec 2026 (19 Dec in scenario 11) in the zone Africa/Nairobi. Scenario
19 serves the site's settings file (any `*config.json` holding the module's settings) with
`concepts.whoStage` empty; scenario 20 answers the enrolment `POST` with HTTP 400 in the browser.

## Shapes the checks fix

The spec names the functions and attributes but not every shape. The checks use these; if the
builder's differ, the difference is in `clinical/module.mts` or `browser/support.ts` and is said.

- A viral load result is `{ obsDatetime: 'YYYY-MM-DDTHH:MM', value }`, `value` a number or a coded
  answer `{ uuid, display }`. `readViralLoad` gives the page's `data-reading` words.
- `nextViralLoadDue` takes no settings, so it cannot read a coded result itself: the checks give
  each result its `reading` as well. `{ due }` is `YYYY-MM-DD`; `{ reason }` is `notEnrolled` or
  `noArtStart`.
- An active order is `{ uuid, concept: { uuid }, dateActivated: 'YYYY-MM-DD' }`; `currentArvs` gives
  `{ concept, since }` per drug. Only the first 10 characters of `since` are compared.
- `VL_RULES` may be an array or an object: the check only asks that it name every rule number,
  1000, WHO 2021 and WHO 2023.
- Dates in forms are typed as a user would: `YYYY-MM-DD` in a browser date field, else in the
  field's placeholder format (dd/mm/yyyy or mm/dd/yyyy). A reason is chosen by its concept id in a
  `select`, else by its words.
- A saved date is the day asked when it reads back as that day, or as the start of that day in the
  clinic's zone.

## What is not checked

- Nothing in this spec is mocked, so no screen is checked for saying so. The screen's own warning,
  "Thresholds: WHO 2021 and 2023, not verified by the project owner.", is checked (scenario 16).
- The look against the mockups, colours of the tags and notices, and the exact wording of notices
  beyond the values and dates they name.
- That the side panel warns before a half-filled form is thrown away, and survives moving around
  the chart (the spec's "Where it lives"; no scenario names it).
- That O3's own "Programs" page lists the enrolment; a site without the appointments module;
  `appointmentServices`; time zones far from the server's.
- The module's own rules 2 to 4 (only `src/data/` calls the backend; no writes but enrolments; no
  suggestions) are left to the foundation's contract checks.
- The test set-up (`hiv-care-panel/test-backend/`) is assumed as the spec describes it, not checked.
