# Spec: Pharmacy dispensing

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 19 Dec 2026 for contract 1 with amendment 1. Nothing is built. A builder builds from it without waiting for approval; the project owner judges the running app afterwards.

## Purpose

A clinician prescribes drugs as drug orders. In the pharmacy, the pharmacist needs the prescriptions waiting to be dispensed, and for each one: who it is for, what was ordered and how it is to be taken, how much has already been handed over, and the patient's recorded allergies. They dispense all of what is left or part of it; they may give another formulation of the same drug in its place, and then say what kind of substitution it was and why. When an order cannot be dispensed for now they pause it with a reason; when it will not be dispensed at all they decline it with a reason. Every one of these acts is kept as a record of what was dispensed, paused or declined, by whom, where and when. In a patient's chart, the clinician needs to see what became of their orders: dispensed in full, in part, paused or declined, and why.

This module is two pages:

- **"Dispensing"**, a page of its own reached from the app menu: the prescriptions of the last 90 days by tab (to dispense, paused, all), a search by patient, and a side panel to open a prescription and dispense, pause or decline each of its orders.
- **"Dispensing"**, a page in the patient chart: the patient's drug orders with what became of each, and the patient's record of dispensing. Read only.

**Read from and saved in the backend; nothing is mocked.** The Docker test backend (OpenMRS 2.8.10 with the FHIR module 4.3.0) keeps drug orders, reads them as FHIR MedicationRequests grouped by encounter, keeps dispensing events as FHIR MedicationDispenses (completed, on hold, declined, with a quantity, a drug, a substitution, a reason, a performer and a location), keeps each order's fulfiller status, and holds the CIEL sets of reasons and substitution types (all tried, below). It checks almost nothing of what is sent (a dispense of 0, below 0, far above what was ordered, of another drug altogether, on a declined or stopped order, a pause with no reason: all accepted, tried), so the module works out each order's status and refuses wrong answers by its own rules, in `src/clinical/`. Since nothing is mocked, the pages carry no "mocked data" band. Nothing has to be added to the test backend: the drugs, sets, order type and encounter type the scenarios use are in it already.

## What it is modelled on

Read on 19 Dec 2026 from the packages as published on the npm registry, which carry their TypeScript source, for what they give the user; nothing was copied. GitHub was not read: this work's GitHub access reaches only this repository, so whether any repository is ahead of its published package is not known.

- **OpenMRS 3's dispensing app, `@openmrs/esm-dispensing-app` 1.11.2** (repository `openmrs/openmrs-esm-dispensing`). It needs the backend's `fhir2` module (1.2 or later), on the test backend.
- **AMPATH's `@ampath/esm-dispensing-app` 1.10.0-next.1**: its package names the same repository; its source is an older copy of O3's app (no duplicate-dispense check, no print button, no visit-location filter).
- **KenyaEMR**: no dispensing app is published on npm under its name. `@kenyaemr/esm-pharmacy-app` 5.4.11 is a page of pharmacies with the users and patients assigned to each; it dispenses nothing. Which dispensing app KenyaEMR's sites run could not be found from the packages; that KenyaEMR runs O3's app is the request's statement, **not verified** here.

What O3's app gives the user:

