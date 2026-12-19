# Checks for pharmacy dispensing

Written from `../specs/pharmacy-dispensing.md` (main at `17502d0`): its rules Q1 to Q3, O1, O2, D1,
S1, A1, P1 to P4, L1 to L3, C1, C2, T1, F1 to F3 and R1 to R6, its 24 scenarios and check plan, "What
is read and what is saved", "The interface a checks session needs" and "Test set-up", with
`../specs/try-backend.sh` for how the made-up patients, orders and events are made. The module's code
was not read: none existed, and it is being built on another branch at the same time. The layout and
the helpers follow the billing checks (`../../billing/checks/`); copied and changed, nothing is
imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** none existed when they were written. Every file type-checks
(TypeScript, strict, with `noUncheckedIndexedAccess` and no unused names) and Playwright lists all
22 browser tests. The pure tests were run once against a throwaway implementation written in a
scratch folder from the spec, only to see that their own expectations agree with each other (372 of
372), and against 8 wrong variants of it, each of which some test failed: Q1 on a binary float, the
expiry line put before S1a, F2 true for an order with no drug, a quantity equal to what is left
refused, P4 by the order number as text, every event counted, a paused order pausable, F3's event
timed before the others. That is not a run against the module, and not a planted-fault proof. The
browser scenarios have not been run at all: no site with the module, and no test backend, was at hand.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/quantity.ts`, `order.ts`, `prescription.ts`, `dosage.ts`, `dispense.ts`, `pause-decline.ts`, `fulfiller.ts`; the spec's shapes (Order, DispenseEvent, Prescription, the candidates and contexts); made-up orders, events, prescriptions, drugs and reasons | – |
| `clinical/quantity.test.mts` | `toHundredths` (Q1), `formatQuantity` (Q2), `parseQuantity` (Q3): every example of their rows and more — scenario 21 | 77 |
| `clinical/order.test.mts` | `orderFigures`, `isCounted` (O1), `sortEvents` (O2), `sinceDate`, `isExpired` (D1), `orderStatus` (S1: every case of scenario 22 and more), `ORDER_STATUS_RULES` (exactly S1a to S1g; each `when`), `actionsFor` (A1, the seven statuses) — scenario 22 | 89 |
| `clinical/prescription.test.mts` | `prescriptionStatus` (P1), `orderCounts` (P2), `drugNames`, `prescriberNames` (P3), `ordersInPrescription` (P4), `prescriptionList`, `byTab` (L1), `matchesSearch` (L2), `lastDispensed` (L3), `chartOrders` (C1), `chartEvents` (C2) — scenarios 22 and 24 | 70 |
| `clinical/dosage.test.mts` | `dosageText` (T1: its examples, 1 day, as needed, a missing route, every duration code) — scenario 24 | 28 |
| `clinical/dispense.test.mts` | `formulationChoices` (F1), `isSubstitution` (F2), `dispenseRefusals` (R1: every refusal, field order, `order` and `provider` alone, substitution only when F2), `dispenseToSave` (R2) — scenario 23 | 60 |
| `clinical/pause-decline.test.mts` | `pauseRefusals` (R3), `declineRefusals` (R4), `reasonChoices` (R5), `statusEventToSave` (R6) — scenarios 23 and 24 | 33 |
| `clinical/fulfiller.test.mts` | `fulfillerAfter` (F3: the four cases of scenario 23 and more) — scenario 23 | 15 |
| `browser/support.ts` | Site, backend (REST and FHIR), settings, made-up patients, encounters, drug orders, events, fulfiller statuses and allergies, reading back what was saved, the session in the browser, failures made in the browser, page steps | – |
| `browser/1-entries.scenario.ts` | Scenario 1 (app menu; chart's left menu) | 2 |
| `browser/2-list.scenario.ts` | Scenarios 2, 8, 12, 13 | 4 |
| `browser/3-prescription.scenario.ts` | Scenarios 3, 16 | 2 |
| `browser/4-dispense.scenario.ts` | Scenarios 4, 5, 6, 14, 15 | 5 |
| `browser/5-pause-decline.scenario.ts` | Scenarios 7, 9, 10, 11 | 4 |
| `browser/6-chart.scenario.ts` | Scenarios 17, 18 | 2 |
| `browser/7-failures.scenario.ts` | Scenarios 19 (the page; the chart), 20 | 3 |

Pure tests: 372, covering scenarios 21 to 24 and every rule of the check plan. Browser tests: 22,
covering scenarios 1 to 20.

## Running them

```sh
# The pure functions (seconds). PD_MODULE_DIR is the module's folder, by default this one.
# Run from the repository root.
node --test pharmacy-dispensing/checks/clinical/*.test.mts

# The browser scenarios: the foundation's Docker test backend (nothing to add to it: no set-up
# script), and a site built with the module and its test-backend/site-settings.json, served on
# port 4300. Run from the repository root.
ln -sfn <foundation>/node_modules pharmacy-dispensing/checks/node_modules
pharmacy-dispensing/checks/node_modules/.bin/playwright test -c pharmacy-dispensing/checks/browser/playwright.config.ts

# Type-checking only (needs node_modules here with @playwright/test and @types/node).
tsc -p pharmacy-dispensing/checks
```

The pure tests import the module's `.ts` files with Node's own type stripping (Node 22.18 or later),
so those files, and everything they import, must use no TypeScript that needs compiling (no `enum`,
no `namespace`, no parameter properties) and **must import nothing at run time but each other**
(not `@openmrs/esm-framework`, not React; `import type` is fine). Files may import each other with
or without the `.ts` ending: a small resolve hook in `clinical/module.mts` tries `.ts`, `.tsx` and
`/index.ts`. The data folder (`src/data/`) is not loaded by the pure tests. They are written for
Node's own test runner (`node:test`).

`PD_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `O4_BACKEND_URL` (else `OPENMRS_URL`,
default `http://localhost:8080/openmrs`), `O4_BACKEND_USER`, `O4_BACKEND_PASSWORD` (default `admin`
/ `Admin123`), `PD_LOGIN_LOCATION` (default `Outpatient Clinic`), `PD_SETTINGS` (the site settings
file; else the module's `test-backend/site-settings.json` found upwards from the folder run in, else
the spec's defaults) and `PD_RESULTS` may be set.

**Nothing is mocked and the clock is not fixed.** The browser's zone is **Africa/Nairobi** (UTC+3,
no summer time), so a time or a day shown in UTC by mistake is caught; "today" is today's date
there. Each scenario logs in through O3's login screens at the login location as the backend's admin
(whose provider is "Super User"), and reads the logged-in user's name, provider and location back
from the session in the browser (`GET /openmrs/ws/rest/v1/session` on the site's own address, so the
site must pass `/openmrs/ws/` to the backend, as it does for the module). Each makes its own made-up
patient through REST as `try-backend.sh` does (an OpenMRS ID from idgen, given name `Madeup`, family
name `Dispcheck` and six random letters, female, born 1 Jun 1975) with an active "Facility Visit" at
the login location started 11 minutes before now; an "Order" encounter 10 minutes before now in that
visit, with the admin's provider; and its drug orders (`POST /order`, outpatient, the admin's
provider as orderer, simple dosing, 1 or 2 Tablet, Oral, "Thrice daily", in days, quantity in
Tablet, as T1). Prescription A is A1 Amoxicillin 500mg (1 Tablet, 7 days, 21, no refill), A2
Acetaminophen 325 mg (2 Tablet, 5 days, 30, 1 refill), A3 Advil 400mg (1 Tablet, 5 days, 15, no
refill), made in that order. Drugs are found by their exact names (`GET /drug?q=`), reasons and
substitution types by their exact names among the settings' sets' members. Where a scenario starts
from a state, the events are posted through FHIR (`POST /MedicationDispense`) as `saveEvent` sends
them, by the admin's provider at the login location, and the fulfiller status set
(`PATCH /MedicationRequest/<uuid>`) as F3 would. What was saved is read back through FHIR
(`MedicationDispense?prescription=`, `MedicationRequest/<uuid>`). The made-up patients, their visits,
encounters, orders, events and allergies are left on the test backend; they are synthetic. Since the
Dispensing page lists every prescription of the period, each scenario on it first types its patient's
family name into the search; Playwright runs one scenario at a time. Nothing is intercepted but
these, each answered with HTTP 500 in the browser: `GET …/Encounter?_query=encountersWithMedicationRequests…`
and `GET …/MedicationRequest?patient=…` (scenario 19), `GET …/AllergyIntolerance…` (scenario 16),
`POST …/MedicationDispense` and `PATCH …/MedicationRequest/<uuid>` (scenario 20).

## The interface the checks expect

All from the spec's "The interface a checks session needs"; a builder must match these names.

- **Pure functions** in `src/clinical/`, with the spec's shapes (written out in
  `clinical/module.mts`; quantities always whole hundredths, `refills` a count):
  - `quantity.ts`: `toHundredths(value)`, `formatQuantity(hundredths)`, `parseQuantity(text)` →
    `{ ok: true, hundredths }` or `{ ok: false, reason: 'required' | 'invalid' }`.
  - `order.ts`: `orderFigures(order)` → `{ perFill, refills, authorised, dispensed, left }`,
    `isCounted(event, order)`, `sortEvents(events)`, `sinceDate(today, days)`,
    `isExpired(prescribedAt, today, days)`, `ORDER_STATUS_RULES` (seven lines `{ rule, status, when }`,
    `rule` `'S1a'` to `'S1g'`, `when(order, today, settings)`), `orderStatus(order, today, settings)`,
    `actionsFor(status)` → `('dispense' | 'pause' | 'decline')[]`.
  - `prescription.ts`: `prescriptionStatus(statuses)`, `orderCounts(statuses)` →
    `{ toDispense, paused, done }`, `drugNames(prescription)`, `prescriberNames(prescription)`,
    `ordersInPrescription(orders)`, `prescriptionList(prescriptions)`,
    `byTab(prescriptions, tab, today, settings)`, `matchesSearch(prescription, text)`,
    `lastDispensed(prescription)` → `{ at, by } | null`, `chartOrders(orders)`,
    `chartEvents(orders)` → `{ event, order }[]`.
  - `dosage.ts`: `dosageText(dosage)`; a simple dosage's `dose` is the backend's number (Q1 then Q2
    inside).
  - `dispense.ts`: `formulationChoices(medications, order)` → `{ uuid, name }[]`,
    `isSubstitution(order, drugUuid)`, `dispenseRefusals(candidate, context)`,
    `dispenseToSave(candidate, context)`.
  - `pause-decline.ts`: `pauseRefusals({ reasonUuid }, { status, reasons, providerUuid })`,
    `declineRefusals(…)`, `reasonChoices(members)` → `{ uuid, name }[]`,
    `statusEventToSave(kind, { reasonUuid }, order)`.
  - `fulfiller.ts`: `fulfillerAfter(order, { kind, quantity, unitCode }, today, settings)` →
    `'COMPLETED' | 'ON_HOLD' | 'DECLINED' | null`.
  - `settings` is `{ expiryDays }`. A refusal is compared as `{ field, reason }`; extra fields
    ignored. A shape handed back (R2, R6, the figures) is compared by the spec's keys; extra keys ignored.
- **The addresses** `/openmrs/spa/pharmacy-dispensing` and `/openmrs/spa/patient/<uuid>/chart/dispensing`;
  the app-menu link **"Dispensing"** (a link or menu item whose `href`, if any, has no `/chart/`; the
  app menu opened by a button named "app menu" when it is closed); the chart's left-menu link
  **"Dispensing"** (in the navigation named "Left navigation").
- **Both pages:** `[data-pd]` with `data-page` (`pharmacy`, `chart`) and `data-state` (`loading`,
  `ready`, `error`); the side panel inside it.
- **The Dispensing page:** `[data-pd-since]` with `data-date`; `input[data-pd-search]` (labelled
  "Patient name or identifier"); `[data-pd-tab="toDispense|paused|all"]` with `data-count` and
  `aria-selected` (`"true"` on the tab shown, `"false"` on the others); `table[data-pd-list="prescriptions"]`
  or `[data-pd-empty="<tab>"]` with `data-search`; `[data-pd-error]`, `[data-pd-retry]`; no search
  box, no `[data-pd-tab]` and no table in the `error` state. Rows `tr[data-pd-prescription]` with
  `data-encounter-uuid`, `data-patient-uuid`, `data-identifier`, `data-prescribed-at`, `data-status`,
  `data-to-dispense`, `data-paused`, `data-done`, `data-last-dispensed-at`, and `[data-pd-open]`.
- **The side panel:** `[data-pd-panel="prescription|dispense|pause|decline"]` with
  `data-encounter-uuid` and `data-order-uuid` (empty for `prescription`). After a save the panel is
  `prescription` with the same `data-encounter-uuid`.
  - `prescription`: `[data-pd-patient]` (`data-uuid`, `data-identifier`), `[data-pd-prescription-status]`
    (`data-status`), `[data-pd-allergies]` (`data-state`, never left at `loading`) holding
    `[data-pd-allergy]` (`data-allergen`, `data-severity`), `[data-pd-status-not-updated]`
    (`data-kind`), cards `[data-pd-order]` in P4's order with `data-uuid`, `data-order-number`,
    `data-drug-uuid`, `data-concept-uuid`, `data-status`, `data-backend-status`,
    `data-fulfiller-status`, `data-per-fill`, `data-refills`, `data-authorised`, `data-dispensed`,
    `data-left`, `data-unit`; inside a card `[data-pd-dosage]` (T1's text alone), `[data-pd-event]`
    oldest first, `[data-pd-order-note]` (`data-note`), `[data-pd-dispense]`, `[data-pd-pause]`,
    `[data-pd-decline]` only where A1 offers them; `[data-pd-close]`.
  - An event `[data-pd-event]`: `data-uuid`, `data-order-uuid`, `data-kind`, `data-at`,
    `data-drug-uuid`, `data-quantity`, `data-counted`, `data-substituted`, `data-reason`.
  - `dispense`: `[data-pd-left]` (`data-value`), `[data-pd-field="quantity"]`, `[data-pd-field="drug"]`
    (a `select` of medication uuids; an empty first option only for an order with no drug),
    `[data-pd-substitution]`, `[data-pd-field="substitutionType"]`, `[data-pd-field="substitutionReason"]`
    (each a `select` with an empty first option), all three only when F2; `[data-pd-dispenser]`
    (`data-provider-uuid`, `data-location-uuid`).
  - `pause`, `decline`: `[data-pd-field="reason"]` (a `select` of concept uuids, empty first option).
  - `dispense`, `pause`, `decline`: `[data-pd-save]` (its `disabled` state is "Save …" off),
    `[data-pd-cancel]`, `[data-pd-field-error="<field>"]` with `data-reason`, `[data-pd-save-error]`.
- **The chart page:** `table[data-pd-list="orders"]` with `tr[data-pd-order-row]` (a card's
  attributes and `data-prescribed-at`) or `[data-pd-empty="orders"]`; `table[data-pd-list="events"]`
  with `tr[data-pd-event]` or `[data-pd-empty="events"]`; `[data-pd-error]`, `[data-pd-retry]`; no
  `[data-pd-dispense]`, `[data-pd-pause]`, `[data-pd-decline]`, `[data-pd-save]` and no button
  named "Dispense", "Pause" or "Decline".
- **The test set-up:** `test-backend/site-settings.json` keyed by `@o4-modules/pharmacy-dispensing`;
  no set-up script.

## Shapes the checks fix

- An attribute named `data-<x>` is the spec's; a quantity is hundredths in decimal digits (`"2100"`),
  a count likewise; a date-time `YYYY-MM-DDTHH:MM` in the browser's zone.
- A field's attribute may be on the input or on what holds it; a list's option is chosen by its
  `value`. Text is typed with Playwright's `fill`, then a `change` event and Tab; the search box with
  `fill` and an `input` event.
- Words on the page are matched with any spacing between them, either apostrophe, straight or curly
  double quotes, anywhere in the element named: "Prescriptions since <date>" (a date "Tue 22 Sep
  2026", the day with or without a leading 0); the tabs' words; "No paused prescription.", "No
  prescription to dispense.", "No prescription matches "<text>"."; a row's drugs ("Acetaminophen
  325 mg; Advil 400mg; Amoxicillin 500mg"), "Super User", "—", "3 to dispense", "1 paused", "3
  done", "To dispense", "Paused", "Done", "Open"; in a card "Ordered 21 Tablet", "Dispensed 0 Tablet",
  "Left 21 Tablet" (a figure's label, then its value), "30 Tablet + 1 refill: 60 Tablet in all", the
  status tags' words, "Nothing dispensed yet.", item 11's lines, "Azithromycin (any formulation)";
  "Allergies", "No allergy recorded.", "Penicillins · Severe · Rash", "Could not read this patient's
  allergies."; "Dispense: <drug>", "Pause: <drug>", "Decline: <drug>", "Left to dispense: 21 Tablet",
  "Dispensed by <name> at <location> now.", the refusals' words of item 12 ("Required.", "Not a
  quantity: digits, with up to two after the point.", "Must be more than 0.", "More than the 11
  Tablet left to dispense."), "Substitution: Amoxycilline Co 500mg in place of Amoxicillin 500mg.",
  items 13 and 14's lines, "Save dispense", "Save pause", "Save decline", "Close"; an event's
  "Dispensed", "Paused", "Declined", its quantity, drug, reason, "Super User", "In place of
  Amoxicillin 500mg · Generic composition substitution · Supplies not available", "Not counted:
  recorded in another unit"; the chart's "Orders", "Record of dispensing", "+ 1 refill", "No drug
  order for this patient.", "Nothing dispensed yet."; "Could not load prescriptions.", "Could not
  load this patient's dispensing.", "Try again", "Could not save. Nothing was changed.", "The
  dispense was saved; the order's status in the backend was not updated.".
- `[data-pd-dosage]` holds T1's text and nothing else.

## Where the spec was unclear, and the reading chosen

1. **The browser's zone is Africa/Nairobi**, locale `en-GB` (no scenario names one; the clock cannot
   be fixed). A run that straddles midnight there (21:00 UTC) may fail; nothing guards it.
2. **The login location is "Outpatient Clinic"** (`PD_LOGIN_LOCATION`): the scenarios say "chosen by
   the check"; the mockups' "Main Pharmacy" is not assumed to be a login location. It is read back
   from the session in the browser, with the user's name (`user.person.display`) and provider.
3. **"By whom" of an event is "Super User"** (the admin's provider, `performer[0].actor.display`), as
   the scenarios write it; the dispense panel's "Dispensed by <name>" is the session's person's name.
4. **Starting states made through FHIR**, as `saveEvent` and `setFulfillerStatus` send them, not
   through the screen: scenarios 5 and 6 ("after 4": 10 of A1 dispensed), 8 and 9 ("as in 7": A3
   paused with "Prescription/request requires clarification", fulfiller ON_HOLD), 14 (1 Box), 17
   (10 of A1, A3 paused, A2 declined with "Medications unavailable", handed over 3, 2 and 1 minutes
   before now, with their fulfiller statuses). Scenario 10's later steps (A1 dispensed 21, A3
   declined) are done through the screen.
5. **Scenario 12's drug is the one named exactly "Albendazole Co 400mg"** (the spec's words and test
   set-up; `try-backend.sh`'s comment at T32 says "Albendazole 400mg"). Its encounter is 20 days ago
   with no visit, and the order's `dateActivated` the encounter's time, as T32.
6. **Scenario 13's encounter is in a visit 120 days ago, stopped a day later** (as T24). "Not
   listed on any tab (searched)": each tab counts 0 and says "No prescription matches "<family
   name>"." In the chart its row is `expired` with `data-prescribed-at` the order's time.
7. **Scenario 15's order is 1 Tablet for 7 days** (as T36), quantity 6. "Choosing Azithromycin": the
   active Medication of the concept named exactly "Azithromycin", else T43's drug
   `dd87f758-a49b-44ac-841b-16b61c176244`, else the first active one.
8. **Scenario 16's failing read** opens the page and the prescription again with
   `GET AllergyIntolerance` failing; "the orders can still be dispensed" is Dispense offered on A1
   and a dispense of 1 saved.
9. **Scenario 19 in the chart**: "nothing else" is no table, no empty line, no row or event. "Try
   again" loading the page is checked for the Dispensing page only (the spec says it there only).
10. **Scenario 20**: the save fails with quantity 10 in the panel; then, the POST let through and the
    PATCH failing, the same panel's quantity is changed to 21 and saved. "No new event on reading
    again": no MedicationDispense for A1 in the backend.
11. **The tabs not shown have `aria-selected="false"`.**
12. **An event's words** are checked piece by piece ("Dispensed", "10 Tablet", "Amoxicillin 500mg",
    "Super User"), not as one line in an order; the substitution's detail line is checked whole.
13. **R1's "missing"** includes `''` (a `select`'s empty option) as well as `null`, for `drug`, the
    two substitution fields, and R3 and R4's `reason`.
14. **R1's F2 is of the drug chosen, whether or not `drug` is refused**: a drug of another concept
    (`invalid`) also asks for a substitution type and reason.
15. **Q3's trimming is JavaScript's `trim`**: a tab or a newline around the text counts as a space.
16. **Q1 of a JavaScript number works on the number's own text** (`String(2.675)` is "2.675" → 268;
    `1.005` → 101; `2.675` → 268).
17. **T1 with dose and dose unit both `null`** leaves out the part "<dose> <dose unit>" with its
    " · "; a dose `null` with a unit is not checked.
18. **L3 takes the last event of kind `dispensed`, counted by O1 or not** (one in another unit too).
19. **The pure functions do not change the lists handed in** (`sortEvents`, `ordersInPrescription`,
    `prescriptionList`, `chartOrders`, `reasonChoices`); `byTab` keeps the order handed in.
20. **C1's "P4's order reversed"** is the whole of P4 reversed: among orders of the same minute, an
    order number with no digits comes first, then the greater number. C2 reverses O2 whole (ties of
    `at` and `recordedAt` by `uuid`, the greater first).
21. **F3's event "timed after every existing event"** is so even when an existing event is timed
    later than now.
22. **F1 and R5 compare names in lower case by code unit, then uuids as text** (not by locale).
    Scenario 6's expected list is F1 worked out from `Medication?code=…`: the active ones and the
    ordered drug, the name the `…#drugName` extension, else `code.text`. The spec's "exactly the
    active Medications" agrees, since the ordered drug is active.
23. **Scenario 17's order of rows** is C1 worked out from the backend's `validityPeriod.start` to the
    minute in the browser's zone (three orders made within seconds share a minute, then the later
    order number first).
24. **`data-at` and `data-last-dispensed-at`** are checked to be today in the browser's zone where the
    event was made through the screen (scenario 4), and to the minute where the check timed it
    (scenario 17).
25. **FHIR read back**: references are compared by the id after the last "/"; a coded value is found
    among all of its codings' `code`s; "fulfiller status none" is no fulfiller extension or one with
    no `valueCode`.
26. **Scenario 6's "Choosing Amoxicillin 500mg again before saving"** is done before the type and
    reason are chosen; then the substitution is chosen again and filled.
27. **Scenario 2's no-match search** is typed with spaces around it, so `data-search` is checked
    trimmed.
28. **Scenario 3's "Ordered", "Dispensed", "Left"** are each a label followed by its value
    ("Ordered 21 Tablet").
29. **The chart's "+ <n> refill(s)"**: "+ 1 refill" anywhere in the row (either "refill" or "refill(s)").

## What I think may be wrong in the spec

Nothing found that contradicts itself. Points a builder may trip on: the drug of scenario 12
(reading 5); "missing" for a `select`'s empty option (reading 13); L3 counting a dispense O1 does not
count (reading 18); C1's tie with an order number with no digits (reading 20).

## What is not checked

- The look against the mockups: the tags' colours, the red and amber notices, the layout.
- The loading states' words ("Loading prescriptions…", "Loading…", "Reading allergies…").
- `[data-pd-choices-error]`: no scenario makes the choices' reads fail.
- `noProvider` and `notDispensable`, `notPausable`, `notDeclinable` on the screen (the admin is a
  provider; the buttons are not offered there); they are checked in the pure tests.
- The prescription's line "Prescribed <date and time> · <prescribers> · <location>", the rows' order
  on the page (L1) beyond one row per search, and the item 7 columns' words beyond those listed.
- `data-name` of `[data-pd-save-error]`; "Cancel" and "Close" asking nothing; a half-filled panel lost.
- The data folder (`src/data/`) outside the browser, the paging of `next` links, and the module's
  rule 4 beyond what the scenarios read back.
- The settings file `test-backend/site-settings.json` itself, beyond reading it when it is there, and
  a site with other settings.
