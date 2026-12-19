# Checks for patient billing

Written from `../specs/billing.md` (main at `7f52cfd`): its rules M1 to M4, S1, S2, A1, V1, V2, P1
to P3, B1, R1, W1, W2, L1, L2, U1, U2 and D1, its 23 scenarios and check plan, "What is read and
what is saved", "The interface a checks session needs" and "Test set-up". The module's code was not
read: none existed, and it is being built on another branch at the same time. The layout and the
helpers follow the mortuary checks (`../../morgue/checks/`) for the pure tests, and the HIV testing
and labour care checks for browser scenarios that make their own patients and visits on the Docker
test backend; copied and changed, nothing is imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** none existed when they were written. Every file type-checks
(TypeScript, strict, with `noUncheckedIndexedAccess` and no unused names) and Playwright lists all
21 browser tests. The pure tests were run once against a throwaway implementation written in a
scratch folder from the spec, only to see that their own expectations agree with each other (268 of
268), and against 16 wrong variants of it, each of which some test failed but one that turned out to
behave exactly as the right one (an empty line refused at its service when it is the only line: it
can then never have a neighbour with a service). The variants: M1 on a binary float, ten digits
allowed, a PENDING waiver counted, `waive` offered beside a pending waiver, S2a without "paid is 0",
a duplicate naming the last earlier line, a quantity of 0 accepted, P2 ordered with letter case, the
insurance mode for everyone, a payment equal to the balance refused, a waiver on a bill with nothing
due, receipt numbers compared as numbers, collected capped at the total, the insurance payer
compared with case and spaces, the member number kept untrimmed. That is not a run against the
module, and not a planted-fault proof. The browser scenarios have not been run at all: no site with
the module, and no test backend, was at hand.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/money.ts`, `bill.ts`, `payer.ts`, `price.ts`, `new-bill.ts`, `payment.ts`, `waiver.ts`, `lists.ts`; the spec's shapes and settings' defaults; the set-up script's five services and made-up ones for the edges; made-up bills, payments and waivers | – |
| `clinical/money.test.mts` | `toMinor` (M1: the spec's examples, numbers a binary float rounds the wrong way, halves below 0), `toDecimalString` (M2), `formatMoney` (M3), `parseAmount` (M4: every example of its row and more) — scenario 20 | 56 |
| `clinical/bill.test.mts` | `billFigures` (S1, S2: every case of scenario 21, each figure, the backend's status not read), `STATUS_RULES` (exactly S2a to S2d; each `when`), `actionsFor` (A1: every case, a waiver of each status) | 31 |
| `clinical/payer.test.mts` | `readPayer` (V1: none, insurance with case and spaces, cash, "Mobile money", a cash payer's scheme kept, the settings read), `payerToSave` (V2: order, trimming, the settings read; V1 reads it back) | 18 |
| `clinical/price.test.mts` | `unitPrice` (P1: scenario 22's services, fallback, two prices of one mode, exact names, the settings read), `priceList` (P2), `paymentModesOffered` (P3) — scenario 22 | 24 |
| `clinical/new-bill.test.mts` | `newBillRefusals` (B1: each field's refusals, `noActiveVisit` alone, every refusal in field order, scenarios 2 to 5's bills), `parseQuantity` | 60 |
| `clinical/payment.test.mts` | `paymentRefusals` (R1: scenario 8's answers, `nothingDue` alone, field order) | 24 |
| `clinical/waiver.test.mts` | `waiverRefusals` (W1: scenario 11's answers, `nothingDue` and `alreadyWaived` alone, field order), `waiverToSave` (W2: scenarios 10 and 12) | 32 |
| `clinical/lists.test.mts` | `dayList`, `patientList` (L1, L2: ties by receipt as text), `filterByStatus`, `dayTotals` (U1 on scenario 16's figures, and after its new bill), `patientTotals` (U2 on scenario 17's), `dayBounds` (D1: its two examples and more) — scenario 23 | 23 |
| `browser/support.ts` | Site, backend, settings, made-up patients, visits, payers, bills, payments and discounts through REST, reading back what was saved, failures made in the browser, page steps | – |
| `browser/1-entries.scenario.ts` | Scenario 1 (app menu; chart's left menu) | 2 |
| `browser/2-new-bill.scenario.ts` | Scenarios 2, 3, 4, 5 | 4 |
| `browser/3-chart.scenario.ts` | Scenarios 6, 17, 18 (chart) | 3 |
| `browser/4-payments.scenario.ts` | Scenarios 7, 8, 9, 14, 15, 19 | 6 |
| `browser/5-waivers.scenario.ts` | Scenarios 10, 11, 12, 13 | 4 |
| `browser/6-cashier.scenario.ts` | Scenarios 16, 18 (cashier) | 2 |

Pure tests: 268, covering scenarios 20 to 23 and every rule of the check plan. Browser tests: 21,
covering scenarios 1 to 19.

## Running them

```sh
# The pure functions (seconds). BL_MODULE_DIR is the module's folder, by default this one.
# Run from the repository root.
node --test billing/checks/clinical/*.test.mts

# The browser scenarios: the foundation's Docker test backend, AFTER the module's own set-up script
#   O4_BACKEND_URL=… O4_BACKEND_USER=… O4_BACKEND_PASSWORD=… node billing/test-backend/set-up.mjs
# (the payment modes "Mobile money" and "Insurance" and the five priced services), and a site built
# with the module and its test-backend/site-settings.json, served on port 4300. Run from the
# repository root.
ln -sfn <foundation>/node_modules billing/checks/node_modules
billing/checks/node_modules/.bin/playwright test -c billing/checks/browser/playwright.config.ts

# Type-checking only (needs node_modules here with @playwright/test and @types/node).
tsc -p billing/checks
```

The pure tests import the module's `.ts` files with Node's own type stripping (Node 22.18 or later),
so those files, and everything they import, must use no TypeScript that needs compiling (no `enum`,
no `namespace`, no parameter properties) and **must import nothing at run time but each other**
(not `@openmrs/esm-framework`, not React; `import type` is fine). Files may import each other with
or without the `.ts` ending: a small resolve hook in `clinical/module.mts` tries `.ts`, `.tsx` and
`/index.ts`. The data folder (`src/data/`) is not loaded by the pure tests. They are written for
Node's own test runner (`node:test`).

`BL_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `O4_BACKEND_URL` (else `OPENMRS_URL`,
default `http://localhost:8080/openmrs`), `O4_BACKEND_USER`, `O4_BACKEND_PASSWORD` (default `admin`
/ `Admin123`), `BL_SETTINGS` (the site settings file; else the module's
`test-backend/site-settings.json` found upwards from the folder run in, else the spec's defaults)
and `BL_RESULTS` may be set.

**Nothing is mocked and the clock is not fixed.** The backend times bills and payments. The
browser's zone is **Africa/Nairobi** (UTC+3, no summer time), so a time or a day shown in UTC by
mistake is caught; "today" is today's date there. Each scenario logs in through O3's login screens
at "Outpatient Clinic" as the backend's admin (the logged-in user), and makes its own made-up
patient through REST (given name `Madeup`, family name `Billcheck` and six random letters, male,
born 4 Apr 1980, a preferred OpenMRS ID from idgen); where it says so, an active "Facility Visit"
at the login location started 5 minutes before now (`POST /visit`) and the visit's payer
(`POST /visit/<uuid>/attribute`, as V2 writes it: Cash, or Insurance with "Mock Health Scheme A"
and "MOCK-M-0102"); and its bills (`POST /billing/bill` as `createBill` sends them), payments
(`POST /billing/bill/<uuid>/payment` as `recordPayment` sends them) and discounts
(`POST /billing/billDiscount`, then `POST /billing/billDiscount/<uuid>` with a status and the
admin's user uuid). The made-up patients, their visits and bills are left on the test backend (a
patient with bills is not voided); they are synthetic. Since the cashier page lists every bill made
today, a scenario there checks its own bills' rows, sums over all the rows shown, and how much the
totals change; Playwright runs one scenario at a time. Scenario 18 answers `GET /billing/bill` with
HTTP 500 in the browser; scenario 19 answers `POST /billing/bill/<uuid>/payment` with HTTP 500 in
the browser. Nothing else is intercepted.

## The interface the checks expect

All from the spec's "The interface a checks session needs"; a builder must match these names.

- **Pure functions** in `src/clinical/`, with the spec's shapes (written out in
  `clinical/module.mts`; money always whole minor units):
  - `money.ts`: `toMinor`, `toDecimalString`, `formatMoney`, `parseAmount` (`{ ok: true, minor }` or
    `{ ok: false, reason: 'required' | 'invalid' }`).
  - `bill.ts`: `STATUS_RULES` (four lines `{ rule, status, when }`, `when` given S1's figures),
    `billFigures(bill)` → `{ total, paid, waived, balance, credit, status }`, `actionsFor(bill)` →
    `('recordPayment' | 'waive' | 'close')[]`. A bill is the data folder's `Bill`
    (`lines[].unitPrice`, `lines[].quantity`, `payments[].amount`, `waiver: { amount, status } | null`).
  - `payer.ts`: `readPayer(attributes, settings)`, `payerToSave({ payerKind, scheme, memberNumber }, settings)`.
  - `price.ts`: `unitPrice(service, payerKind, settings)`, `priceList(services, payerKind, settings)`,
    `paymentModesOffered(modes, payerKind, settings)` (each mode `{ uuid, name }`; extra fields ignored).
    A service is `{ uuid, name, shortName, enabled, prices: { uuid, name, amount, modeUuid, modeName }[] }`.
  - `new-bill.ts`: `newBillRefusals(candidate, { visitUuid, visitPayer, services, settings })`,
    `parseQuantity(text)`.
  - `payment.ts`: `paymentRefusals({ modeUuid, amount }, { balance, modesOffered })`.
  - `waiver.ts`: `waiverRefusals({ how, amount, reasonId, reasonWords }, { balance, hasWaiver, reasons,
    otherReason })`, `waiverToSave(candidate, context)` → `{ amount, justification }`.
  - `lists.ts`: `dayList`, `patientList`, `filterByStatus(bills, tab)`, `dayTotals` → `{ bills,
    billed, collected, waived, outstanding, byStatus: { pending, partlyPaid, paid, waived } }`,
    `patientTotals` → `{ owing, unpaid }`, `dayBounds(date, offsetMinutes)` → `[first, last]`.
  - `settings` is the module's eleven settings by name, as the spec's table gives them.
  - A refusal is compared as `{ field, reason }` plus `with` when it has one; extra fields ignored.
- **The addresses** `/openmrs/spa/cashier` and `/openmrs/spa/patient/<uuid>/chart/bills`; the
  app-menu link **"Cashier"** (a link or menu item whose `href`, if any, has no `/chart/`; the app
  menu opened by a button named "app menu" when it is closed); the chart's left-menu link
  **"Bills"** (in the navigation named "Left navigation").
- **Both pages:** `[data-bl]` with `data-page` (`cashier`, `chart`) and `data-state` (`loading`,
  `ready`, `error`); the side panel inside it.
- **The cashier page:** `[data-bl-day]` with `data-date`; `[data-bl-total="bills|billed|collected|
  waived|outstanding"]` with `data-value`; `[data-bl-tab="all|pending|partlyPaid|paid|waived"]`
  with `data-count` and `aria-selected` (`"true"` on the tab shown); `table[data-bl-list="day"]` or
  `[data-bl-empty="<tab>"]`; `[data-bl-error]`, `[data-bl-retry]`; none of the totals and tabs in the
  `error` state.
- **Rows** on both pages: `tr[data-bl-bill]` inside `table[data-bl-list]`, with `data-uuid`,
  `data-receipt`, `data-patient-uuid`, `data-created-at` (`YYYY-MM-DDTHH:MM`, browser's zone),
  `data-payer` (`cash`, `insurance`, `notSet`, `noVisit`), `data-total`, `data-paid`, `data-waived`,
  `data-balance`, `data-status` (S2), `data-backend-status`, and `[data-bl-open]` inside.
- **The chart page:** `[data-bl-owing]`, `[data-bl-unpaid]` with `data-value`; `[data-bl-payer]`
  with `data-kind` (`cash`, `insurance`, `notSet`, `noVisit`), `data-scheme`, `data-member-number`;
  `[data-bl-new-bill]` only with an active visit; `[data-bl-no-visit]`; `table[data-bl-list="patient"]`
  or `[data-bl-empty="patient"]`; `[data-bl-error]`, `[data-bl-retry]`.
- **The side panel:** `[data-bl-panel="new|bill|payment|waiver"]` with `data-bill-uuid` (empty for
  `new`). After a save the panel is `bill` with the same `data-bill-uuid`.
  - `bill`: `[data-bl-bill-status]` (`data-status`, `data-backend-status`);
    `[data-bl-figure="total|paid|waived|balance|credit"]` with `data-value`; `tr[data-bl-line]`
    (`data-service` the service's name, `data-quantity`, `data-unit-price`, `data-line-total`) in line
    order; `tr[data-bl-payment]` (`data-mode`, `data-amount`, `data-at`) oldest first;
    `[data-bl-waiver]` (`data-amount`, `data-status`, `data-justification`); `[data-bl-record-payment]`,
    `[data-bl-waive]` only where A1 offers them; `[data-bl-close]`.
  - `new`: `[data-bl-field="payer"]` (radio buttons valued `cash`, `insurance`), `[data-bl-payer-set]`
    (`data-kind`), `[data-bl-field="scheme"]` (a `select`, empty first option),
    `[data-bl-field="memberNumber"]`; `[data-bl-new-line][data-index="<i>"]` holding
    `[data-bl-field="lines.<i>.service"]` (a `select`, values the services' uuids, empty first
    option), `[data-bl-field="lines.<i>.quantity"]`, `[data-bl-unit-price]` (`data-value`,
    `data-basis`), `[data-bl-line-total]` (`data-value`), `[data-bl-remove-line]`; `[data-bl-add-line]`;
    `[data-bl-new-total]` (`data-value`).
  - `payment`: `[data-bl-field="mode"]` (radio buttons valued the modes' uuids, labelled their
    names, in P3's order), `[data-bl-field="amount"]`.
  - `waiver`: `[data-bl-field="how"]` (radio buttons `whole`, `part`), `[data-bl-field="amount"]`
    (only for `part`), `[data-bl-field="reason"]` (a `select`, values the reasons' ids, empty first
    option), `[data-bl-field="reasonWords"]` (only for `otherWaiverReason`).
  - `new`, `payment`, `waiver`: `[data-bl-save]` (its `disabled` state is "Create bill", "Save
    payment", "Save waiver" off), `[data-bl-close]`; `[data-bl-field-error="<field>"]` with
    `data-reason` and, for `duplicate`, `data-with`; `[data-bl-save-error]`.
- **The test set-up** `test-backend/set-up.mjs` makes payment modes named exactly "Mobile money" and
  "Insurance", and the five services by exact name, enabled, with the table's prices in modes named
  "Cash" and "Insurance" (the checks pick the first enabled service of the name with those prices).
  `test-backend/site-settings.json` keyed by `@o4-modules/billing`.

## Shapes the checks fix

- An attribute named `data-<x>` is the spec's; a money value is minor units in decimal digits
  (`"115050"`), a count likewise.
- A field's attribute may be on the input or on what holds it; a radio button is chosen by its
  `value` (its `label[for]` clicked when it has one); a list by its option's `value`.
- Text is typed with Playwright's `fill`, then a `change` event and Tab.
- Words on the page are matched with any spacing between them, either apostrophe, anywhere in the
  element named: money as M3 gives it ("KES 1,150.50"); "Payer: Cash", "Payer: not set", "Payer:
  Insurance · Mock Health Scheme A · member MOCK-M-0102", "No active visit", item 8's sentence; "Balance
  owing <money>", "Unpaid bills <n>"; "No bill for this patient."; "Bills <n>", "Billed <money>",
  "Collected <money>", "Waived <money>", "Outstanding <money>"; the tabs' and status tags' words;
  "Today"; "Bill <receipt>", "Payment: <receipt>", "Waiver: <receipt>"; "No payment."; "cash
  price"; "—"; "Consultation, Malaria rapid test ×2, Wound dressing"; "No visit"; the refusals'
  words of items 13 ("Required.", "Not an amount: digits, with up to two after the point.", "Must be
  more than 0.", "More than the balance of KES 750.50."); item 14's line; "Waiver awaiting approval:
  not counted", "Waiver rejected: not counted"; "Paid more than the total by KES 100.00"; "Could not
  load today's bills.", "Could not load this patient's bills.", "Try again", "Could not save. Nothing
  was changed."; "Record payment", "Waive", "Create bill".
- The logged-in user is the session's person's name or the user's own (`GET /session`), either.

## Where the spec was unclear, and the reading chosen

1. **The browser's zone is Africa/Nairobi** (no scenario names one; the clock cannot be fixed). A
   run that straddles midnight there (21:00 UTC) may fail; nothing in the checks guards it.
2. **Scenarios 8, 9 and 10 start from the state scenario 7 leaves** (Cash bill A with KES 400.00 paid
   in Cash), made through REST, and **scenario 14 from the bill scenario 4 makes** (an insurance payer
   set on the visit through REST; Consultation at its insurance price 800.00 and Full blood count at
   its cash price 650.00, through REST), so that each stands alone.
3. **Scenario 16's four bills** are put in the states scenarios 7, 9, 12 and 13 leave through REST
   (the same calls the data folder makes; scenario 12's waiver requested and approved by the admin),
   not through the screen; those four are checked through the screen as their own tests.
4. **Scenario 16's change** also checks Collected and Waived unchanged after the new pending bill,
   the totals still the sums over the rows afterwards, and the totals unchanged when another tab is
   shown (item 3).
5. **Scenario 13's "with the discount REJECTED through REST instead"** is the same discount,
   rejected after the pending state is checked, and the page read again.
6. **B1's "being chosen as insurance"**: when the visit's payer is set, the candidate's `payerKind`,
   `scheme` and `memberNumber` are not checked at all.
7. **B1's scheme** is compared exactly, after trimming (" Mock Health Scheme A " accepted, "mock
   health scheme a" invalid).
8. **B1's `duplicate` names the first earlier line** with that service (with three, both later
   lines name the first).
9. **B1's quantity is checked on any line with a service chosen**, also one whose service is
   refused (`noPrice` or `duplicate`); `noPrice` is checked before `duplicate`, as the table lists them.
10. **M4**: " , " is `required` (trimmed, then the comma removed, then empty); "007" is 700 and
    "1 150.50" 115050 (spaces removed).
11. **V2 keeps the scheme and member number trimmed** ("Text answers are … kept" trimmed).
    V1's `method` is only checked for values without spaces.
12. **The lists do not change the list handed in; `filterByStatus` keeps the order handed in.**
13. **D1 with offset 0 is "+0000"**: the sign always, then four digits (also "+0545", "-1000").
14. **`STATUS_RULES[i].when` is handed S1's figures** `{ total, paid, waived, balance, credit }`.
15. **A payment row's `data-mode`** is the mode's uuid or its name, either.
16. **The insurance scheme's option values** are not given: chosen by value, else by the option's
    words (the scheme's name).
17. **Scenario 3's "007 → accepted (7)"** is read in the line total too (`data-value` 350000).
18. **"The unit prices read '—'"**: `[data-bl-unit-price]` with an empty `data-value` and an empty
    `data-basis`, and "—" in its words.
19. **The credit figure** is checked only where it is above 0 (scenario 15, `data-value` 10000); in
    scenario 9 "Paid more than the total" is checked absent. Whether `[data-bl-figure="credit"]` is
    there at 0 is not checked.
20. **Scenario 18 in the chart**: while the read fails, no list, no figures and no "New bill"
    ("nothing else offered"); after letting it through, "Try again" loads the page (said only for the
    cashier page). Only a GET whose path is exactly `/ws/rest/v1/billing/bill` is failed, not
    `/billing/bill/<uuid>`; the cashier's error state has no `[data-bl-total]` and no `[data-bl-tab]`.
21. **Scenario 19's "the bill unchanged on reading again"**: no payment in the backend, and the chart,
    reloaded, shows the row and the figures as before. The answers kept: the mode's radio button
    checked and the amount "400".
22. **"By the logged-in user"** (a payment, a waiver) is the session user's display or person's name.
23. **Scenario 10's discount** is read from the bill's `discounts:default`, and, when it can be read
    alone, `GET /billing/billDiscount/<uuid>?v=full`; its amount as `discountValue` (else
    `discountAmount`); its approver by uuid (the admin user's) or by a name of the admin.
24. **Scenario 2's cash point** is read through `GET /billing/bill/<uuid>?v=full` (`cashPoint.uuid`).
25. **Row times and order**: a row's `data-created-at` is the backend's `dateCreated` in the browser's
    zone, to the minute (scenarios 7 and 17); scenario 17's "newest first" is L2 worked out from the
    backend's times and receipt numbers (three bills made within seconds share a minute, and then
    the greater receipt number as text comes first).
26. **Scenario 6**: the bill with no visit has `data-payer="noVisit"` on both pages; the chart's
    payer line has `data-kind="noVisit"` with "No active visit"; the bill is raised through REST
    without `visit` (the patient has no active visit, so the backend leaves it `null`; checked).
27. **Scenario 2's "the chart shows … one row"** is read while the new bill's panel is still open
    (item 15); so are scenario 7's row moving to Partly paid (on the All tab) and scenario 12's row.
28. **Scenario 5's "no scheme or policy number"**: the visit has no Insurance Scheme and no Insurance
    Policy Number attribute.
29. **"Remove (shown when there is more than one line)"** is checked as no `[data-bl-remove-line]`
    on the only line when the panel opens.
30. **W2 for `whole` ignores any amount left in the field; Other's words are trimmed.**
31. **P2's order** ignores letter case as lower case, then the uuids compared as text.

## What I think may be wrong in the spec

Nothing found that contradicts itself. Points a builder may trip on: `data-mode` (reading 15) and
the schemes' option values (reading 16) are not fixed by the interface; scenario 16's "after 7, 9,
12 and 13 have each run once in the same check" is met through REST (reading 3).

## What is not checked

- The look against the mockups: the tags' colours, the red balance, the layout of the panel.
- The `loading` state's words ("Loading today's bills…").
- "Could not read this patient's visit." (`[data-bl-visit-error]`): no scenario makes the visit's
  read fail.
- "The payer was saved to the visit; the bill was not created." and `WaiverNotApproved`: no scenario
  makes those calls fail.
- A half-filled panel lost when leaving the page; "Close" asking nothing (Close is pressed, not
  checked for a question).
- The data folder (`src/data/`) outside the browser, the module's rules 2 to 4 beyond what the
  scenarios see (scenario 2's bill is read back PENDING; no request is watched for the status sent).
- The settings file `test-backend/site-settings.json` itself, beyond reading it when it is there,
  and a site with other settings.