- **A page "Dispensing"** (app menu), with tabs **Active prescriptions** and **All prescriptions**, a search by patient name or identifier, and optionally a filter by location. A **prescription** is all the drug orders of one encounter. Each row: created, patient, drugs, last dispenser, prescriber, status.
- **A prescription's status** is worked out from its orders: active if any order is active, else paused, completed, closed, cancelled, expired, in that order. An **order's status**: cancelled or completed as the backend says; expired when written more than a set number of days ago (90 by default); else closed or paused when the order's fulfiller status is declined or on hold (which the app sets after each event); else active.
- **Opening a row** shows each order (drug, dose, route, frequency, duration, quantity, refills, prescriber, instructions), the patient's allergies, conditions and diagnoses, and a **History and comments** tab of the dispensing events.
- **Dispense**: a form with the quantity, the formulation (any drug of the order's concept), the dose and schedule (editable by a setting, on by default), the dispenser (a list of providers) and the date. When the formulation differs from the ordered one, a **type of substitution** and a **reason for substitution** are required (CIEL value sets 167859 and 167862). The quantity may exceed what is left unless a setting (off by default) restricts it; with that setting, the order is completed when the total is reached.
- **Pause** and **Close**: a form with a **reason** (both from CIEL value set 168099). A paused order can still be dispensed; a closed one cannot.
- **After each event**, the order's **fulfiller status** is set in the backend: on hold after a pause, declined after a close, completed when the order is completed (by the quantity, with the restricting setting, or by a box "Complete order with this dispense", off by default).
- It also prints prescriptions, edits and deletes dispensing events (by privilege), warns of a possible duplicate dispense within 7 days, and can deduct stock.
- It has **no page in the patient chart**.

What O4's module keeps: a prescription as the orders of one encounter; the tabs and the search; each order with its dosage and quantities; the patient's allergies; dispensing in part or in full; substitution limited to the order's concept, with a type and a reason from CIEL's sets; pause and close (here called **decline**, the backend's word) with a reason from CIEL's set; a paused order still dispensable, a declined one not; the record of events; the fulfiller status set after each event. What it changes: the order's status adds **partly dispensed** and **stopped by prescriber**, and counts what is left against the quantity ordered with its refills; a dispense above what is left is always refused; the dispenser is the logged-in user, the time is now, and the dosage is the order's, not edited. What it adds: the chart page. What it leaves out is under "What it leaves out" (stock, printing, editing or deleting an event, conditions and diagnoses, location filter, duplicate check).

## Where it lives

- **A link "Dispensing" in the app menu** (`app-menu-slot`), opening the module's own page at `/openmrs/spa/pharmacy-dispensing` (`o4Routes`), with the top bar and no left menu. The path is not `dispensing`, so that a site may build O3's app beside this module.
- **A link "Dispensing" in the patient chart's left menu** (`patient-chart-dashboard-slot`, dashboard path `dispensing`), opening the module's chart page in the slot `patient-chart-dispensing-dashboard-slot`. Shown for every patient.
- **The side panel** is the module's own, on the right of the Dispensing page. A half-filled panel is lost if the user leaves the page; "Close" closes it without asking.
- **After any save**, the page reads the prescription again from the backend, and the list too; the panel shows the prescription as read back.

## What the user sees and does

Mockups 1 to 10, drawn from [mockups/mockups.html](mockups/mockups.html). Every patient, identifier, prescriber, order number and time in them is made up; the drugs and reasons are those of the test backend. "Now" in them is Monday 21 Dec 2026, 10:30, the logged-in user is "Pharmacist Mock P", and the login location is "Main Pharmacy".

| Screen or state | Picture |
| --- | --- |
| 1. Dispensing page: to dispense (the page as it opens) | [mockups/1-to-dispense.png](mockups/1-to-dispense.png) |
| 2. Dispensing page: paused; all, searched; no match; could not load | [mockups/2-tabs-search-error.png](mockups/2-tabs-search-error.png) |
| 3. A prescription open: one order partly dispensed, one awaiting, one paused | [mockups/3-prescription.png](mockups/3-prescription.png) |
| 4. Dispensing the rest, as ordered | [mockups/4-dispense.png](mockups/4-dispense.png) |
| 5. Dispensing another formulation (a substitution) | [mockups/5-substitution.png](mockups/5-substitution.png) |
| 6. Dispense: answers refused; could not save | [mockups/6-dispense-refused.png](mockups/6-dispense-refused.png) |
| 7. Pause (answer refused) and decline | [mockups/7-pause-decline.png](mockups/7-pause-decline.png) |
| 8. A prescription done: dispensed with a substitution, declined, stopped by the prescriber | [mockups/8-prescription-done.png](mockups/8-prescription-done.png) |
| 9. Patient chart: the patient's orders and record of dispensing | [mockups/9-chart.png](mockups/9-chart.png) |
| 10. Patient chart: nothing ordered; could not load | [mockups/10-chart-empty-error.png](mockups/10-chart-empty-error.png) |

Dates are shown as "Mon 21 Dec 2026", times as "10:30" (24-hour), a date and time as "Mon 21 Dec 2026, 10:30", all in the browser's time zone. A quantity is shown by rule Q2 followed by the order's quantity unit as the backend names it ("11 Tablet").

### The Dispensing page

1. **Heading** "Dispensing" and the period: "Prescriptions since <date>" (rule D1's date, "Tue 22 Sep 2026" when today is 21 Dec 2026 and `expiryDays` is 90).
2. **Search**: a text box labelled "Patient name or identifier", empty at first. As it changes, the rows and the tab counts show only the prescriptions it matches (rule L2).
3. **Three tabs**, each with its count: **To dispense**, **Paused**, **All**. The page opens on To dispense. A tab with no row says "No prescription to dispense.", "No paused prescription." or "No prescription since <date>."; but when the search is not empty and matches no prescription at all (All has no row), every tab says "No prescription matches "<text>"." instead.
4. **Rows** (rule L1), newest first: prescribed (date and time); the patient (name, and the identifier under it); drugs (the orders' drug names, rule P3, separated by "; "); prescriber (rule P3's names, separated by ", "); orders (rule P2: "2 to dispense · 1 paused", leaving out a part that is 0; "1 done"); last dispensed (rule L3: date and time, and by whom under it; "—" when nothing has been dispensed); the status as a tag (To dispense amber, Paused blue, Done green); and **Open**.
5. **Loading** shows "Loading prescriptions…". **Could not load** (mockup 2): "Could not load prescriptions." and **Try again**; no search, no tabs.
6. **Open** opens the prescription in the side panel (item 10).

### The patient chart

7. **"Dispensing"** (mockup 9): a heading, then **Orders**: the patient's drug orders (rule C1), newest first: prescribed (date and time), drug, dosage (rule T1), ordered (rule O1's quantity, with "+ <n> refill(s)" when the order has refills), dispensed, left, and the status as a tag (rule S1's label and colour, item 11). Then **Record of dispensing**: every event of those orders (rule C2), newest first: date and time, what ("Dispensed", "Paused", "Declined"), drug, quantity (for a dispense), detail (for a dispense with a substitution: "In place of <ordered drug> · <type> · <reason>"; for a pause or decline: its reason; "Not counted: recorded in another unit" for a dispense rule O1 leaves out), by whom, where. Nothing on this page can be changed: no button but **Try again**.
8. **Nothing ordered** (mockup 10): "No drug order for this patient." and "Nothing dispensed yet." (the second also when there are orders but no event).
9. **Could not load** (mockup 10): "Could not load this patient's dispensing." and **Try again**; nothing else.

### The side panel

10. **A prescription** (mockups 3 and 8). Title "Prescription". It shows the patient (name · identifier); "Prescribed <date and time> · <prescribers> · <location>" (the location left out when the backend gives none); the prescription's status tag (rule P1); and **Allergies**: a red notice listing each of the patient's active allergies as "<allergen> · <severity> · <reactions, separated by ", ">" (a part left out when the backend gives none), or "No allergy recorded." in plain text, or "Could not read this patient's allergies." in an amber notice ("Reading allergies…" while they load). Then one card per order (item 11), in rule P4's order. Button: **Close**.
11. **An order's card.** The drug (the drug's name; for an order of a concept with no drug, the concept's name and "(any formulation)"), the order number, and the status tag (rule S1): Awaiting grey, Partly dispensed amber, Paused blue, Dispensed green, Declined red, Stopped by prescriber grey, Expired grey. The dosage (rule T1). Three figures (rule O1): **Ordered** ("21 Tablet", or "30 Tablet + 1 refill: 60 Tablet in all"), **Dispensed**, **Left**. The order's events, oldest first, as in item 7 (time, what, drug and quantity or reason, detail, by whom); "Nothing dispensed yet." when there is none. A line for an order the user cannot act on: "Stopped by the prescriber. It cannot be dispensed.", "Prescribed more than <expiryDays> days ago. It cannot be dispensed.", "Declined. It cannot be dispensed again; the prescriber must write a new order.", or "Dispensed in full." Buttons, by rule A1: **Dispense**, **Pause**, **Decline**.
12. **Dispense** (mockups 4, 5 and 6). Panel title "Dispense: <drug>", with the dosage and "Left to dispense: <quantity>". It asks:
    - *Quantity* (required): text, starting as what is left (rule Q2's form, "11"), with the unit after it.
    - *Drug dispensed* (required): a `select` of rule F1's formulations, by name; it starts on the ordered drug; for an order with no drug it starts on an empty first option.
    - When the drug chosen is not the ordered one (rule F2): a blue notice "Substitution: <chosen> in place of <ordered>.", then *Type of substitution* (required) and *Reason for substitution* (required), each a `select` of rule R5's choices from the settings' sets, with an empty first option.
    - While the formulations and the lists of choices load, "Loading…"; if any of them cannot be read, "Could not read the choices for this form." and **Try again**, and no field.
    - Read only, under the fields: "Dispensed by <the logged-in user's name> at <the login location> now." (the location left out when there is none).
    Refusals of rule R1 are shown at their fields from the moment the panel opens and as the fields change ("Required.", "Not a quantity: digits, with up to two after the point.", "Must be more than 0.", "More than the 11 Tablet left to dispense.", "Not one of the choices."), and the two that stand alone above the fields ("This order can no longer be dispensed.", "Your user is not a provider, so a dispense cannot be recorded in your name."). **"Save dispense"** is off while there is any refusal. **Cancel** goes back to the prescription without saving.
13. **Pause** (mockup 7). Panel title "Pause: <drug>". It asks *Reason* (required): a `select` of rule R5's choices from the setting `pauseReasonSetUuid`, empty first option (loading and failing to read as for a dispense). A line: "A paused order can still be dispensed; dispensing it ends the pause." Refusals of rule R3, shown as for a dispense ("This order cannot be paused."). **"Save pause"**, **Cancel**.
14. **Decline** (mockup 7). Panel title "Decline: <drug>". It asks *Reason* (required), from the setting `declineReasonSetUuid`. A line: "A declined order cannot be dispensed again from this page. The prescriber must write a new order." Refusals of rule R4 ("This order cannot be declined."). **"Save decline"**, **Cancel**.
15. **Saving** an event: the event is sent (rule R2 or R6, `saveEvent`); then, when rule F3's fulfiller status after the event differs from the order's, it is set (`setFulfillerStatus`). The panel then shows the prescription as read back, and the page's list is read again. If sending the event fails, the panel stays, with "Could not save. Nothing was changed." and the answers kept. If the event was saved and setting the fulfiller status failed: the prescription is shown, with an amber notice above the orders: "The <dispense | pause | decline> was saved; the order's status in the backend was not updated."

## The rules

**Not verified by the project owner.** See "Clinical choices made for the demonstration".

All in `src/clinical/`, pure: nothing reads the clock or the backend inside; the screens pass today's date (`YYYY-MM-DD`, the browser's) where a rule needs it. **Every quantity is a whole number of hundredths** (2.5 Tablet is `250`), held as a JavaScript integer; the module never adds, subtracts or compares quantities as decimals. Date-times are `YYYY-MM-DDTHH:MM` on the browser's clock. Text answers are trimmed of spaces at both ends before they are checked or kept; a text empty after trimming is missing.

### Quantities (`src/clinical/quantity.ts`)

| # | Rule |
| --- | --- |
| Q1 | `toHundredths(value: number \| string): number`: a decimal quantity from the backend (a JSON number such as `10.0` or `2.5`, or its text) to whole hundredths, **rounded to the nearest hundredth, a half away from zero**, worked out on the decimal digits, not on a binary float: `10.0` → `1000`, `2.5` → `250`, `0.125` → `13`, `'2.675'` → `268`, `21` → `2100`, `-0.005` → `-1`. |
| Q2 | `formatQuantity(hundredths: number): string`: the shortest decimal text, no separators, no trailing zeros after the point: `1000` → `"10"`, `250` → `"2.5"`, `1234` → `"12.34"`, `5` → `"0.05"`, `0` → `"0"`, `1000000` → `"10000"`. The data folder sends `hundredths / 100` as a JSON number. |
| Q3 | `parseQuantity(text: string)` reads a typed quantity: trimmed; empty → `{ ok: false, reason: 'required' }`; not one to six digits, optionally followed by a point and one or two digits → `{ ok: false, reason: 'invalid' }`; else `{ ok: true, hundredths }`. "11", "2.5", "0.25", " 11 ", "011" are accepted (`1100`, `250`, `25`, `1100`, `1100`); "abc", "-1", "1e2", "11.005", ".5", "1,000", "11 Tablet", "1234567" are `invalid`. Zero ("0", "0.00") is accepted here; R1 refuses it. |

### An order's figures and status (`src/clinical/order.ts`)

| # | Rule |
| --- | --- |
| O1 | `orderFigures(order)` returns `{ perFill, refills, authorised, dispensed, left }` in hundredths (`refills` a count): **perFill** = the order's `quantity`; **authorised** = perFill × (1 + refills); **dispensed** = the sum of the `quantity` of the order's events that are **counted**; **left** = authorised − dispensed, but not below 0. An event is **counted** (`isCounted(event, order)`) when its `kind` is `dispensed`, its `quantity` is not `null`, and its `unitCode` equals the order's `quantityUnit.code`. |
| O2 | `sortEvents(events)`: by `at`, then by `recordedAt`, then by `uuid` (compared as text), oldest first. An order's **latest event** is the last of them that is `dispensed`, `paused` or `declined` (all are; the data folder drops other kinds). |
| D1 | `sinceDate(today: string, days: number): string`: the date `days` days before `today`, on the calendar: `('2026-12-21', 90)` → `'2026-09-22'`; `('2028-03-01', 1)` → `'2028-02-29'`; `('2027-03-01', 1)` → `'2027-02-28'`; `('2026-12-21', 0)` → `'2026-12-21'`. `isExpired(prescribedAt: string, today: string, days: number): boolean`: the date part of `prescribedAt` is before `sinceDate(today, days)`: with today `2026-12-21` and 90, `'2026-09-22T00:05'` is not expired, `'2026-09-21T23:59'` is. |
| S1 | `orderStatus(order, today, settings)`: the first line of `ORDER_STATUS_RULES` that applies, in this order: |

| Line | When | Status | Label |
| --- | --- | --- | --- |
| S1a | O1's `left` is 0, or the backend's status is `completed` | `dispensed` | Dispensed |
| S1b | the backend's status is `cancelled` or `entered-in-error` | `stopped` | Stopped by prescriber |
| S1c | the latest event (O2) is `declined` | `declined` | Declined |
| S1d | `isExpired(order.prescribedAt, today, settings.expiryDays)` | `expired` | Expired |
| S1e | the latest event is `paused` | `paused` | Paused |
| S1f | O1's `dispensed` is above 0 | `partlyDispensed` | Partly dispensed |
| S1g | otherwise | `awaiting` | Awaiting |

The backend's status `stopped` (an order whose duration has run out, tried) and `active` lead to no line before S1c; the backend's fulfiller status is not read by S1 (the module sets it, rule F3, for other programs). An order with an `authorised` of 0 is `dispensed` (S1a).

| # | The actions offered (`actionsFor(status)`), in this order |
| --- | --- |
| A1 | `awaiting` and `partlyDispensed`: `dispense`, `pause`, `decline`. `paused`: `dispense`, `decline`. Every other status: none. |

### Prescriptions and lists (`src/clinical/prescription.ts`)

| # | Rule |
| --- | --- |
| P1 | `prescriptionStatus(statuses: OrderStatus[])`: `toDispense` when any is `awaiting` or `partlyDispensed`; else `paused` when any is `paused`; else `done` (also for no order). |
| P2 | `orderCounts(statuses)`: `{ toDispense, paused, done }`: the number of `awaiting` or `partlyDispensed`; of `paused`; of the rest. Shown as "<n> to dispense · <n> paused · <n> done", leaving out each part that is 0. |
| P3 | `drugNames(prescription)`: each order's drug name (or its concept's name when it has no drug), without repeats, ordered by name ignoring letter case. `prescriberNames(prescription)`: each order's `prescriber`, without repeats, in P4's order. |
| P4 | `ordersInPrescription(orders)`: by the number formed by the last run of digits in `orderNumber` ("ORD-9" before "ORD-10"), orders with no digits last; ties by `orderNumber` compared as text, then by `uuid`. |
| L1 | `prescriptionList(prescriptions)`: by `prescribedAt`, newest first; ties by `encounterUuid`, compared as text, the greater first. `byTab(prescriptions, tab, today, settings)`: `all`, or those whose P1 status is the tab's (`toDispense`, `paused`). |
| L2 | `matchesSearch(prescription, text)`: the text trimmed and in lower case; empty matches every prescription; otherwise it matches when the patient's name in lower case contains it, or the identifier in lower case contains it. |
| L3 | `lastDispensed(prescription)`: the event of kind `dispensed` that comes last by O2 across all the prescription's orders, as `{ at, by }`; `null` when there is none. |
| C1 | `chartOrders(orders)`: by `prescribedAt`, newest first; ties by P4's order reversed (the later order number first). |
| C2 | `chartEvents(orders)`: every event of every order, each with its order, newest first (O2's order reversed). |

### Dosage (`src/clinical/dosage.ts`)

| # | Rule |
| --- | --- |
| T1 | `dosageText(dosage)`: for `{ kind: 'simple' }`: "<dose> <dose unit> · <route> · <frequency>", then " · for <duration> <duration unit>" when the duration is given, then " · as needed" when `asNeeded`. The dose is written by Q2 of Q1 (`1.0` → "1"); a part whose value is `null` is left out with its " · ". The duration unit from the backend's code: `s` seconds, `min` minutes, `h` hours, `d` days, `wk` weeks, `mo` months, `a` years, singular when the duration is 1 ("for 1 day"); any other code as written. For `{ kind: 'freeText' }`: the text. Examples: "1 Tablet · Oral · Thrice daily · for 7 days"; "2 Tablet · Oral · Thrice daily · for 5 days"; "one tablet when needed". |

### Dispense (`src/clinical/dispense.ts`)

| # | Rule |
| --- | --- |
| F1 | `formulationChoices(medications, order)`: the formulations offered: of the medications read for the order's concept, those whose `active` is true, and the ordered drug whatever its `active`; ordered by name ignoring letter case, then by uuid. |
| F2 | `isSubstitution(order, drugUuid)`: true when the order has a drug, `drugUuid` is not `null`, and it differs from the order's drug's uuid. For an order with no drug, never. |
| R1 | `dispenseRefusals(candidate, context)` returns every refusal below, **at most one per field, in the order of the fields as listed**; an empty list means the dispense may be saved. `candidate` is `{ quantity: string; drugUuid: string \| null; substitutionTypeUuid: string \| null; substitutionReasonUuid: string \| null }`; `context` is `{ status: OrderStatus; left: number; formulations: string[]; order: Order; substitutionTypes: string[]; substitutionReasons: string[]; providerUuid: string \| null }` (`formulations` the uuids of F1; the two lists the uuids of R5). |
| R2 | `dispenseToSave(candidate, context)`, called only when R1 gives none: `{ kind: 'dispensed', orderUuid, patientUuid, drugUuid, quantity, unitCode, dosageText, substitution }`: `quantity` Q3's hundredths, `unitCode` the order's `quantityUnit.code`, `dosageText` T1 of the order, `substitution` `{ typeUuid, reasonUuid }` when F2, else `null`. |

| Field | Checked in this order; the first that applies is the field's refusal |
| --- | --- |
| `order` | the status is not `awaiting`, `partlyDispensed` or `paused` → `notDispensable`. When this applies, it is the only refusal returned. |
| `provider` | `providerUuid` is `null` → `noProvider`. When this applies (and `order` does not), it is the only refusal returned. |
| `quantity` | Q3's `required` or `invalid`; 0 → `zero`; above `left` → `overLeft`. Equal to `left` is accepted. |
| `drug` | missing → `required`; not one of `formulations` → `invalid`. |
| `substitutionType` | only when F2 is true for the drug chosen: missing → `required`; not one of `substitutionTypes` → `invalid`. |
| `substitutionReason` | only when F2 is true: missing → `required`; not one of `substitutionReasons` → `invalid`. |

### Pause and decline (`src/clinical/pause-decline.ts`)

| # | Rule |
| --- | --- |
| R3 | `pauseRefusals(candidate: { reasonUuid: string \| null }, context: { status; reasons: string[]; providerUuid })`: field `order`: status not `awaiting` or `partlyDispensed` → `notPausable` (alone); `provider` → `noProvider` (alone); `reason`: missing → `required`, not one of `reasons` → `invalid`. |
| R4 | `declineRefusals(candidate, context)`: as R3, with `order`: status not `awaiting`, `partlyDispensed` or `paused` → `notDeclinable`. |
| R5 | `reasonChoices(members: { uuid; name; retired }[])`: the members not retired, ordered by name ignoring letter case, then by uuid. Used for the pause reasons, the decline reasons, the substitution types and the substitution reasons alike. |
| R6 | `statusEventToSave(kind: 'paused' \| 'declined', candidate, order)`: `{ kind, orderUuid, patientUuid, drugUuid: <the order's drug's uuid, or null>, conceptUuid: <the order's `concept.uuid`, or null>, reasonUuid }`. An order has one or the other (the data folder's Order). |

### The order's fulfiller status (`src/clinical/fulfiller.ts`)

| # | Rule |
| --- | --- |
| F3 | `fulfillerAfter(order, event, today, settings)`: S1 of the order with `event` added to its events (an event as R2 or R6 describe it, timed after every existing event; R6's has no quantity or unit, both `null`): `dispensed` → `'COMPLETED'`; `paused` → `'ON_HOLD'`; `declined` → `'DECLINED'`; any other status → `null` (cleared). The screens call `setFulfillerStatus` only when this differs from the order's `fulfillerStatus`. |

## Clinical choices made for the demonstration

Here they are mostly pharmacy practice choices. Made by the spec's author so the builder need not stop for them. **Each is not verified by the project owner.** None comes from a law, a pharmacy board's rule or a ministry's guideline read for this spec.

Sources:
- **[O3]** `@openmrs/esm-dispensing-app` 1.11.2; **[AMP]** `@ampath/esm-dispensing-app` 1.10.0-next.1 (an older copy of O3's); both as above.
- **[BE]** The test backend's FHIR module 4.3.0 on OpenMRS 2.8.10, as it answers (tried, below).
- **[CIEL]** The CIEL dictionary on Open Concept Lab, 19 Dec 2026.

| # | Choice | Source | Verified |
| --- | --- | --- | --- |
| K1 | **A prescription is the drug orders of one encounter**; the list shows those of the last `expiryDays` days (90). | [O3] groups by encounter and lists from its expiry date; [BE]'s `encountersWithMedicationRequests` query does the grouping (tried). | Not verified by the project owner. |
| K2 | **Seven order statuses** (S1), adding partly dispensed and stopped by prescriber to O3's, worked out from the events, not from the fulfiller status; three prescription statuses (P1). | [O3] active, paused, closed, completed, cancelled, expired, from the fulfiller status. The events are the record; the fulfiller status can be left behind when setting it fails (item 15) or another program records an event. "Partly dispensed" and the three-way prescription status are the module's own. | Not verified by the project owner. |
| K3 | **What may be dispensed is the quantity ordered times one plus the refills**; refills are not spaced in time. | [O3] counts refills so; [BE] keeps `numRefills` (tried). When a refill may be collected is left out. | Not verified by the project owner. |
| K4 | **A dispense is above 0 and no more than what is left; part dispensing is allowed.** | [O3] refuses more than is left only with a setting, off by default; [BE] accepts 0, −3 and 500 of 21 (tried). | Not verified by the project owner. |
| K5 | **Quantities to two places after the point** (a syrup's 2.5 mL); held as hundredths. | The module's own; [BE] keeps 2.5 (tried). | Not verified by the project owner. |
| K6 | **A substitution is another formulation of the order's concept, with a type and a reason**, both required, from CIEL 167859 and 167862. A drug of another concept is never offered. | [O3] offers the formulations of the concept and requires both; [BE] accepts a substitution with neither, and a drug of another concept (tried). | Not verified by the project owner. |
| K7 | **A pause and a decline each need a reason**, from CIEL 168099 (one set for both, as O3's default). No words of the pharmacist's own. | [O3]; [BE] accepts neither reason nor one from outside the set (tried). | Not verified by the project owner. |
| K8 | **A paused order can be dispensed, which ends the pause; a declined one cannot be dispensed, paused or declined again.** | [O3]'s rules; [BE] accepts a dispense after a decline (tried). | Not verified by the project owner. |
| K9 | **An order is expired 90 days after it was written** (`expiryDays`), and then cannot be dispensed. | [O3]'s default of 90. A country's rule on how long a prescription is valid was not read. | Not verified by the project owner. |
| K10 | **An order whose duration has run out can still be dispensed.** | [O3] does not treat the backend's `stopped` as ended; [BE] reads such an order as `stopped` and still lists it as active (tried). A pharmacist may well want the opposite; not decided by anyone. | Not verified by the project owner. |
| K11 | **An order stopped by the prescriber cannot be dispensed.** | [O3] (cancelled); [BE] accepts a dispense on it (tried). | Not verified by the project owner. |
| K12 | **The dispenser is the logged-in user's provider, at the login location, now.** No choosing another dispenser, no earlier time. | [O3] lets the user choose the dispenser and the date. Left out to keep the record honest about who entered it. | Not verified by the project owner. |
| K13 | **The dosage dispensed is the order's, as written**; the pharmacist does not edit it. | [O3] lets it be edited by default (`allowModifyingPrescription`). A change of dose is the prescriber's. | Not verified by the project owner. |
| K14 | **A dispense recorded by another program in another unit, or with no quantity, is listed but not counted** (O1). | [O3] stops with a configuration error on mixed units. The module's own. | Not verified by the project owner. |
| K15 | **The patient's active allergies are shown with the prescription**; no check of a drug against them. | [O3] shows allergies; neither checks them. | Not verified by the project owner. |
| K16 | **The chart page shows all the patient's drug orders, of any age**, read only. | The module's own: [O3] has no chart page. | Not verified by the project owner. |

## What is read and what is saved

All through `callBackend` in `src/data/`. Each function returns a promise; a failed call rejects with the backend's error. FHIR paths are under `/ws/fhir2/R4`; a `next` link of a FHIR bundle is a full URL, and the data folder follows it by its path from `/ws/fhir2/R4` on. Quantities are handed to the screens in hundredths (Q1). Date-times from the backend (`+00:00` on the test backend) are turned into the browser's time zone.

**Prescriptions and orders** (`src/data/prescriptions.ts`):

| Function | Calls | Resolves with |
| --- | --- | --- |
| `listPrescriptions(sinceDate)` | `GET /ws/fhir2/R4/Encounter?_query=encountersWithMedicationRequests&date=ge<sinceDate>&_count=100`, then each `next` link | `Prescription[]`, one per Encounter in the bundles, with its MedicationRequests (by `encounter`) and their MedicationDispenses (by `authorizingPrescription`) |
| `getPrescription(encounterUuid)` | `GET /ws/fhir2/R4/MedicationRequest?encounter=<uuid>&_revinclude=MedicationDispense:prescription&_include=MedicationRequest:encounter&_count=100` | `Prescription` |
| `listPatientOrders(patientUuid)` | `GET /ws/fhir2/R4/MedicationRequest?patient=<uuid>&_count=100` and `GET /ws/fhir2/R4/MedicationDispense?patient=<uuid>&_count=100`, each then its `next` links | `Order[]`, each with its events |

**Dispensing** (`src/data/dispenses.ts`):

| Function | Calls | Resolves with, or rejects with |
| --- | --- | --- |
| `saveEvent(save, session)` | `POST /ws/fhir2/R4/MedicationDispense` (`Content-Type: application/fhir+json`) with `{ resourceType: 'MedicationDispense', status, authorizingPrescription: [{ reference: 'MedicationRequest/<orderUuid>' }], subject: { reference: 'Patient/<patientUuid>' }, performer: [{ actor: { reference: 'Practitioner/<providerUuid>' } }], location: { reference: 'Location/<locationUuid>' }, whenHandedOver, whenPrepared }`, plus: `medicationReference: { reference: 'Medication/<drugUuid>' }` when `drugUuid`, else `medicationCodeableConcept: { coding: [{ code: <conceptUuid> }] }`; for `dispensed`: `quantity: { value: <hundredths / 100>, code: unitCode }`, `dosageInstruction: [{ text: dosageText }]`, and when `substitution`: `substitution: { wasSubstituted: true, type: { coding: [{ code: typeUuid }] }, reason: [{ coding: [{ code: reasonUuid }] }] }`; for `paused` and `declined`: `statusReasonCodeableConcept: { coding: [{ code: reasonUuid }] }`. `status` is `completed`, `on-hold` or `declined` for `dispensed`, `paused`, `declined`. `whenHandedOver` and `whenPrepared` are now, written `YYYY-MM-DDTHH:MM:SS±HH:MM`. `location` is left out when the session has none. `session` is `{ providerUuid, locationUuid }`. | the saved event's uuid |
| `setFulfillerStatus(orderUuid, code)` | `PATCH /ws/fhir2/R4/MedicationRequest/<uuid>` (`Content-Type: application/merge-patch+json`) with `{ extension: [{ url: 'http://fhir.openmrs.org/ext/medicationrequest/fulfillerstatus', valueCode: <code or null> }] }` | nothing; rejects with an `Error` named `StatusNotUpdated` |

**The dictionary and allergies** (`src/data/dictionary.ts`, `src/data/allergies.ts`):

| Function | Calls | Resolves with |
| --- | --- | --- |
| `listSetMembers(setUuid)` | `GET /ws/rest/v1/concept/<uuid>?v=custom:(setMembers:(uuid,display,retired))` | `{ uuid, name, retired }[]` in the backend's order |
| `listMedications(conceptUuid)` | `GET /ws/fhir2/R4/Medication?code=<conceptUuid>&_count=100`, then each `next` link | `Medication[]`: `{ uuid, name, strength, active }`: `name` the extension `http://fhir.openmrs.org/ext/medicine#drugName` (else `code.text`), `strength` the extension `…#strength` or `null`, `active` when `status` is `active` |
| `conceptOfDrug(drugUuid)` | `GET /ws/fhir2/R4/Medication/<uuid>` | `{ uuid, name }`: the coding with no `system` |
| `listAllergies(patientUuid)` | `GET /ws/fhir2/R4/AllergyIntolerance?patient=<uuid>` | `{ allergen, severity, reactions: string[] }[]`, those whose `clinicalStatus` is `active`: `allergen` `code.text`; `severity` the first reaction's `severity` written "Mild", "Moderate", "Severe" (else `null`); `reactions` the first reaction's manifestations' `text` |

The dispense panel finds the order's concept with `conceptOfDrug` when the order has a drug (the MedicationRequest names only the drug), then reads `listMedications` for it.

The data folder checks nothing a pure function checks; the screens run R1, R3 and R4 before calling. The shapes:

- A **Prescription**: `{ encounterUuid, prescribedAt, patient: { uuid, name, identifier }, location: string | null, orders: Order[] }`. `prescribedAt` is the Encounter's `period.start`. The Encounter's `subject.display` reads "<name> (<identifier type>: <identifier>)" (tried: "Madeup Disptrial… (OpenMRS ID: 10001W3)"): `name` is the text before the last " (", `identifier` the text after the first ": " inside the brackets, without the ")"; when the text has no brackets, `name` is the whole and `identifier` is empty. `location` is the Encounter's `location[0].location.display`. `orders` in the backend's order (the screens put them in P4's order).
- An **Order**: `{ uuid, orderNumber, encounterUuid, patientUuid, prescribedAt, prescriber, backendStatus, fulfillerStatus, drug: { uuid, name } | null, concept: { uuid, name } | null, dosage, quantity, quantityUnit: { code, name }, refills, events: DispenseEvent[] }`. From the MedicationRequest: `uuid` its `id`; `orderNumber` the `identifier` value ("ORD-318"); `encounterUuid` and `patientUuid` the uuids after "Encounter/" and "Patient/" in `encounter.reference` and `subject.reference`; `prescribedAt` `dispenseRequest.validityPeriod.start`; `prescriber` `requester.display`; `backendStatus` `status` as written; `fulfillerStatus` the `valueCode` of the extension `…/medicationrequest/fulfillerstatus`, or `null`; `drug` from `medicationReference` (uuid after "Medication/", its `display`), else `null`; `concept` from `medicationCodeableConcept` (the coding with no `system`, and `text`) when there is no drug, else `null` (read with `conceptOfDrug` when needed); `quantity` Q1 of `dispenseRequest.quantity.value` (0 when missing); `quantityUnit` its `code` and `unit`; `refills` `dispenseRequest.numberOfRepeatsAllowed` (0 when missing). `dosage` from `dosageInstruction[0]`: `{ kind: 'freeText', text }` when it has `text` and no `doseAndRate`; else `{ kind: 'simple', dose: <doseQuantity.value or null>, doseUnit: <doseQuantity.unit or null>, route: <route.text or null>, frequency: <timing.code.text or null>, duration: <timing.repeat.duration or null>, durationUnit: <timing.repeat.durationUnit or null>, asNeeded: <asNeededBoolean, false when missing> }`.
- A **DispenseEvent**: `{ uuid, orderUuid, kind: 'dispensed' | 'paused' | 'declined', at, recordedAt, drug: { uuid, name } | null, quantity: number | null, unitCode: string | null, unitName: string | null, substitution: { typeName, reasonName } | null, reason: { uuid, name } | null, by: string | null, location: string | null }`. From the MedicationDispense: `uuid` its `id`; `orderUuid` the uuid after "MedicationRequest/" in `authorizingPrescription[0].reference` (an event with none is dropped); `kind` from `status` (`completed`, `on-hold`, `declined`; any other status is dropped); `at` `whenHandedOver`; `recordedAt` the extension `http://fhir.openmrs.org/ext/medicationdispense/recorded` (else `at`); `drug` from `medicationReference`, else from `medicationCodeableConcept`'s coding with no `system` and its `text`; `quantity` Q1 of `quantity.value`, or `null`; `unitCode` and `unitName` `quantity.code` and `quantity.unit`; `substitution` when `substitution.wasSubstituted` is true, with the `text` of `type` and of `reason[0]` (each `null` when missing); `reason` `statusReasonCodeableConcept`'s coding with no `system` and its `text`; `by` `performer[0].actor.display`; `location` `location.display`.
- The logged-in user (name, provider uuid) and the login location (uuid, name) are the framework's `useSession` (`session.user.person.display`, `session.currentProvider`, `session.sessionLocation`); the chart's patient is the framework's `usePatient`.

**Nothing else is saved**: no observation, no encounter, no order. The module never changes an order but for its fulfiller status.

### Settings

O3's settings system, under `@o4-modules/pharmacy-dispensing`. Every setting has a default, so no site sees a missing-settings page in this version; the uuids are the test backend's (tried), the same as O3's defaults.

| Setting | What | Default |
| --- | --- | --- |
| `expiryDays` | D1, S1d, the list's period | `90` |
| `pauseReasonSetUuid` | R3, item 13 | `2462a9d7-61fb-4bf5-9359-aedecb8d03cb` (CIEL 168099 "Medication dispense status reason") |
| `declineReasonSetUuid` | R4, item 14 | `2462a9d7-61fb-4bf5-9359-aedecb8d03cb` (the same) |
| `substitutionTypeSetUuid` | R1, item 12 | `b9c5bca0-d026-4245-a4d2-e4c0a8999082` (CIEL 167859) |
| `substitutionReasonSetUuid` | R1, item 12 | `2de6e1be-f2dd-4ba0-9516-8a611aa2af9b` (CIEL 167862) |

### The concepts it names

Searched on 19 Dec 2026 on CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, candidates read with their set members), and in the test backend's dictionary by CIEL code. CIEL had a concept for each need, so no other dictionary was searched. The module **saves no observation**; it sends these concepts' uuids as the codes of a MedicationDispense's reason and substitution, which the backend keeps (tried).

| Use | Concept | In the test backend? | Searched with |
| --- | --- | --- | --- |
| Pause and decline reasons | CIEL 168099 "Medication dispense status reason", a set of 19: 168085 Order discontinued, 168086 Stale-dated order, 168087 Incomplete data, 1754 Medications unavailable, 168088 Religious/ethical objection, 168089 Unable to provide necessary care, 168090 Try another treatment first, 168091 Prescription/request requires clarification, 168092 Drug level too high to continue treatment, 1896 Patient currently inpatient at facility, 168093 Drug would interfere with upcoming laboratory testing, 1899 Patient currently unavailable, 168094 Mother pregnant or currently breastfeeding, 121689 Allergy, 141748 Drug Interaction (Properly Prescribed and Administered), 168095 Duplicate therapy, 168096 Suspected intolerance to drug, 168097 Surgery planned, 168098 Washout period | Yes, all 19 (uuid `2462a9d7-…`) | "dispense status reason", "prescription requires clarification", "medication on hold". CIEL 168084 "MedicationDispense status reason" (no members on Open Concept Lab, not in the test backend) turned down |
| Substitution type | CIEL 167859 "ActSubstanceAdminSubstitutionCode": 167851 Equivalent, 167852 Equivalent composition, 167853 Brand composition, 167854 Generic composition, 167855 Therapeutic alternative, 167856 Therapeutic brand, 167857 Therapeutic generic, 167858 Formulary substitution, 1107 None | Yes (uuid `b9c5bca0-…`) | "substitution type", "substitution reason" |
| Substitution reason | CIEL 167862 "SubstanceAdminSubstitutionReason": 163057 Continue previous treatment, 167860 Formulary policy, 165183 Supplies not available, 167861 Regulatory requirement | Yes (uuid `2de6e1be-…`) | "substitution reason" |
| Dispense status (not used) | CIEL 167157 "Medication dispense status" (a set including 167154 On hold) | Yes | "dispense status", "medication on hold". Not used: the status is the MedicationDispense's own field |
| Quantity units, doses, routes, frequencies | Those of the order (CIEL 1513 Tablet, 160240 Oral, 160866 Thrice daily in the scenarios) | Yes | — (read from the order; the module names none) |

**New concepts production would need:** none.

## Backend assumptions, tried

On 19 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0: OpenMRS 2.8.10, `fhir2` 4.3.0, `webservices.rest` 3.6.0, started on this machine for this spec), with [`try-backend.sh`](try-backend.sh) (curl and jq, as the admin; each run makes a new made-up patient "Madeup Disptrial<letters>" with a visit, encounters and drug orders, and prints one line per trial, T0 to T45). It was run several times while the trials were added; the results below are those of the last run, and a run after it gave the same answers. What was made (patients, visits, encounters, orders, dispensing events, an allergy) stays on that local backend only.

| Assumption | Result |
| --- | --- |
| The backend can read drug orders and dispensing events as FHIR. | **Tried and true:** `fhir2` 4.3.0; its capability statement lists MedicationRequest (search by `encounter`, `patient`, `status`, `fulfillerStatus`, …), MedicationDispense (`patient`, `prescription`, `context`), Medication (`code`), Encounter with the operation `encountersWithMedicationRequests`. No separate dispensing module is installed or needed. |
| Drug orders with a quantity, unit and refills can be made through REST (for the checks). | **Tried and true** (T1): `POST /order` with `type: drugorder`, simple dosing, `quantity`, `quantityUnits`, `numRefills`; order numbers "ORD-<n>". **An outpatient order with no quantity is refused** (T2, HTTP 400), so every outpatient order has one. A second active order of the same drug for the patient is refused (HTTP 500, `Order.cannot.have.more.than.one`; seen in an earlier run, when two trials used the same drug, and not kept in the script): each scenario's prescriptions use different drugs. |
| An order reads as a MedicationRequest with its drug, dosage, quantity, refills, prescriber and date. | **Tried and true** (T3): `medicationReference` (display "Amoxicillin 500mg"), `dosageInstruction[0]` with `doseAndRate[0].doseQuantity`, `route.text`, `timing.code.text`, `timing.repeat.duration` and `durationUnit` (`d`); `dosageInstruction[0].text` is `null` for simple dosing; `dispenseRequest.quantity` (`value` 21.0, `unit` "Tablet", `code` the unit concept's uuid), `numberOfRepeatsAllowed`, `validityPeriod.start` (the order's date activated); `requester.display` the provider's name; `identifier[0].value` the order number. |
| An order for a concept with no drug can be made, and reads with the concept. | **Tried and true** (T36, T40): `medicationCodeableConcept` with `text` "Azithromycin" and the concept's uuid, no `medicationReference`. |
| The prescriptions of a period can be listed, grouped by encounter, with their orders and dispensing events. | **Tried and true** (T4, T29, T38): `Encounter?_query=encountersWithMedicationRequests&date=ge<date>&_count=<n>` answers a bundle of Encounters, their MedicationRequests and MedicationDispenses. With `date` and no `status`, encounters before the date are left out (T38) and done ones are kept. Newest first, with a `total` and a `next` link (T35). The Encounter's `subject.display` reads "<name> (OpenMRS ID: <identifier>)" (T3). |
| The list's `status=ACTIVE` leaves out finished prescriptions. | **Tried; not relied on:** it leaves out an encounter whose only order is completed (T31), but keeps one whose orders are completed, declined and cancelled (a declined order still reads `active`, T30), and one whose only order's duration has run out (T34). The module reads without `status` and works the statuses out itself (S1, P1). |
| One prescription can be read with its encounter and events. | **Tried and true** (T3): `MedicationRequest?encounter=<uuid>&_revinclude=MedicationDispense:prescription&_include=MedicationRequest:encounter`. |
| A patient's orders and events can be read. | **Tried and true:** `MedicationRequest?patient=` (T5), `MedicationDispense?patient=` (T25, total 19 after the trials; each with `whenHandedOver`, the `recorded` extension, `performer[0].actor.display` "Super User", `location.display` "Main Pharmacy", `medicationReference.display`, `authorizingPrescription`, `quantity`). `MedicationDispense?prescription=` works too (T25). **`MedicationRequest?patient=…&status=active` fails** (HTTP 500, T21): the module never sends `status` to it. The REST resource `medicationdispense?patient=` answers HTTP 400 (T26): the module uses FHIR only. |
| A dispense in another unit than the order's is kept as sent (for scenario 14). | **Tried and true** (T45): `quantity.code` the Box concept on an order in Tablet, read back with `unit` "Box". The backend does not refuse it; O1 does not count it. |
| A dispense in part, with the dispenser, location and time, can be saved (`POST MedicationDispense`, `completed`). | **Tried and true** (T6), read back as sent. Times must be written with a colon in the offset (`+00:00`): `+0000` is refused (HTTP 400, first run). |
| A substitution with a type and a reason is kept. | **Tried and true** (T7): `substitution.wasSubstituted`, `type` and `reason[0]` read back with their concepts' names. |
| The backend refuses a substitution with no type or reason, a drug of another concept, a quantity of 0, below 0, of 2.5 or above what was ordered, a dispense with no quantity, no performer, no prescription, or handed over in the future. | **Tried and false: all accepted** (T8 to T13); 2.5 is kept as 2.5. Hence R1. |
| A pause (`on-hold`) and a decline (`declined`) with a reason from CIEL 168099 are kept. | **Tried and true** (T14, T16): `statusReasonCodeableConcept` read back with the reason's name. |
| The backend refuses a pause with no reason, a reason outside the set, or a dispense after a decline. | **Tried and false: all accepted** (T15, T17, T18). Hence R3, R4, A1. |
| A pause or decline of an order with no drug can name the order's concept. | **Tried and true** (T43): with `medicationCodeableConcept`, read back with its `text`. A dispense of such an order as a drug of that concept: accepted (T43). |
| The order's fulfiller status can be set (`PATCH MedicationRequest`, merge patch of the extension). | **Tried and true** (T19) with `ON_HOLD`, `DECLINED`, `COMPLETED`; read back through FHIR and through REST (`order.fulfillerStatus`). A lower-case code or another word: HTTP 500 (T19). **`COMPLETED` turns the request's `status` to `completed`** (T20); `ON_HOLD` and `DECLINED` leave it `active` (T19, T30). **Clearing:** `valueCode: null` clears it (T39); an empty `extension` list does not (T39). Searching by `fulfillerStatus=ON_HOLD` works (T21). |
| A prescriber's stop shows in the order. | **Tried and true** (T22): a DISCONTINUE order through REST turns the order's `status` to `cancelled`; the DISCONTINUE order is not a MedicationRequest (HTTP 404). The backend **accepts a dispense on the stopped order** (T23). Hence S1b and A1. |
| An order whose duration has run out reads as ended. | **Tried:** an order dated 20 days ago for 7 days reads `stopped` (T32); one dated 120 days ago too (T24); an order with no duration, 20 days old, reads `active` (T33). Both `stopped` ones accept a dispense (T24). The module does not treat `stopped` as ended (K10). |
| An order can be dated in the past (for the checks of expiry). | **Tried and true** (T24, T32): `dateActivated` in the past is kept as `validityPeriod.start`; `authoredOn` is the day it was made. |
| The formulations of a drug's concept can be listed. | **Tried and true** (T27, T41): `Medication/<drug uuid>` gives the concept's uuid as the coding with no `system`; `Medication?code=<concept uuid>` lists 7 for Amoxicillin, each with `status` `active` and the extensions `…#drugName` ("Amoxicillin 250mg") and `…#strength`; `code.text` is the concept's name, not the drug's. **Not tried:** how a retired drug reads (assumed `status` `inactive`; F1 leaves it out unless it is the ordered drug). |
| The reasons and substitution types are in the test backend. | **Tried and true:** CIEL 168099 (19 members), 167859 (9), 167862 (4), at the uuids of the settings' defaults; as REST set members (T42) and as a FHIR ValueSet (T42). The module reads REST set members. |
| The patient's allergies can be read. | **Tried and true** (T44): `AllergyIntolerance?patient=` with none (total 0), then after `POST /patient/<uuid>/allergy` (CIEL 162297 Penicillins, severe, rash): `code.text` "Penicillins", `reaction[0].severity` "severe", manifestation "Rash", `clinicalStatus` "active". |
| A dispensing event can be edited and deleted. | **Tried and true** (T28, PUT and DELETE). **Not used**: the module neither edits nor deletes. |
| The logged-in user is a provider. | **Tried and true for the admin** (T0: `session.currentProvider`). For a user with no provider, R1's `noProvider` applies; **not tried** with such a user. |
| The framework gives the logged-in user, the login location and the chart's patient without a call by the module. | **Not tried here:** `useSession` and `usePatient` are used so by modules in this repository (billing, mortuary). |
| A link in `app-menu-slot` opens a module's own screen; a page in `patient-chart-dashboard-slot` opens in the chart. | **Not tried here:** the billing, theatre scheduling and mortuary modules here use both, with their checks run. |
| The admin's privileges are enough for every call. | **Tried and true** for the admin. **Not tried** for a pharmacist's role with fewer privileges. |

## Rules (the module's own)

1. Quantity, status, list, dosage, refusal and fulfiller rules are pure functions in `src/clinical/`: Q1 to Q3, O1, O2, D1, S1, A1, P1 to P4, L1 to L3, C1, C2, T1, F1 to F3, R1 to R6. `ORDER_STATUS_RULES` is one table in the code, each line naming its rule.
2. Only `src/data/` calls the backend. Quantities cross into the module through Q1 and out as hundredths / 100, in `src/data/` only; no screen does arithmetic on quantities.
3. No executed strings. Every text through translations. Synthetic data only.
4. The module never sends an event that R1, R3 or R4 refuses, and never changes an order but for its fulfiller status (F3).

## Scenarios

The browser's clock is **not** fixed: events are timed by the browser's clock and the backend keeps them; "today" is the real date. The site is built with the module's site settings (the defaults). "The logged-in user" is the test backend's admin, whose provider is "Super User", logged in at a location chosen by the check (the scenarios read it back from the session).

Each browser scenario makes its own made-up patient through REST (as `try-backend.sh` does: an OpenMRS ID from idgen, given name "Madeup", family name "Dispcheck" and six random letters) with an active "Facility Visit", an "Order" encounter 10 minutes before now with the admin's provider, and drug orders in it (`POST /order`, outpatient care setting, the admin's provider as orderer, simple dosing, route Oral, frequency "Thrice daily", unit Tablet, all as in `try-backend.sh`'s T1). **Prescription A** is three orders, made in this order:

| Order | Drug (test backend) | Dose | Duration | Quantity | Refills |
| --- | --- | --- | --- | --- | --- |
| A1 | Amoxicillin 500mg | 1 Tablet | 7 days | 21 Tablet | 0 |
| A2 | Acetaminophen 325 mg | 2 Tablet | 5 days | 30 Tablet | 1 |
| A3 | Advil 400mg | 1 Tablet | 5 days | 15 Tablet | 0 |

Since the Dispensing page lists every prescription of the period on that backend, a scenario on it first types its patient's family name into the search.

1. **The entries are there.** The app menu holds "Dispensing"; choosing it opens `/openmrs/spa/pharmacy-dispensing` on the To dispense tab, with "Prescriptions since <D1 of today and 90>". A patient's chart has "Dispensing" in its left menu, opening the module's chart page.
2. **A new prescription is listed.** Prescription A. Searched: To dispense shows one row: status `toDispense`, `data-to-dispense` 3, `data-paused` 0, `data-done` 0; drugs "Acetaminophen 325 mg; Advil 400mg; Amoxicillin 500mg"; prescriber "Super User"; last dispensed "—"; orders "3 to dispense". Paused shows "No paused prescription." (the search matches a prescription, but none paused); All shows the row. Searching "zzz-no-such-patient": every tab says "No prescription matches "zzz-no-such-patient"."
3. **The prescription open.** "Open": the panel shows the patient's name and identifier, "Allergies" with "No allergy recorded.", and three cards in the order A1, A2, A3. A1: "1 Tablet · Oral · Thrice daily · for 7 days", Ordered "21 Tablet", Dispensed "0 Tablet", Left "21 Tablet", status Awaiting, "Nothing dispensed yet.", buttons Dispense, Pause, Decline. A2: "2 Tablet · Oral · Thrice daily · for 5 days", Ordered "30 Tablet + 1 refill: 60 Tablet in all", Left "60 Tablet".
4. **A part dispense.** On A1, "Dispense": the quantity starts as "21", the drug as "Amoxicillin 500mg", no substitution field; "Dispensed by Super User at <login location> now." Quantity "10", "Save dispense": the panel shows the prescription; A1 is Partly dispensed, Dispensed "10 Tablet", Left "11 Tablet", one event "Dispensed · 10 Tablet · Amoxicillin 500mg" by "Super User". The row's last dispensed is today. Read through FHIR: one MedicationDispense, `completed`, `quantity.value` 10, `quantity.code` the Tablet uuid, `medicationReference` Amoxicillin 500mg, `performer` the admin's provider, `location` the login location, no `substitution`; A1's fulfiller status is still none.
5. **Dispense: answers refused.** On A1 after 4 (left 11): "" → `quantity` `required`; "abc", "-1", "1e2", "11.005", ".5", "1,000" → `invalid`; "0" → `zero`; "11.01" and "12" → `overLeft` ("More than the 11 Tablet left to dispense."); "11" and "2.5" accepted. "Save dispense" is off while any refusal shows.
6. **A substitution.** On A1 after 4, "Dispense": the drug `select` offers exactly the active Medications of Amoxicillin's concept as read through FHIR (`Medication?code=71160AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`), by name, and not Advil 400mg. Choosing "Amoxycilline Co 500mg": the notice "Substitution: Amoxycilline Co 500mg in place of Amoxicillin 500mg.", `substitutionType` and `substitutionReason` refused `required`; with "Generic composition substitution" and "Supplies not available" and quantity "11": "Save dispense" on. After it: A1 is Dispensed, Left "0 Tablet", no button, the line "Dispensed in full."; its second event shows "In place of Amoxicillin 500mg · Generic composition substitution · Supplies not available". Read through FHIR: the event's `substitution` has those two concepts; A1's fulfiller status is `COMPLETED` and its `status` `completed`. Choosing "Amoxicillin 500mg" again before saving removes the notice and the two fields.
7. **A pause.** Prescription A; on A3, "Pause": `reason` refused `required`; with "Prescription/request requires clarification", "Save pause": A3 is Paused, with buttons Dispense and Decline and no Pause; its event "Paused · Prescription/request requires clarification". The prescription is still To dispense (A1, A2 awaiting). Read through FHIR: an `on-hold` MedicationDispense with that reason; A3's fulfiller status `ON_HOLD`.
8. **A paused prescription.** A patient whose prescription is A3 alone, paused as in 7: the row is under Paused, not under To dispense; orders "1 paused".
9. **Dispensing a paused order.** After 7, on A3, "Dispense" "5": A3 is Partly dispensed, and its fulfiller status is cleared (none, read through FHIR). Then "Dispense" "10": Dispensed, fulfiller `COMPLETED`.
10. **A decline.** Prescription A; on A2, "Decline", reason "Medications unavailable", "Save decline": A2 is Declined, no button, the line "Declined. It cannot be dispensed again; the prescriber must write a new order."; fulfiller `DECLINED`; the backend's `status` still `active`. After A1 is dispensed in full (21) and A3 declined too, the prescription is Done: under All only, orders "3 done".
11. **Stopped by the prescriber.** Prescription A, then A3 discontinued through REST (as T22): A3 is "Stopped by prescriber" (`data-status` `stopped`, `data-backend-status` `cancelled`), no button, the line "Stopped by the prescriber. It cannot be dispensed."
12. **An order whose duration has run out.** A patient with one order of Albendazole Co 400mg, 1 Tablet for 7 days, 21 Tablet, dated 20 days ago in an encounter 20 days ago (as T32): it is listed (searched) under To dispense; the order reads Awaiting (`data-backend-status` `stopped`) with Dispense, Pause, Decline.
13. **Expired.** A patient with one order of Acetaminophen 325 mg dated 120 days ago in an encounter 120 days ago (as T24): not listed on any tab (searched); in the chart it is Expired.
14. **An event in another unit.** Prescription A, with a dispense of A1 posted through FHIR with `quantity` `{ value: 1, code: "162396AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" }` (CIEL 162396 Box, as T45): the event is listed with "Not counted: recorded in another unit" (`data-counted` `false`), Dispensed "0 Tablet", A1 still Awaiting.
15. **An order of a concept with no drug.** A patient with one order of the concept Azithromycin (CIEL 71780) and no drug (as T36), quantity 6 Tablet: the card's drug reads "Azithromycin (any formulation)"; "Dispense": the drug `select` starts on its empty option, `drug` refused `required`; choosing "Azithromycin" asks no substitution; "Save dispense" with 6: Dispensed. Read through FHIR: `medicationReference` that drug.
16. **Allergies.** A patient with Prescription A and a drug allergy made through REST (CIEL 162297 Penicillins, severe, rash, as T44): the panel's red notice reads "Penicillins · Severe · Rash". With the check making `GET AllergyIntolerance` fail (HTTP 500): "Could not read this patient's allergies." in an amber notice, and the orders can still be dispensed.
17. **The chart.** A patient with Prescription A after 4, 7 and 10's decline of A2: "Dispensing" in the chart lists three orders, each with its status (Partly dispensed, Declined, Paused) and figures; the record lists three events newest first (the decline, the pause, the dispense); there is no Dispense, Pause or Decline button on the page.
18. **The chart, nothing ordered.** A patient with no drug order: "No drug order for this patient." and "Nothing dispensed yet."
19. **Could not load.** With the check making `GET …/Encounter?_query=encountersWithMedicationRequests…` fail (HTTP 500): "Could not load prescriptions." and "Try again", no search, no tabs; letting the request through, "Try again" loads the page. In the chart, with `GET …/MedicationRequest?patient=…` made to fail: "Could not load this patient's dispensing." and "Try again".
20. **Could not save.** With `POST …/MedicationDispense` made to fail: "Could not save. Nothing was changed." in the panel, the answers kept, and no new event on reading again. With the `POST` let through and `PATCH …/MedicationRequest/<uuid>` made to fail, on A1 dispensing 21: the prescription shows A1 Dispensed with the amber notice "The dispense was saved; the order's status in the backend was not updated."
21. **Quantities, pure.** Q1, Q2 and Q3: every example of their rows.
22. **Statuses, pure.** O1 with refills (30 and 1 → authorised 6000), with an event in another unit and one with no quantity (not counted); O2 ties by `recordedAt` then `uuid`. S1 on: nothing (awaiting); 1000 of 2100 (partlyDispensed); 2100 of 2100 (dispensed); 2200 of 2100 (dispensed, left 0); backend `completed` with nothing dispensed (dispensed); backend `cancelled` (stopped), `entered-in-error` (stopped), `stopped` (awaiting); latest event paused (paused); paused then dispensed in part (partlyDispensed); declined (declined); declined then dispensed by another program (partlyDispensed: the latest event decides); prescribed 91 days before today with 90 (expired), 90 days (awaiting); expired and declined (declined); fully dispensed and cancelled (dispensed). `ORDER_STATUS_RULES` is exactly S1a to S1g in that order. A1 for each of the seven statuses. P1, P2 on mixed lists and on none.
23. **Refusals, pure.** R1, R3 and R4 give every refusal of their tables, in field order, one per field; `order` alone; `provider` alone; `substitutionType` and `substitutionReason` only when F2. F1 leaves out an inactive formulation unless it is the ordered drug, and orders by name ignoring case; F2 for an order with no drug is false. R2 and R6 give their shapes. F3: a dispense that reaches `authorised` → `COMPLETED`; a part dispense after a pause → `null`; a pause → `ON_HOLD`; a decline → `DECLINED`.
24. **Lists, dates and dosage, pure.** D1's examples; L1's order and ties; L2 on a name ("disp" matches "Madeup Dispcheckabc"), on an identifier ("10001" matches "10001W3"), with spaces around, and empty; L3 across orders; P3 without repeats and by name; P4 ("ORD-9" before "ORD-10", no digits last); C1, C2; R5 leaves out retired members and orders by name; T1's examples, a duration of 1 day ("for 1 day"), `asNeeded`, a missing route, the code `wk`.

### Check plan

| Scenarios | Kind |
| --- | --- |
| Q1 to Q3, O1, O2, D1, S1, A1, P1 to P4, L1 to L3, C1, C2, T1, F1 to F3, R1 to R6; 21 to 24 | Tests of the pure functions of `src/clinical/`. No browser, no backend. |
| 1 to 20 | Browser scenarios against the full site with the module's site settings, on the Docker test backend. |

## The interface a checks session needs

Fixed by this spec. A builder that must change a name says so in a section "Built: what the builder states" at the end of this file; a builder that finds a scenario contradicting a rule says so there, and the rule wins.

- **Module:** folder `pharmacy-dispensing`, package `@o4-modules/pharmacy-dispensing`, `"o4Contract": 1`, `"o4Check": { "siteSettings": "test-backend/site-settings.json" }` (no set-up script: the test backend needs nothing added).
- **Routes** (`src/routes.json`):
  - `o4Routes`: `[{ "path": "pharmacy-dispensing", "component": "dispensingPage" }]`.
  - `extensions`: `{ "name": "pharmacy-dispensing-app-menu-link", "slot": "app-menu-slot", "component": "dispensingAppMenuLink" }`, link text **"Dispensing"**; `{ "name": "pharmacy-dispensing-chart-entry", "slot": "patient-chart-dashboard-slot", "component": "dispensingChartEntry", "meta": { "slot": "patient-chart-dispensing-dashboard-slot", "path": "dispensing" } }`, link text **"Dispensing"**; `{ "name": "pharmacy-dispensing-chart-page", "slot": "patient-chart-dispensing-dashboard-slot", "component": "dispensingChartPage" }`.
- **Addresses:** `/openmrs/spa/pharmacy-dispensing`; the chart page at `/openmrs/spa/patient/<uuid>/chart/dispensing`.
- **Settings:** under `@o4-modules/pharmacy-dispensing`: `expiryDays`, `pauseReasonSetUuid`, `declineReasonSetUuid`, `substitutionTypeSetUuid`, `substitutionReasonSetUuid`.
- **Button and link texts the scenarios press:** "Dispensing" (menu, and chart link), the tabs "To dispense", "Paused", "All", the row action "Open", "Try again", in the panels "Dispense", "Pause", "Decline", "Save dispense", "Save pause", "Save decline", "Cancel", "Close". The search box is labelled "Patient name or identifier". The fields are labelled "Quantity", "Drug dispensed", "Type of substitution", "Reason for substitution", "Reason".
- **On both pages.** Everything inside `[data-pd]`, with `data-page` `pharmacy` or `chart` and `data-state` `loading`, `ready` or `error`.
- **The Dispensing page** (`data-page="pharmacy"`):
  - `[data-pd-since]` with `data-date` (`YYYY-MM-DD`, D1).
  - `input[data-pd-search]`.
  - Tabs `[data-pd-tab="toDispense|paused|all"]` with `data-count` (after the search) and `aria-selected`; the shown table `table[data-pd-list="prescriptions"]`, or `[data-pd-empty="<tab>"]` with `data-search` (the trimmed search text, or empty) when it has no row.
  - `[data-pd-error]` and `[data-pd-retry]` when the prescriptions could not be read.
  - Rows `tr[data-pd-prescription]`, each with `data-encounter-uuid`, `data-patient-uuid`, `data-identifier`, `data-prescribed-at` (`YYYY-MM-DDTHH:MM`), `data-status` (P1: `toDispense`, `paused`, `done`), `data-to-dispense`, `data-paused`, `data-done` (P2), `data-last-dispensed-at` (L3's `at`, or empty), and `[data-pd-open]`.
- **The side panel** (inside `[data-pd]`): `[data-pd-panel="prescription|dispense|pause|decline"]` with `data-encounter-uuid` and `data-order-uuid` (empty for `prescription`).
  - `prescription`: `[data-pd-patient]` with `data-uuid` and `data-identifier`; `[data-pd-prescription-status]` with `data-status`; `[data-pd-allergies]` with `data-state` (`loading`, `none`, `some`, `error`), holding `[data-pd-allergy]` per allergy with `data-allergen` and `data-severity` (as shown, or empty); `[data-pd-status-not-updated]` with `data-kind` (`dispensed`, `paused`, `declined`) after item 15's partial failure; order cards `[data-pd-order]` (item 11), each with `data-uuid`, `data-order-number`, `data-drug-uuid` (or empty), `data-concept-uuid` (or empty), `data-status` (S1), `data-backend-status`, `data-fulfiller-status` (or empty), `data-per-fill`, `data-refills`, `data-authorised`, `data-dispensed`, `data-left` (hundredths but `data-refills`), `data-unit` (the unit's code); inside it `[data-pd-dosage]` (T1's text), events `[data-pd-event]` (below), `[data-pd-order-note]` with `data-note` (`stopped`, `expired`, `declined`, `dispensed`) when it has item 11's line, and the buttons `[data-pd-dispense]`, `[data-pd-pause]`, `[data-pd-decline]`, present only where A1 offers them. `[data-pd-close]`.
  - **An event** `[data-pd-event]` (on both pages): `data-uuid`, `data-order-uuid`, `data-kind` (`dispensed`, `paused`, `declined`), `data-at` (`YYYY-MM-DDTHH:MM`), `data-drug-uuid` (or empty), `data-quantity` (hundredths, or empty), `data-counted` (`true` or `false`, O1), `data-substituted` (`true` or `false`), `data-reason` (the reason's concept uuid, or empty).
  - `dispense`: `[data-pd-left]` with `data-value` (hundredths); `[data-pd-field="quantity"]` (text); `[data-pd-field="drug"]` (a `select`, option values the medications' uuids, an empty first option only when the order has no drug); `[data-pd-substitution]` (the notice) and `[data-pd-field="substitutionType"]`, `[data-pd-field="substitutionReason"]` (each a `select`, option values the concepts' uuids, empty first option), all three present only when F2; `[data-pd-dispenser]` with `data-provider-uuid` and `data-location-uuid` (or empty).
  - `dispense`, `pause`, `decline`: `[data-pd-choices-error]` and `[data-pd-retry]` when the choices could not be read (then no `[data-pd-field]`).
  - `pause`, `decline`: `[data-pd-field="reason"]` (a `select`, option values the concepts' uuids, empty first option).
  - Every panel but `prescription`: `[data-pd-save]`, `[data-pd-cancel]`; `[data-pd-field-error="<field>"]` with `data-reason` (`required`, `invalid`, `zero`, `overLeft`, `notDispensable`, `notPausable`, `notDeclinable`, `noProvider`); the refusals of `order` and `provider` as `[data-pd-field-error="order"]` and `[data-pd-field-error="provider"]` above the fields; `[data-pd-save-error]` with `data-name` (the error's name) when `saveEvent` rejects.
- **The chart page** (`data-page="chart"`): `table[data-pd-list="orders"]` with rows `tr[data-pd-order-row]` carrying the same attributes as an order card (`data-uuid` to `data-unit`, and `data-prescribed-at`), or `[data-pd-empty="orders"]`; `table[data-pd-list="events"]` with rows `tr[data-pd-event]`, or `[data-pd-empty="events"]`; `[data-pd-error]` and `[data-pd-retry]` when it could not be read. No `[data-pd-dispense]`, `[data-pd-pause]` or `[data-pd-decline]` anywhere on it.
- **The clinical folder.** Nothing reads the clock or the backend inside. `OrderStatus` is `'awaiting' | 'partlyDispensed' | 'paused' | 'dispensed' | 'declined' | 'stopped' | 'expired'`. `settings` here is `{ expiryDays: number }`.
  - `src/clinical/quantity.ts`: `toHundredths(value: number | string): number` (Q1), `formatQuantity(hundredths: number): string` (Q2), `parseQuantity(text: string): { ok: true; hundredths: number } | { ok: false; reason: 'required' | 'invalid' }` (Q3).
  - `src/clinical/order.ts`: `orderFigures(order: Order): { perFill: number; refills: number; authorised: number; dispensed: number; left: number }` (O1); `isCounted(event: DispenseEvent, order: Order): boolean` (O1); `sortEvents(events: DispenseEvent[]): DispenseEvent[]` (O2); `sinceDate(today: string, days: number): string` and `isExpired(prescribedAt: string, today: string, days: number): boolean` (D1); `ORDER_STATUS_RULES` as `[{ rule: 'S1a', status: 'dispensed' }, { rule: 'S1b', status: 'stopped' }, { rule: 'S1c', status: 'declined' }, { rule: 'S1d', status: 'expired' }, { rule: 'S1e', status: 'paused' }, { rule: 'S1f', status: 'partlyDispensed' }, { rule: 'S1g', status: 'awaiting' }]`, each with a `when(order, today, settings)` function; `orderStatus(order: Order, today: string, settings): OrderStatus` (S1); `actionsFor(status: OrderStatus): ('dispense' | 'pause' | 'decline')[]` (A1). `Order` and `DispenseEvent` are the data folder's shapes above.
  - `src/clinical/prescription.ts`: `prescriptionStatus(statuses: OrderStatus[]): 'toDispense' | 'paused' | 'done'` (P1); `orderCounts(statuses: OrderStatus[]): { toDispense: number; paused: number; done: number }` (P2); `drugNames(prescription: Prescription): string[]` and `prescriberNames(prescription: Prescription): string[]` (P3); `ordersInPrescription(orders: Order[]): Order[]` (P4); `prescriptionList(prescriptions: Prescription[]): Prescription[]` and `byTab(prescriptions: Prescription[], tab: 'toDispense' | 'paused' | 'all', today: string, settings): Prescription[]` (L1); `matchesSearch(prescription: Prescription, text: string): boolean` (L2); `lastDispensed(prescription: Prescription): { at: string; by: string | null } | null` (L3); `chartOrders(orders: Order[]): Order[]` (C1); `chartEvents(orders: Order[]): { event: DispenseEvent; order: Order }[]` (C2).
  - `src/clinical/dosage.ts`: `dosageText(dosage: Order['dosage']): string` (T1).
  - `src/clinical/dispense.ts`: `formulationChoices(medications: { uuid: string; name: string; strength: string | null; active: boolean }[], order: Order): { uuid: string; name: string }[]` (F1); `isSubstitution(order: Order, drugUuid: string | null): boolean` (F2); `dispenseRefusals(candidate, context): Refusal[]` (R1, shapes as in its row); `dispenseToSave(candidate, context): { kind: 'dispensed'; orderUuid: string; patientUuid: string; drugUuid: string; quantity: number; unitCode: string; dosageText: string; substitution: { typeUuid: string; reasonUuid: string } | null }` (R2).
  - `src/clinical/pause-decline.ts`: `pauseRefusals(candidate: { reasonUuid: string | null }, context: { status: OrderStatus; reasons: string[]; providerUuid: string | null }): Refusal[]` (R3); `declineRefusals(candidate, context): Refusal[]` (R4, the same shapes); `reasonChoices(members: { uuid: string; name: string; retired: boolean }[]): { uuid: string; name: string }[]` (R5); `statusEventToSave(kind: 'paused' | 'declined', candidate: { reasonUuid: string }, order: Order): { kind: 'paused' | 'declined'; orderUuid: string; patientUuid: string; drugUuid: string | null; conceptUuid: string | null; reasonUuid: string }` (R6).
  - `src/clinical/fulfiller.ts`: `fulfillerAfter(order: Order, event: { kind: 'dispensed' | 'paused' | 'declined'; quantity: number | null; unitCode: string | null }, today: string, settings): 'COMPLETED' | 'ON_HOLD' | 'DECLINED' | null` (F3).
  - A **Refusal** is `{ field: string; reason: string }`, with the field names of R1, R3 and R4's tables (`order`, `provider`, `quantity`, `drug`, `substitutionType`, `substitutionReason`, `reason`).
- **The data folder.** `src/data/prescriptions.ts` exports `listPrescriptions`, `getPrescription`, `listPatientOrders`; `src/data/dispenses.ts` exports `saveEvent`, `setFulfillerStatus`; `src/data/dictionary.ts` exports `listSetMembers`, `listMedications`, `conceptOfDrug`; `src/data/allergies.ts` exports `listAllergies`; all as in "What is read and what is saved". `saveEvent`'s `save` is R2's or R6's result; it reads `drugUuid`, `conceptUuid` (R6 only), and the rest by `kind`.

## Test set-up

Under amendment 1, in the module's own `test-backend/` folder:

- **`test-backend/site-settings.json`**, keyed by `@o4-modules/pharmacy-dispensing`, holding the defaults.
- **No set-up script.** The test backend already holds what the scenarios use (tried): the drugs Amoxicillin 500mg, Amoxycilline Co 500mg, Acetaminophen 325 mg, Advil 400mg, Albendazole Co 400mg; the concept Azithromycin with its drug; the units, route and frequency; the order type "Drug Order", the encounter type "Order", the visit type "Facility Visit", the outpatient care setting; the three CIEL sets; the admin's provider. The scenarios make their own patients, orders and events.

`try-backend.sh` is not a set-up script: it makes a patient and tries the backend's answers, and it is kept to run the trials again.

## What production would need

- **The backend's own checks on dispensing**: a quantity above 0, in the order's unit, no more than what is left; a drug of the order's concept; a substitution with its type and reason; a pause or decline with a reason; no dispense on a declined, stopped or expired order. Without them, another program (or a second pharmacist at the same moment) can record what this module refuses, as tried. Two pharmacists dispensing the last of an order at once both succeed today.
- **Who may do what:** privileges for dispensing, for substituting, for pausing and declining (O3 names `Task: dispensing.create.dispense` and `…allowSubstitutions`); not read or tried on the backend.
- **Stock**: deducting what is dispensed from the pharmacy's stock, with batches and expiry dates (the backend has the stock management module; O3 can call it). Left out by request.
- **The site's own rules**, set by its pharmacy and its country's regulations: how long a prescription is valid (K9), whether an order past its duration may be dispensed (K10), whether refills must wait (K3), who may substitute and which substitutions need the prescriber (K6), and the lists of reasons (K7).
- **The site's dictionary and formulary**: the drugs actually stocked, with their concepts, so that the formulations offered for a substitution are those the pharmacy holds.
- **A printed label or receipt** for the patient, and a pharmacist's note with an event.
- **The clinical choices K1 to K16** set by the facility's pharmacy and therapeutics committee.

## Checks set aside

- **`checks/browser/1-entries.scenario.ts`, "the app menu holds "Dispensing", which opens the page on To dispense with its period" (scenario 1, first test).** Left as written; it fails (run on 19 Dec 2026). The reference site the checks run against also builds O3's own dispensing app (`@openmrs/esm-dispensing-app`), whose app-menu link is also named "Dispensing" and opens `/openmrs/spa/dispensing`. The check clicks the first link of that name, which is O3's, and then expects `/openmrs/spa/pharmacy-dispensing`. The module's own link is in the menu with `href` `/openmrs/spa/pharmacy-dispensing` (read in the browser), and the module's page opens when it is used, as every other browser scenario shows by address. The spec says the path is not `dispensing` so that a site can hold both; the check does not allow for the two links.

## What it leaves out

- **Stock management**: stock levels, batches, deducting stock, stock-outs (by request).
- **Editing or deleting** a dispensing event, recording one at an earlier time, or in another dispenser's name.
- **Dispensing without an order** (O3's "fill prescription" from the order basket), and changing the dose or instructions at the counter.
- **Printing** prescriptions, labels or receipts.
- **Conditions and diagnoses** beside the prescription (O3 shows them); only allergies are shown.
- **A check of a drug against the patient's allergies**, interactions or a duplicate dispense (O3 warns of a dispense of the same drug within 7 days).
- **A filter by location** or by the pharmacy the prescription was sent to; home delivery; inpatient ward dispensing and the medication administration record (another module here).
- **Paging** in the list beyond following every `next` link: the whole period is read at once.

## What I do not know

- **Whether a pharmacist would accept K4 to K12**, above all a dispense of an order whose duration has run out (K10) and a declined order closed for good (K8). **A pharmacist should read K4, K6, K8, K10 and K12 first; a clinician K9, K11 and K16.**
- **What KenyaEMR and AMPATH sites run today.** The request says they run O3's dispensing app; their published packages neither confirm nor deny it (AMPATH publishes an older copy of O3's app; KenyaEMR publishes none). Not verified.
- **Whether the backend's times are in UTC on every site**: on the test backend they read `+00:00` and are turned into the browser's time zone; a server set to another zone was not tried.
- **How a retired drug reads** as a FHIR Medication (assumed `status` `inactive`), and whether `encountersWithMedicationRequests` returns more than 100 encounters per page.
- **Whether a user who is not the admin can make every call here**: privileges not read, not tried.
- **Whether the subject's display keeps the form "<name> (<type>: <identifier>)"** for every identifier type and locale: tried only with "OpenMRS ID" in English.

## Notes for `docs/backend-friction.md`

- `MedicationDispense` is accepted with any quantity (0, below 0, above the order), any drug, no reason, no prescription, no performer, and on a declined or stopped order.
- The fulfiller status is separate from the dispensing events and must be set by the client after each one; `COMPLETED` changes the request's `status`, `ON_HOLD` and `DECLINED` do not; only `valueCode: null` clears it.
- `encountersWithMedicationRequests&status=ACTIVE` keeps encounters whose orders are all finished in the module's terms (declined, or past their duration).
- `MedicationRequest?patient=…&status=active` answers HTTP 500.
- FHIR date-times need `+00:00`, not `+0000`.
- A MedicationRequest names its drug, not the drug's concept: a second call (`Medication/<uuid>`) is needed to list the formulations for a substitution.
- The patient comes as "<name> (<type>: <identifier>)" in one `display` text, which the module must split.

## Built: what the builder states

Run on 19 Dec 2026 on the Docker test backend, with the site built by `try-it.sh`'s command. Results: `lint:module` clean; pure checks 372 of 372 (`node --test pharmacy-dispensing/checks/clinical/*.test.mts`); the module's own 16 tests pass; browser checks 21 of 22 passed, the one failure set aside above. The module's own files were type-checked strictly (`strict`, `noUncheckedIndexedAccess`, unused names; against declarations written for `@o4/backend` and the framework's functions the module uses, and the real React types): no error. Screenshots of every state are in `docs/screens/` (device scale factor 2; made-up patients; the numbering follows the mockups, with further states added).

Where the build differs from the text above, or the text left a choice:

- **`setFulfillerStatus` does not use `callBackend`.** The backend takes the fulfiller status only as `PATCH` with `application/merge-patch+json` (tried: `PATCH` with `application/json` answers 400, `PUT` of the request 400, the REST order resource refuses an update), and `callBackend` sends only GET, POST, PUT and DELETE, always as `application/json`. This one call uses the framework's `openmrsFetch` inside `src/data/dispenses.ts` (the contract's rules allow it there; it is outside its "may use" list). A foundation `callBackend` that takes `PATCH` and a content type would remove it.
- **Times keep seconds inside the module.** The data folder gives `at`, `recordedAt` and `prescribedAt` as `YYYY-MM-DDTHH:MM:SS` on the browser's clock, so a pause and a dispense saved in the same minute stay in order (O2 compares them as text). Every `data-*` time on the pages is cut to `YYYY-MM-DDTHH:MM`.
- **The framework adds `?_summary=data` to every FHIR call** the module makes. A browser check that makes a call fail by its address must allow a query string.
- **"Unknown config key" in the browser's log.** On a page load that has not yet loaded the module (the home page, the chart page), the framework logs `Unknown config key '@o4-modules/pharmacy-dispensing.<name>'` for each of the five settings; the names are those of `test-backend/site-settings.json` and of the module's schema, and the values are the defaults. Not understood further; the module's own page does not log it.
- **A drug the checks pick by name:** the formulations offered are F1 of `Medication?code=<concept>`; the ordered drug is kept even when inactive.
- **R1 treats an empty text as missing** for the drug and substitution fields, and applies F2 to a drug that is not missing.
- **Both pages' texts:** an event in an order's card is one line "Dispensed · 10 Tablet · Amoxicillin 500mg" (or "Paused · <reason>"), the substitution and "Not counted" detail under it, "<by> · <where>" under that; the chart's record has the columns of item 7.
- **Not done:** no scenario of the checks makes the choices' reads fail, but the panel's "Could not read the choices for this form." and "Try again" were tried by hand (`docs/screens/7-pause-choices-error.png`). A reload of the prescription that fails after a save shows the prescription as it was before the save. `noProvider` was not tried on the screen (the admin is a provider).
- **Settings** are declared in `src/settings.ts` under the names of `test-backend/site-settings.json`; no set-up script, as the spec says.
