# Spec: Patient billing

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 19 Dec 2026 for contract 1 with amendment 1. Nothing is built. A builder builds from it without waiting for approval; the project owner judges the running app afterwards.

## Purpose

At the point of care, a patient's services are put on a bill, and the cashier takes the money. The cashier needs the day's bills: who owes what, what has been paid, by which means, and what was let off. They record a payment (all of the balance or part of it) and, when the patient cannot pay, a waiver of some or all of the balance with its reason. A clinician (or the cashier, from the chart) raises a bill for the services given, from the site's price list, at the price for the patient's payer: paying in cash, or an insurance scheme with a member number. In a patient's chart, anyone looking needs to see the patient's bills and how much the patient still owes.

This module is two pages:

- **"Cashier"**, a page of its own reached from the app menu: today's bills, with totals and a filter by status, and a side panel to open a bill, record a payment or record a waiver.
- **"Bills"**, a page in the patient chart: what the patient owes, their bills, and **"New bill"**, with the same side panel.

**Read from and saved in the backend; nothing is mocked.** The Docker test backend runs the OpenMRS billing module 2.5.0, which keeps bills with their lines, payments and waivers (as "discounts"), a price list and payment modes (all tried, below). It lacks a "partly paid" status and checks little of the money (it accepts a payment larger than the balance, of nothing, or below zero; it leaves a bill wholly waived as pending), so the module works out each bill's status and refuses wrong answers by its own rules, in `src/clinical/`. Since nothing is mocked, the pages carry no "mocked data" band. What the test backend lacks for the checks (a mobile money and an insurance payment mode, prices) is made by the module's set-up script, with made-up names and prices.

## What it is modelled on

Read on 19 Dec 2026 from the packages as published on the npm registry, which carry their TypeScript source, for what they give the user; nothing was copied. GitHub was not read: this work's GitHub access reaches only this repository. Whether any repository is ahead of its published package is not known.

- **OpenMRS 3's billing app, `@openmrs/esm-billing-app` 1.5.0** (repository `openmrs/openmrs-esm-billing-app`). It needs the backend's `billing` module 2.5.0 or later, the one on the test backend.
- **KenyaEMR's `@kenyaemr/esm-billing-app` 5.4.11** (repository `palladiumkenya/kenyaemr-esm-core`). It calls the older `cashier` resources (`/ws/rest/v1/cashier/...`), which the test backend does not have (tried: HTTP 404).
- **AMPATH's `@ampath/esm-billing-app` 6.0.1-pre.172** (repository `AMPATH/ampath-esm-3.x`), an older and simpler copy of KenyaEMR's, also on the `cashier` resources. AMPATH's `@ampath/ampath-esm-billing-admin-app` 1.0.0-next.3 was read too: it is O3's template app with no billing in it.

What they give the user:

- **A price list** ("billable services"): each service has a name, a short name, a service type, a status (enabled or disabled) and **a price per payment mode** (Cash, Insurance and so on). O3, KenyaEMR and AMPATH all keep it so.
- **A payer per visit.** At check-in a form asks whether the patient is exempted, else the payment method; for insurance, the scheme (KenyaEMR: a list from settings; AMPATH: free text) and the policy number. They are saved as **visit attributes**. KenyaEMR's check-in bill takes the service price for the visit's payment mode, or the first price when none matches.
- **A bill** has lines (service, quantity, price), payments (mode, amount tendered, reference), a receipt number and a status. O3 and the backend use PENDING, POSTED (something paid, not all), PAID, plus refund states; KenyaEMR adds EXEMPTED, CANCELLED, ADJUSTED, CREDITED, and labels a line "Partially paid". None of them shows "partly paid" as a bill's status.
- **Payment.** O3: a payment method and an amount, refused when above the amount due. KenyaEMR: by default the payment must equal the amount due; part payment only by a setting (off by default); more is refused; no change is given. AMPATH: part payment allowed, each payment refused when above the amount due. KenyaEMR requires a reference for modes that have one (mobile money); AMPATH asks for one and does not send it.
- **Waivers.** O3 1.5: a "discount" on the bill or a line, a percentage or a fixed amount, with a **justification required**, requested by one user and **approved or rejected** (in O3's admin pages) before it counts. KenyaEMR: "Waive bill", an amount no greater than what is left, **with a reason required**, posted as a payment in a "waiver" mode, no approval. AMPATH: "Post waiver" for chosen lines, no reason, administrators only.
- **The cashier's list.** O3: all bills, with filters by status, patient and dates, and three totals (cumulative, pending, paid). KenyaEMR and AMPATH: **today's bills** with filters All, Pending, Paid, Posted, and money totals for the day (KenyaEMR: total, paid, pending, exempted).
- **The chart.** O3, KenyaEMR and AMPATH: a "billing history" of the patient's bills with their lines and totals; banner tags with the insurance scheme and policy number. KenyaEMR and AMPATH also show a "payment required" window that sends the clinician back to the home page while a recent bill is unpaid, and KenyaEMR disables some order actions ("Unsettled bill").

What O4's module keeps: the price list per payment mode, the payer saved as visit attributes, the bill with its lines, payments and receipt number, today's bills for the cashier with money totals, a waiver with a required reason (O3's backend "discount"), the patient's bills in the chart. What it changes: the status is the module's own (pending, partly paid, paid, waived), worked out from the money; a payment is refused above the balance and at zero; a waiver is recorded and approved in one step by the cashier; the reason is chosen from a list, with words for "Other". What it leaves out is under "What it leaves out" (claims, refunds, editing a bill, printing, blocking care while a bill is unpaid, cash points and shifts, reports).

## Where it lives

- **A link "Cashier" in the app menu** (`app-menu-slot`), opening the module's own page at `/openmrs/spa/cashier` (`o4Routes`), with the top bar and no left menu.
- **A link "Bills" in the patient chart's left menu** (`patient-chart-dashboard-slot`, dashboard path `bills`), opening the module's chart page in the slot `patient-chart-bills-dashboard-slot`. Shown for every patient.
- **The side panel** is the module's own, on the right of each page; one panel component serves both pages. A half-filled panel is lost if the user leaves the page; "Close" closes it without asking.
- **After any save**, the page reads its bills again from the backend, and the open bill is shown as read back.

## What the user sees and does

Mockups 1 to 10, drawn from [mockups/mockups.html](mockups/mockups.html). Every patient, identifier, receipt number, scheme, member number and price in them is made up; "now" in them is Monday 21 Dec 2026, 10:30, and the logged-in user is "Cashier Mock C". Prices are those the set-up script puts in the test backend (below), in the setting `currency` ("KES").

| Screen or state | Picture |
| --- | --- |
| 1. Cashier page: today's bills, all (the page as it opens) | [mockups/1-cashier-today.png](mockups/1-cashier-today.png) |
| 2. Cashier page: one status shown; no bill today; could not load | [mockups/2-cashier-filter-empty-error.png](mockups/2-cashier-filter-empty-error.png) |
| 3. A bill open, partly paid | [mockups/3-bill-partly-paid.png](mockups/3-bill-partly-paid.png) |
| 4. Recording a payment: answers refused | [mockups/4-payment-refused.png](mockups/4-payment-refused.png) |
| 5. Recording a waiver: answers refused | [mockups/5-waiver-refused.png](mockups/5-waiver-refused.png) |
| 6. A bill paid with a waiver; a bill wholly waived | [mockups/6-bill-settled.png](mockups/6-bill-settled.png) |
| 7. Patient chart: bills and balance owing | [mockups/7-chart-bills.png](mockups/7-chart-bills.png) |
| 8. New bill: payer not yet set, insurance chosen | [mockups/8-new-bill-insurance.png](mockups/8-new-bill-insurance.png) |
| 9. New bill: answers refused (cash payer already set) | [mockups/9-new-bill-refused.png](mockups/9-new-bill-refused.png) |
| 10. Patient chart: no active visit and no bill; could not load | [mockups/10-chart-no-visit-error.png](mockups/10-chart-no-visit-error.png) |

Dates are shown as "Mon 21 Dec 2026", times as "10:30" (24-hour), a date and time as "Mon 21 Dec 2026, 10:30", all in the browser's time zone. Money is shown by rule M3 ("KES 1,150.50").

### The cashier page

1. **Heading** "Cashier" and the day: "Today, Mon 21 Dec 2026". There is no other day in this version.
2. **Five totals** over today's bills (rule U1): "Bills <n>", "Billed <money>", "Collected <money>", "Waived <money>", "Outstanding <money>".
3. **Five tabs**, each with its count: **All**, **Pending**, **Partly paid**, **Paid**, **Waived**. The page opens on All. A tab with no row says "No bill today." on All, and "No <status> bill today." on the others ("No partly paid bill today."). The totals are always over all of today's bills, whichever tab is shown.
4. **Rows** (rule L1), newest first: time created; receipt number; the patient (name, and the identifier under it); payer ("Cash", or "Insurance", with the scheme under it; "Not set" when the visit has none; "No visit" for a bill with none); items (the services' names in line order, with "×<quantity>" after a quantity above 1, separated by commas); total; paid; waived; balance; the status as a tag (Pending grey, Partly paid amber, Paid green, Waived blue); and **Open**.
5. **Loading** shows "Loading today's bills…". **Could not load** (mockup 2): "Could not load today's bills." and **Try again**; no totals, no tabs.
6. **Open** opens the bill in the side panel (items 12 to 15).

### The patient chart

7. **"Bills"** (mockup 7): a heading, then the patient's figures (rule U2): "Balance owing <money>" (red when above 0) and "Unpaid bills <n>"; the payer of the active visit ("Payer: Cash", "Payer: Insurance · Mock Health Scheme A · member MOCK-M-0102", "Payer: not set", or "No active visit"); **New bill** (only when the patient has an active visit); then the patient's bills (rule L2), newest first: date and time, receipt number, items, total, paid, waived, balance, status tag, **Open**. With no bill: "No bill for this patient."
8. **No active visit** (mockup 10): the payer line reads "No active visit", and in place of "New bill": "A bill is raised in a visit. Start a visit for this patient to raise a bill." The patient's past bills are still listed.
9. **Could not load** (mockup 10): "Could not load this patient's bills." and **Try again**; nothing else offered. A failure to read the active visit alone shows the bills, with "Could not read this patient's visit." in place of the payer line and no "New bill".

### The side panel

10. **New bill** (mockups 8 and 9), from the chart only. Panel title "New bill". It names the patient and the visit's start ("Visit since <date and time>"), then:
    - **Payer.** When the visit has a payer (rule V1), it is shown, read only. When it has none: *Payer* (required), radio buttons **Cash** and **Insurance**; for Insurance, *Insurance scheme* (required, from the setting `insuranceSchemes`) and *Member number* (required, text). It is saved to the visit with the bill (item 11).
    - **Lines.** Each line: *Service* (a `select` of the price list, rule P2, with an empty first option) and *Quantity* (text, starting as "1"); beside them the unit price by rule P1 for the payer chosen or set (with "cash price" after it when P1 fell back to the cash price), the line total, and **Remove** (shown when there is more than one line). **Add service** adds an empty line. The panel opens with one empty line.
    - **Total**: the sum of the line totals of the lines with a service and no refusal.
    - While the payer is not yet set or chosen, the unit prices read "—".
    Every refusal of rule B1 is shown at its field from the moment the panel opens and as the fields change ("Required.", "A whole number from 1 to 99.", "Already on this bill.", "No price for this payer."). **"Create bill"** is off while there is any refusal.
11. **Saving a new bill**: when the payer was asked, it is first saved to the visit (`setPayer`); then the bill is created in the backend with the visit, the setting `cashPointUuid`, and the lines in order (each with its service, the price chosen by P1, the quantity), status PENDING. The panel then shows the new bill (item 12). If saving fails, the panel stays, with "Could not save. Nothing was changed." (or, when the payer was saved and the bill was not, "The payer was saved to the visit; the bill was not created.") and the answers kept.
12. **A bill** (mockups 3 and 6). Title "Bill <receipt number>". It shows: the patient (name, identifier); created (date and time) and by whom (the backend's cashier); the payer; the status tag; the lines (service, quantity, unit price, line total) and the total; **payments** (time, mode, amount, by whom), or "No payment."; the **waiver** when there is one (amount, reason, by whom, when; or "Waiver awaiting approval: not counted" for one the backend holds as pending, or "Waiver rejected: not counted"); and the figures of rule S1: **Paid**, **Waived**, **Balance** (red when above 0), and "Paid more than the total by <money>" when rule S1's credit is above 0. Buttons, by rule A1: **Record payment**, **Waive**, **Close**.
13. **Record payment** (mockup 4). Panel title "Payment: <receipt number>", with the balance. It asks:
    - *Payment mode* (required): one radio button per mode of rule P3, in the setting's order.
    - *Amount* (required): text, starting as the balance (rule M2's form, "750.50").
    Refusals of rule R1 are shown at their fields ("Required.", "Not offered for this bill.", "Not an amount: digits, with up to two after the point.", "Must be more than 0.", "More than the balance of KES 750.50."). **"Save payment"** is off while there is any refusal. Saving records one payment of that mode and amount, then shows the bill again.
14. **Waive** (mockup 5). Panel title "Waiver: <receipt number>", with the balance. It asks:
    - *How much* (required): radio buttons **Whole balance** (the default) and **Part of it**; for Part, *Amount* (required, text, starting empty).
    - *Reason* (required): a `select` from the setting `waiverReasons`, with an empty first option; when the choice is the setting `otherWaiverReason`, *Reason, in words* (required, text) appears.
    - A line under the fields: "A bill can be waived once. The waiver is recorded and approved in your name."
    Refusals of rule W1 are shown as for a payment. **"Save waiver"** is off while there is any refusal. Saving records the waiver and approves it (rule W2), then shows the bill again.
15. **Every change shows** in the page behind the panel once read again: the row, the totals and the counts (cashier page), the balance owing and the list (chart).

## The rules

**Not verified by the project owner.** See "Clinical choices made for the demonstration".

All in `src/clinical/`, pure: nothing reads the clock or the backend inside. **Every amount of money is a whole number of minor units** (cents: KES 1,150.50 is `115050`), held as a JavaScript integer; the module never adds, subtracts or compares money as decimals. Date-times are `YYYY-MM-DDTHH:MM` on the browser's clock. Text answers are trimmed of spaces at both ends before they are checked or kept; a text empty after trimming is missing.

### Money (`src/clinical/money.ts`)

| # | Rule |
| --- | --- |
| M1 | `toMinor(value: number \| string): number`: a decimal amount from the backend (a JSON number such as `333.34`, or its text) to whole minor units, **rounded to the nearest minor unit, a half away from zero**, worked out on the decimal digits, not on a binary float: `0.125` → `13`, `2.675` → `268`, `0.135` → `14`, `500` → `50000`, `1166.68` → `116668`, `-0.005` → `-1`. |
| M2 | `toDecimalString(minor: number): string`: minor units to the decimal text the backend is sent, two digits after the point, no separators: `115050` → `"1150.50"`, `5` → `"0.05"`, `0` → `"0.00"`. The data folder sends `Number(toDecimalString(x))`. |
| M3 | `formatMoney(minor: number, currency: string): string`: the currency, a space, then the amount with a comma every three digits and two after the point: `115050`, `"KES"` → `"KES 1,150.50"`; `0` → `"KES 0.00"`; `-5000` → `"-KES 50.00"`. |
| M4 | `parseAmount(text: string)` reads a typed amount: trimmed; then every space and comma removed; empty → `{ ok: false, reason: 'required' }`; not one to nine digits, optionally followed by a point and one or two digits → `{ ok: false, reason: 'invalid' }`; else `{ ok: true, minor }`. "750.50", "750.5", "1,150.50", " 750 " are accepted (`75050`, `75050`, `115050`, `75000`); "750.505", "7.5e2", "-10", "KES 750", "750,50.1.", "." and "1234567890" are `invalid`. Zero ("0", "0.00") is accepted here; R1 and W1 refuse it. |

### Bill figures and status (`src/clinical/bill.ts`)

| # | Rule |
| --- | --- |
| S1 | `billFigures(bill)` returns `{ total, paid, waived, balance, credit, status }`, all money in minor units: **total** = the sum over the bill's lines of `unitPrice × quantity`; **paid** = the sum of the bill's payments' `amount`; **waived** = the waiver's `amount` when the bill has a waiver whose `status` is `APPROVED`, else 0; **balance** = total − paid − waived, but not below 0; **credit** = paid + waived − total, but not below 0. The data folder has already dropped voided lines, payments and waivers. |
| S2 | **status**, the first line of `STATUS_RULES` that applies, in this order: |

| Line | When | Status |
| --- | --- | --- |
| S2a | balance is 0, paid is 0 and waived is above 0 | `waived` |
| S2b | balance is 0 | `paid` |
| S2c | paid + waived is above 0 | `partlyPaid` |
| S2d | otherwise | `pending` |

A bill with a total of 0 is `paid` (S2b). The backend's own status (`PENDING`, `POSTED`, `PAID`, …) is shown nowhere; it is kept on the bill as `backendStatus` for the checks.

| # | The actions offered (`actionsFor(bill)`), in this order |
| --- | --- |
| A1 | `recordPayment` when balance > 0; `waive` when balance > 0 and the bill has no waiver at all (whatever its status: the backend refuses a second, tried); always `close`. |

### Payer (`src/clinical/payer.ts`)

| # | Rule |
| --- | --- |
| V1 | `readPayer(attributes, settings)`: from the active visit's attributes (`{ attributeTypeUuid, value }[]`, voided ones already dropped), using the setting `payerAttributeTypes`: no `paymentMethod` attribute → `{ kind: 'notSet', method: null, scheme: null, memberNumber: null }`; a `paymentMethod` value equal, ignoring letter case and spaces at both ends, to `payerValues.insurance` → `kind: 'insurance'`; any other value → `kind: 'cash'`. `method` is the value as written; `scheme` and `memberNumber` are the `insuranceScheme` and `policyNumber` attributes' values, or `null`. A cash payer keeps them as read but they are not shown. |
| V2 | `payerToSave(candidate, settings)`: what `setPayer` writes for a payer chosen in the panel: `cash` → `[{ paymentMethod: payerValues.cash }]`; `insurance` → `paymentMethod: payerValues.insurance`, `insuranceScheme: <scheme>`, `policyNumber: <member number>`, in that order, as `{ attributeTypeUuid, value }[]`. |

### Prices (`src/clinical/price.ts`)

| # | Rule |
| --- | --- |
| P1 | `unitPrice(service, payerKind, settings)`: for `insurance`, the service's price whose payment mode's name equals the setting `insurancePriceMode`, if it has one, as `{ amount, priceUuid, priceName, basis: 'insurance' }`; otherwise (and for `cash`) its price whose mode's name equals `cashPriceMode`, as `basis: 'cash'`; with neither, `null`. For `notSet`, `null`. When a service has two prices of the same mode, the first in the backend's order. Names are compared exactly. |
| P2 | `priceList(services, payerKind, settings)`: the services offered in a new bill: the enabled ones for which P1 gives a price for that payer (for `notSet`, those with a cash price), ordered by name (letter case ignored), then by uuid. |
| P3 | `paymentModesOffered(modes, payerKind, settings)`: the backend's payment modes, not retired, whose name is in the setting `paymentModes`, in the setting's order (the first of a name, when two share it); the mode named `insurancePaymentMode` only when the payer is `insurance`. A name in the setting that the backend lacks is left out. |

### New bill (`src/clinical/new-bill.ts`)

| # | Rule |
| --- | --- |
| B1 | `newBillRefusals(candidate, context)` returns every refusal below, **at most one per field, in the order of the fields as listed** (lines in their order, each line's `service` before its `quantity`); an empty list means the bill may be saved. |

| Field | Checked in this order; the first that applies is the field's refusal |
| --- | --- |
| `visit` | the patient has no active visit (`context.visitUuid` is `null`) → `noActiveVisit`. When this applies, it is the only refusal returned. |
| `payer` | the visit's payer is `notSet` and the candidate's `payerKind` is `null` → `required`. |
| `scheme` | only when the payer is being chosen as `insurance`: missing → `required`; not one of the setting `insuranceSchemes` → `invalid`. |
| `memberNumber` | only when the payer is being chosen as `insurance`: missing → `required`. |
| `lines` | no line has a service chosen → `required` (and no line's `service` is then refused `required`). |
| `lines.<i>.service` | (`i` from 0) missing, on a line that is not the only line, while another line has a service → `required`; not in the price list (P2) for the payer → `noPrice`; the same service as on an earlier line → `duplicate`, with `with` = that line's index. |
| `lines.<i>.quantity` | missing → `required`; not a whole number written in digits from 1 to 99 (leading zeros ignored, "1.0" refused) → `invalid`. Checked only on a line with a service. |

The payer that prices the lines is the visit's when it is set, else the one chosen (`notSet` until chosen). An empty line other than the only one is refused at its service so that it is removed or filled; when no line has a service, only `lines` is refused.

### Payment (`src/clinical/payment.ts`)

| # | Rule |
| --- | --- |
| R1 | `paymentRefusals(candidate, context)` returns every refusal below, at most one per field, in the order of the fields as listed. `context` is `{ balance, modesOffered }` (`modesOffered` the uuids of P3). |

| Field | Checked in this order |
| --- | --- |
| `bill` | balance is 0 → `nothingDue`. When this applies, it is the only refusal returned. |
| `mode` | missing → `required`; not one of `modesOffered` → `notOffered`. |
| `amount` | M4's `required` or `invalid`; 0 → `zero`; above the balance → `overBalance`. Equal to the balance is accepted. |

### Waiver (`src/clinical/waiver.ts`)

| # | Rule |
| --- | --- |
| W1 | `waiverRefusals(candidate, context)` returns every refusal below, at most one per field, in the order of the fields as listed. `context` is `{ balance, hasWaiver, reasons, otherReason }`. |
| W2 | `waiverToSave(candidate, context)`: the amount (the balance for `whole`, else M4's) and `justification`: the reason's label, or for `otherReason` the label, a colon, a space and the words ("Other: Made-up reason for a check"). The data folder sends it as a fixed-amount discount on the whole bill, then approves it as the logged-in user. |

| Field | Checked in this order |
| --- | --- |
| `bill` | balance is 0 → `nothingDue`; `hasWaiver` → `alreadyWaived`. When either applies, it is the only refusal returned. |
| `how` | missing → `required`. |
| `amount` | only when `how` is `part`: M4's `required` or `invalid`; 0 → `zero`; above the balance → `overBalance`. Equal to the balance is accepted. |
| `reason` | missing → `required`; not one of `reasons`' ids → `invalid`. |
| `reasonWords` | only when `reason` is `otherReason`: missing → `required`. |

### Lists and totals (`src/clinical/lists.ts`)

| # | Rule |
| --- | --- |
| L1 | **Today's bills**: bills by `createdAt`, newest first; ties by receipt number, the greater first (compared as text). `filterByStatus(bills, tab)`: `all`, or the bills whose S2 status is the tab's (`pending`, `partlyPaid`, `paid`, `waived`). |
| L2 | **A patient's bills**: the same order as L1. |
| U1 | `dayTotals(bills)`: `{ bills, billed, collected, waived, outstanding, byStatus: { pending, partlyPaid, paid, waived } }`: the count; the sums of S1's `total`, `paid`, `waived` and `balance`; the count per status. Collected is what was paid on today's bills, whenever paid. |
| U2 | `patientTotals(bills)`: `{ owing, unpaid }`: the sum of the balances, and the count of bills whose balance is above 0. |
| D1 | `dayBounds(date: string, offsetMinutes: number)`: the first and last instants of the date on a clock `offsetMinutes` east of UTC, as the backend's text: `('2026-12-21', 180)` → `['2026-12-21T00:00:00.000+0300', '2026-12-21T23:59:59.999+0300']`; `('2026-12-21', -330)` → `[…T00:00:00.000-0530', …T23:59:59.999-0530']`. The data folder hands it the browser's offset for that date (the negative of `Date.prototype.getTimezoneOffset()`). |

## Clinical choices made for the demonstration

Here they are mostly cashier and policy choices. Made by the spec's author so the builder need not stop for them. **Each is not verified by the project owner.** None comes from a law, a tariff or a ministry's guideline read for this spec.

Sources:
- **[O3]** `@openmrs/esm-billing-app` 1.5.0; **[KE]** `@kenyaemr/esm-billing-app` 5.4.11; **[AMP]** `@ampath/esm-billing-app` 6.0.1-pre.172; all as above.
- **[BE]** The billing module 2.5.0 as it answers on the test backend (tried, below).
- **[CIEL]** The CIEL dictionary on Open Concept Lab, 19 Dec 2026.

| # | Choice | Source |
| --- | --- | --- |
| K1 | **Four statuses, worked out from the money:** pending, partly paid, paid, waived (S2). "Waived" is a fourth status beside the three asked for, so that a bill let off entirely is not counted or shown as paid. | [BE] keeps PENDING / POSTED / PAID and leaves a wholly waived bill PENDING (tried); [KE] labels lines "Partially paid" and has EXEMPTED; [O3] has no partly paid. |
| K2 | **Money held as whole minor units, two after the point**; backend amounts rounded half away from zero (M1). | [BE] keeps two decimals, rounding half up (333.335 → 333.34, 2.675 → 2.68, tried); [KE] sums in whole cents. A currency with no minor unit, or three, is **not supported**. |
| K3 | **A payment is above 0 and no more than the balance;** no change is worked out; the cash received is not recorded apart from the amount. | [O3], [AMP] refuse more than the amount due; [KE] by default requires exactly the amount due; [BE] accepts more, 0 and below 0 (tried). |
| K4 | **Part payment is allowed.** | [O3], [AMP] allow it; [KE] only with a setting, off by default. A site that wants payment in full has no setting for it in this version. |
| K5 | **A waiver is an amount (the whole balance or part), with a reason from a list and words for "Other"; one per bill; recorded and approved in one step by the user who records it.** No percentage; no waiver of one line. | [O3] asks a percentage or an amount and a justification, and another screen approves; [KE] an amount and a reason, no approval; [AMP] no reason. [BE] requires a justification, allows one discount per bill even after a rejection, refuses one above the bill's total or on a bill it holds as PAID, and lets the requester approve (all tried). Separating who asks and who approves is left to production. |
| K6 | **Waiver reasons:** Unable to pay, Exempt service (by policy), Staff, Other (words). | The module's own list. CIEL 142514 "Indigent" for "Unable to pay" and 5622 "Other"; nothing in CIEL for an exempt service or staff in general (1140 "MTRH staff" is one hospital's). **Placeholders** a site replaces. |
| K7 | **The payer belongs to the visit:** Cash or Insurance (a scheme from a list and a member number), saved as the visit's attributes when the first bill of the visit is raised, and not changed by the module afterwards. | [O3], [KE], [AMP] ask it at check-in and save it as visit attributes; [BE] has the attribute types O3 uses (tried). Mobile money is a way of paying, not a payer. |
| K8 | **Price by payer:** an insurance payer pays the service's insurance price, or its cash price when it has none (marked "cash price"); a cash payer, the cash price. | [KE] the price for the visit's payment mode, else the first price; [AMP] in the chart, always the first price. Falling back to the cash price is the module's own. |
| K9 | **The insurance payment mode is offered only for an insurance payer**; Cash and Mobile money for anyone. | The module's own. [KE] ties insurance payments to its claims; claims are left out here. |
| K10 | **A bill needs an active visit;** quantities are whole numbers from 1 to 99; a service once per bill; a bill's lines are fixed once created. | [BE] accepts a bill with no visit, no line, a quantity of 0 and a price below 0 (tried). The limits are the module's own. [O3] lets lines be added and removed; left out. |
| K11 | **The cashier sees today's bills**, those created today on the browser's clock, from every cash point. | [KE], [AMP] "Bills today". [O3] shows all bills with date filters. One cash point (the setting) is used for every new bill. |
| K12 | **Five totals for the day:** bills, billed, collected, waived, outstanding. | [KE] total, paid, pending, exempted; [O3] cumulative, pending, paid. |
| K13 | **Nothing blocks care for an unpaid bill.** | [KE] and [AMP] show a "payment required" window that sends the clinician away; left out (see "What it leaves out"). |
| K14 | **Insurance schemes** are made up: "Mock Health Scheme A", "Mock Health Scheme B", "Mock Community Scheme". | No real insurer is named. [KE]'s defaults name real insurers; not used. |
| K15 | **Currency "KES"** shown before each amount. | [O3]'s default currency. The prices are made up and are not any facility's tariff. |

## What is read and what is saved

All through `callBackend` in `src/data/`. Each function returns a promise; a failed call rejects with the backend's error. Money is handed to the screens in minor units (M1) and sent as M2's decimals.

**The price list and payment modes** (`src/data/price-list.ts`):

| Function | Calls | Resolves with |
| --- | --- | --- |
| `listServices()` | `GET /ws/rest/v1/billing/billableService?v=custom:(uuid,name,shortName,serviceStatus,servicePrices:(uuid,name,price,paymentMode:(uuid,name)))&limit=100`, then each `next` link | `Service[]`: `{ uuid, name, shortName, enabled: boolean, prices: { uuid, name, amount, modeUuid, modeName }[] }` in the backend's order |
| `listPaymentModes()` | `GET /ws/rest/v1/billing/paymentMode?v=custom:(uuid,name,retired)` | `{ uuid, name, retired }[]` |

**The visit and its payer** (`src/data/visit.ts`):

| Function | Calls | Resolves with |
| --- | --- | --- |
| `activeVisit(patientUuid)` | `GET /ws/rest/v1/visit?patient=<uuid>&includeInactive=false&v=custom:(uuid,startDatetime,attributes:(uuid,attributeType:(uuid),value,voided))` | `{ uuid, startedAt, attributes: { attributeTypeUuid, value }[] } \| null` (the one started last, when several; voided attributes dropped) |
| `setPayer(visitUuid, attributes)` | `POST /ws/rest/v1/visit/<uuid>/attribute` with `{ attributeType, value }`, once per attribute of V2, in order | nothing |

**Bills** (`src/data/bills.ts`), all with the representation `BILL_REP` =
`custom:(uuid,receiptNumber,dateCreated,status,patient:(uuid,display),visit:(uuid,attributes:(attributeType:(uuid),value,voided)),cashier:(display),lineItems:(uuid,billableService,priceName,price,quantity,lineItemOrder,voided),payments:(uuid,amountTendered,dateCreated,voided,instanceType:(uuid,name),creator:(display)),discounts:default)`:

| Function | Calls | Resolves with, or rejects with |
| --- | --- | --- |
| `listBillsOfDay(date, offsetMinutes)` | `GET /ws/rest/v1/billing/bill?startDate=<D1 first>&endDate=<D1 last>&v=<BILL_REP>&limit=100`, then each `next` link | `Bill[]` |
| `listBillsOfPatient(patientUuid)` | `GET /ws/rest/v1/billing/bill?patientUuid=<uuid>&v=<BILL_REP>&limit=100`, then each `next` link | `Bill[]` |
| `getBill(billUuid)` | `GET /ws/rest/v1/billing/bill/<uuid>?v=<BILL_REP>` | `Bill` |
| `createBill({ patientUuid, visitUuid, cashPointUuid, lines })` | `POST /ws/rest/v1/billing/bill` with `{ patient, visit, cashPoint, status: 'PENDING', payments: [], lineItems: [{ billableService, priceUuid, priceName, price, quantity, lineItemOrder, status: 'PENDING' }] }` (`lineItemOrder` from 0; no `cashier`: the backend puts the logged-in user's provider) | `Bill` (read back with `getBill`) |
| `recordPayment(billUuid, { modeUuid, amount })` | `POST /ws/rest/v1/billing/bill/<uuid>/payment` with `{ instanceType, amount, amountTendered }`, `amount` and `amountTendered` both M2 of the amount | `Bill` (read back) |
| `waiveBill(billUuid, { amount, justification }, approverUuid)` | `POST /ws/rest/v1/billing/billDiscount` with `{ bill, discountType: 'FIXED_AMOUNT', discountValue, justification }`; then `POST /ws/rest/v1/billing/billDiscount/<discount uuid>` with `{ status: 'APPROVED', approver: approverUuid }` | `Bill` (read back); rejects with an `Error` named `WaiverNotApproved` when the first call succeeded and the second failed |

The data folder checks nothing a pure function checks; the screens run R1, W1 and B1 before calling. The shapes:

- A **Bill**: `{ uuid, receiptNumber, createdAt, patient: { uuid, name, identifier }, visitUuid: string | null, payer: Payer | null, cashierName: string | null, backendStatus: string, lines: Line[], payments: Payment[], waiver: Waiver | null }`. `payer` is V1 of the bill's visit's attributes (voided ones dropped), `null` when the bill has no visit; `Payer` is V1's shape. `createdAt` is the backend's `dateCreated` in the browser's time zone. The patient's `display` reads "<identifier> - <name>" (tried) and is split at the first " - ". The cashier's `display` reads "<provider identifier> - <name>"; `cashierName` is the part after the first " - ", or the whole when there is none.
- A **Line**: `{ uuid, serviceName, priceName, unitPrice, quantity, order }`, by `order`; voided lines dropped. The backend answers `billableService` with the service's name (tried).
- A **Payment**: `{ uuid, at, modeUuid, modeName, amount, by }`, by `at`, oldest first; voided dropped. `amount` is M1 of `amountTendered`; `at` is the backend's `dateCreated` (milliseconds) in the browser's time zone; `by` the creator's display.
- A **Waiver**: `{ uuid, amount, justification, status: 'PENDING' | 'APPROVED' | 'REJECTED', by, approvedBy: string | null, at }`, `amount` M1 of `discountAmount`, from the first discount not voided; `null` when there is none.
- The logged-in user (uuid and display, for the approver) and the chart's patient (uuid, name, identifier) are the framework's (`useSession`, `usePatient`), already read by the shell.

**Nothing else is saved**: no observation, no encounter. Money is not saved as concepts (see "The concepts it names").

### Settings

O3's settings system, under `@o4-modules/billing`. Every setting has a default, so no site sees a missing-settings page in this version; the uuids are the test backend's (tried), from O3's billing app's defaults.

| Setting | What | Default |
| --- | --- | --- |
| `currency` | M3 | `KES` |
| `cashPointUuid` | the cash point of every new bill | `54065383-b4d4-42d2-af4d-d250a1fd2590` ("OPD Cash Point") |
| `paymentModes` | P3: the names offered, in order | `["Cash", "Mobile money", "Insurance"]` |
| `insurancePaymentMode` | P3 | `Insurance` |
| `cashPriceMode`, `insurancePriceMode` | P1 | `Cash`, `Insurance` |
| `payerAttributeTypes` | V1, V2: `{ paymentMethod, insuranceScheme, policyNumber }` | `8553afa0-bdb9-4d3c-8a98-05fa9350aa85`, `3a988e33-a6c0-4b76-b924-01abb998944b`, `aac48226-d143-4274-80e0-264db4e368ee` |
| `payerValues` | V1, V2: `{ cash, insurance }` | `Cash`, `Insurance` |
| `insuranceSchemes` | B1, item 10 | `["Mock Health Scheme A", "Mock Health Scheme B", "Mock Community Scheme"]` |
| `waiverReasons` | W1: `[{ "id", "label" }]` | `unableToPay` "Unable to pay", `exemptService` "Exempt service (by policy)", `staff` "Staff", `other` "Other" |
| `otherWaiverReason` | W1, W2 | `other` |

### The concepts it names

Searched on 19 Dec 2026 on CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, candidates read with their answers and set members), then LOINC (`/orgs/Regenstrief/sources/LOINC/`) and SNOMED CT (`/orgs/SNOMED-International/sources/SNOMED-GPS/`) for what CIEL lacked; and in the test backend's dictionary by CIEL uuid. **The module saves no concept in this version**: the backend's billing module keeps bills, payments and waivers in its own tables, and the payer in visit attributes of free text. The concepts are listed for a site that wants coded values (the payer, the waiver's reason) or reports.

| Use | Concept | In the test backend? | Searched with; turned down |
| --- | --- | --- | --- |
| Payer / method of payment (question) | CIEL 168882 "Method of payment"; answers 168883 Cash, 168885 Mobile money, 168886 Health insurance, 168884 Credit card, 977 Hospital waiver, 1919 Exempted from insurance | 168882, 168883, 168884, 168885, 168886 **no**; 977, 1919 yes | "payment method", "mode of payment", "payment", "cash", "mobile money" |
| Pay category (an older question) | CIEL 5282 "Pay category" (AMPATH's); answers include 5269 Self pay, 977 Hospital waiver, 5622 Other and AMPATH programmes | **No** | "patient category". Not used: its answers are one hospital's |
| Insurance scheme | CIEL 159356 "Insurance type" (answers "usually location-specific": 1917, 1916, 163128 to 163131, 1918, 1919, 5622, 1067, 1107); CIEL 170611 "Primary insurer" (Text); LOINC 76437-3 "Primary insurance" | **No** | "insurance", "health insurance". The module's schemes are made up (K14) and kept as text |
| Member (policy) number | CIEL 167969 "Insurance number" (Text; SAME-AS LOINC 76435-7) | **No** | "insurance number", "reference number" |
| Waiver | CIEL 977 "Hospital waiver" | Yes | "waiver", "exemption", "exempt", "free of charge" |
| Waiver reason (question) | **none found** in CIEL; LOINC 57827-8 "Reason for co-payment exemption Document" is a document, turned down; SNOMED 308315007 "Prescription payment exemption status" is for prescriptions, turned down | — | "reason for exemption", "unable to pay", "fee exemption" |
| Reason: unable to pay | CIEL 142514 "Indigent" (Diagnosis) | Yes | "indigent", "unable to pay" (1742 "Lack of money for consultation" is a finding of another form, turned down) |
| Reason: other | CIEL 5622 "Other" | Yes | — |
| Service type (the price list's groups) | CIEL 168867 "Billable service", a set of 168874 Admission fee, 168875 Anesthesia fees, 168876 Consultation fees, 168877 Laboratory fees, 168878 Medical supplies fees, 168879 Pharmacy fees, 168880 Radiology fees, 168881 Room fees, 5622 Other | **No** (the test backend uses its own set "Billable Services Set", `21b8cf43-9f9f-4d02-9f4a-d710ece54261`, of service concepts such as 161627 "General medicine service") | "bill", "fee", "consultation", "registration fee". Not used by the module: it shows no service type |
| Bill status | CIEL 168850 "Billing status set" (FHIR account-billing-status: 170668, 168851 to 168856) | **No** | "bill", "transaction", "debt". Turned down: it is an account's status, not a bill's |
| Amounts | CIEL 168844 "Invoice total", 168842 "Invoice price", 168841 "Invoice line number" (Numeric) | **No** | "invoice", "price", "amount", "amount paid", "balance". Not used: money is the billing module's |

**New concepts production would need:** none for the module as it stands. A site that codes the waiver's reason needs a question for it (none found) and answers for an exempt service and for staff.

## Backend assumptions, tried

On 19 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0, started on this machine for this spec), with short scripts through the REST API as the admin, on two made-up patients ("Billingtrial Mockpatient", "Billingtrialtwo Mockpatient"). What was made there (the patients and their visits, five services named "Billingtrial … (trial)", two payment modes named "(trial)", bills, payments and discounts) stays on that local backend only.

| Assumption | Result |
| --- | --- |
| The backend has a billing module. | **Tried and true:** `billing` 2.5.0, with `/billing/bill`, `/billing/billableService`, `/billing/paymentMode`, `/billing/cashPoint`, `/billing/billDiscount`. The `cashier/…` resources KenyaEMR and AMPATH call answer HTTP 404. |
| A price list is there to use. | **Tried and false as it stands:** four services ("Antenatal care", "Orthopedic Service", "Nutrition counseling", "OPD consultation") **with no price**. Payment modes Cash, Bank transfer, Paypal; **no mobile money and no insurance mode**. Cash points "OPD Cash Point" (`54065383-…`, no location), "IPD Cash Point", "Community Outreach". Hence the set-up script. |
| A service with prices per payment mode can be made through REST (`POST /billing/api/billable-service`). | **Tried and true** (answers `true`, not the service). Without a service type: accepted. **A second service of the same name: accepted.** |
| Prices are kept with two decimals. | **Tried and true, rounded half up:** 333.335 → 333.34, 0.125 → 0.13, 2.675 → 2.68, "0.135" (sent as text) → 0.14. |
| A payment mode can be made through REST (`POST /billing/paymentMode` with a name). | **Tried and true.** **With attribute types** (for a required reference, as KenyaEMR uses for mobile money): **refused**, HTTP 400 "Some properties are not allowed to be set: attributeTypes", on creation and on update; no sub-resource for them (HTTP 404). Hence no reference number (see "What it leaves out"). |
| A bill can be made with lines, for a patient and visit (`POST /billing/bill`). | **Tried and true** (HTTP 201), with a receipt number ("0001-8"). A line's price of three decimals is kept as two (333.335 → 333.34). |
| The backend puts the logged-in user's provider as the bill's cashier when none is sent. | **Tried and true.** Without a cash point: **refused**, HTTP 500 "Cash point cannot be null!". |
| The backend refuses a bill with no line, a quantity of 0, a price below 0, or a line with no service. | **Tried and false:** all accepted (HTTP 201). Hence B1. |
| A bill needs a visit. | **Tried and false:** for a patient with no visit, accepted with `visit: null`. When the patient has an active visit and none is sent, the backend **puts the active visit** on the bill. Hence B1's `noActiveVisit` is the module's own (K10). |
| A part payment (`POST /billing/bill/<uuid>/payment` with `instanceType`, `amount`, `amountTendered`) is kept, and the bill shows it. | **Tried and true:** status becomes **POSTED**, the lines stay PENDING. The backend sums `amountTendered`; O3 sends the bill's total as `amount`, the module sends the payment's amount as both. |
| The backend refuses a payment above the balance. | **Tried and false:** 5,000 tendered on a balance of 966.68 was accepted; the bill became PAID and the excess is kept. A payment of 0, and one of −10, on a bill already PAID: **both accepted**. Hence R1. |
| A payment's time can be given. | **Tried and false:** with `dateCreated`, HTTP 400 (a null pointer in the message). A payment is timed by the server. |
| A mobile money payment without a reference is refused. | **Tried and false** (the mode has no attribute types; see above). |
| A waiver can be recorded with a reason (`POST /billing/billDiscount`, `FIXED_AMOUNT`). | **Tried and true:** kept as PENDING, with the initiator; **without a justification: refused**, `billing.error.discount.justificationRequired`. |
| A waiver counts only once approved (`POST /billing/billDiscount/<uuid>` with `status`, `approver`). | **Tried and true:** `amountAfterDiscount` changes only on APPROVED. **The user who asked may approve** (tried). |
| A waiver above the bill's total, a second waiver, and a waiver on a paid bill are refused. | **Tried and true:** `exceedsBillTotal`; `alreadyExists` — **also after the first was REJECTED**; `billNotEligible` on a bill the backend holds as PAID. The backend checks against the total, not the balance; the module checks the balance (W1). |
| A bill paid in part and waived for the rest becomes PAID. | **Tried and false:** paid 400 + waived 600 of 1,000: **stays POSTED**; it became PAID only at the next payment (0.01). A bill wholly waived **stays PENDING**. Hence S2 is the module's own. |
| A bill made with status PAID and no payment is refused. | **Tried and false:** accepted and read back PAID. The module always sends PENDING. |
| The bill's representation can carry the visit's attributes, the lines, payments and waiver (`BILL_REP`). | **Tried and true** for `visit:(uuid,attributes:(…))` (`null` for a bill with no visit; a replaced attribute is not listed), for `lineItems:(…)` (where `billableService` reads as the service's name), `payments:(…,instanceType:(uuid,name),creator:(display))` (`dateCreated` in milliseconds) and **`discounts:default`**; `discounts:(…named fields…)` gives only `resourceVersion`, tried and false. The patient's `display` reads "10001MJ - Billingtrial Mockpatient". |
| Bills can be listed by day (`startDate`, `endDate`), by patient (`patientUuid`), by status, by cash point and by patient name. | **Tried and true** for each. The day's bounds follow the offset given ("+0300", "+03:00", "-0500" all read); `startDate` 07:23 left out bills made at 07:22. Pages of results carry a `next` link. |
| The visit attribute types O3 uses (Payment Method, Insurance Scheme, Insurance Policy Number) are in the test backend. | **Tried and true**, free text, at most one each per visit. |
| The payer can be written to an existing visit (`POST /visit/<uuid>/attribute`). | **Tried and true.** A second Payment Method attribute **replaced** the first (the first no longer read). |
| The active visit, with its attributes, can be read (`GET /visit?patient=…&includeInactive=false`). | **Tried and true.** |
| The framework gives the logged-in user and the chart's patient without a call by the module. | **Not tried here:** `useSession` and `usePatient` are used so by modules in this repository (theatre scheduling, mortuary). |
| A link in `app-menu-slot` opens a module's own screen; a page in `patient-chart-dashboard-slot` opens in the chart. | **Not tried here:** the theatre scheduling and mortuary modules here use both, with their checks run. |
| The admin's privileges are enough for every call. | **Tried and true** for the admin. **Not tried** for a user with fewer privileges: the billing module's privileges were not read. |

## Rules (the module's own)

1. Money, status, payer, price, refusal and list rules are pure functions in `src/clinical/`: M1 to M4, S1, S2, A1, V1, V2, P1 to P3, B1, R1, W1, W2, L1, L2, U1, U2, D1. `STATUS_RULES` is one table in the code, each line naming its rule.
2. Only `src/data/` calls the backend. Money crosses into the module through M1 and out through M2, in `src/data/` only; no screen does arithmetic on money.
3. No executed strings. Every text through translations. Synthetic data only: the set-up script's services, prices and payment modes, and the settings' schemes, are made up.
4. The module never sends a bill status other than PENDING, and never sends a payment or waiver that R1 or W1 refuses.

## Scenarios

The browser's clock is **not** fixed: bills and payments are timed by the backend's clock, which a check cannot fix. "Today" is the real date. The test backend has had the module's set-up script run (below), and the site is built with the module's site settings (the defaults). "The logged-in user" is the test backend's admin.

Each browser scenario makes its own made-up patient through REST and, where it says so, **starts an active visit** for them (`POST /visit`, visit type "Facility Visit", started 5 minutes before now) and **sets the payer** on it (`POST /visit/<uuid>/attribute`), and **raises bills through REST** (`POST /billing/bill`, as `createBill` sends them) or through the screen, as each says. "Cash bill A" is, for a cash payer: Consultation ×1, Malaria rapid test ×2, Wound dressing ×1, total **KES 1,150.50**. Since the cashier page lists every bill made today on that backend, a scenario on it checks **its own patient's rows** and, for the totals, that each equals the sum over all rows shown (U1) and how much it changed.

1. **The entries are there.** The app menu holds "Cashier"; choosing it opens `/openmrs/spa/cashier` on the All tab. A patient's chart has "Bills" in its left menu, opening the module's chart page.
2. **A new bill, cash payer already set.** Patient with an active visit, payer Cash. On "Bills": "Payer: Cash", "Balance owing KES 0.00", "Unpaid bills 0", "No bill for this patient." "New bill" opens the panel with one empty line and no payer question; `lines` is refused `required`; "Create bill" is off. Choosing Consultation shows the unit price KES 500.00 and quantity 1; "Add service", Malaria rapid test, quantity "2": KES 250.00 and line total KES 500.00; "Add service", Wound dressing: KES 150.50. Total KES 1,150.50; "Create bill" on. After it, the panel shows "Bill <receipt>", status Pending, the three lines in that order, total KES 1,150.50, "No payment.", Balance KES 1,150.50, and offers "Record payment", "Waive", "Close". The chart shows "Balance owing KES 1,150.50", "Unpaid bills 1", one row. Read through REST, the bill has that visit, the cash point of the setting, status PENDING, lines with prices 500.00, 250.00 ×2, 150.50.
3. **New bill: answers refused.** Same patient set-up. In the panel, line 0 with Consultation: quantity "0" → `lines.0.quantity` `invalid`; "100" → `invalid`; "1.5" → `invalid`; "" → `required`; "007" → accepted (7). "Add service", line 1 with Consultation again → `lines.1.service` `duplicate` with `with` 0. "Add service", line 2 left empty → `lines.2.service` `required`. "Remove" on line 2 and on line 1 clears both refusals. "Create bill" stays off while any refusal shows.
4. **New bill, payer not set, insurance.** Patient with an active visit and no payer. The chart shows "Payer: not set". The panel asks *Payer*; with nothing chosen, `payer` is refused `required` and unit prices read "—". Choosing Insurance: *Insurance scheme* and *Member number* refused `required`. With "Mock Health Scheme A" and "MOCK-M-0102", Consultation shows KES 800.00; Full blood count shows KES 650.00 "cash price". After "Create bill": total KES 1,450.00; the chart shows "Payer: Insurance · Mock Health Scheme A · member MOCK-M-0102". Read through REST, the visit has Payment Method "Insurance", Insurance Scheme "Mock Health Scheme A", Insurance Policy Number "MOCK-M-0102".
5. **New bill, payer not set, cash.** As 4 with Cash: Consultation KES 500.00; after "Create bill" the visit's Payment Method is "Cash" and it has no scheme or policy number.
6. **No active visit.** Patient with no visit: "No active visit", the sentence of item 8, and no "New bill". With a bill raised through REST for that patient with no visit, the bill is listed, with payer "No visit" on the cashier page.
7. **A part payment.** Cash bill A through REST. On the cashier page the patient's row reads total KES 1,150.50, paid KES 0.00, waived KES 0.00, balance KES 1,150.50, Pending; it is under Pending, not under Partly paid. "Open", "Record payment": the modes offered are Cash and Mobile money, in that order (no Insurance: the payer is cash); the amount starts as "1150.50". With Cash and "400": "Save payment" on; after it the bill shows a payment "Cash KES 400.00" by the logged-in user, Paid KES 400.00, Balance KES 750.50, status Partly paid; the row moves to Partly paid. Read through REST, the backend's status is POSTED.
8. **Payment: answers refused.** On the bill of 7 after the part payment (balance KES 750.50): no mode → `mode` `required`; amount "" → `required`; "abc", "750.505", "-10", "7.5e2" → `invalid`; "0" and "0.00" → `zero`; "750.51" → `overBalance` ("More than the balance of KES 750.50."); "750.50" and "750.5" accepted; "1,000" → `overBalance`. "Save payment" off while any refusal shows.
9. **Paid in full by two modes.** After 7, a payment of Mobile money "750.50": status Paid, Balance KES 0.00, payments listed oldest first (Cash 400.00, Mobile money 750.50); "Record payment" and "Waive" are not offered; the row is under Paid.
10. **A part waiver, then paid.** Cash bill A, a part payment of 400.00 (as 7), then "Waive": *How much* starts as Whole balance; choosing "Part of it" with "250.50" and reason "Unable to pay": "Save waiver" on. After it: the waiver "KES 250.50 · Unable to pay" by the logged-in user, Waived KES 250.50, Balance KES 500.00, Partly paid; "Waive" is no longer offered, "Record payment" is. Read through REST: one discount, FIXED_AMOUNT 250.50, justification "Unable to pay", status APPROVED, approver the admin. A payment of Cash "500": status **Paid**, Paid KES 900.00, Waived KES 250.50.
11. **Waiver: answers refused.** On a fresh Cash bill A: with "Part of it" and amount "" → `amount` `required`; "0" → `zero`; "1150.51" → `overBalance`; with no reason → `reason` `required`; reason "Other" with no words → `reasonWords` `required`; with "Made-up reason for a check" → accepted. "Save waiver" off while any refusal shows. With "Whole balance" no amount is asked.
12. **Wholly waived.** A Cash bill of Consultation ×1 (KES 500.00) through REST; "Waive", Whole balance, "Other", "Made-up reason for a check": status **Waived**, Waived KES 500.00, Balance KES 0.00, the waiver's reason "Other: Made-up reason for a check"; no "Record payment" and no "Waive"; the row is under Waived. Read through REST, the backend's status is still **PENDING** and the discount APPROVED.
13. **A waiver left unapproved by the backend.** A Cash bill of Consultation ×1 (KES 500.00) through REST, with a discount of 100.00 requested through REST and **not approved**: the bill shows "Waiver awaiting approval: not counted", Waived KES 0.00, Balance KES 500.00, Pending; "Record payment" is offered, "Waive" is not. With the discount REJECTED through REST instead: "Waiver rejected: not counted", and still no "Waive".
14. **Insurance payment.** The bill of 4 (insurance payer): the modes offered are Cash, Mobile money, Insurance. Insurance "1450": Paid.
15. **Overpaid elsewhere.** A Cash bill of KES 500.00 through REST, with a payment of 600.00 posted through REST (the backend accepts it): status Paid, Balance KES 0.00, "Paid more than the total by KES 100.00".
16. **The cashier page's totals.** After 7, 9, 12 and 13 have each run once in the same check (four patients), the page's totals each equal the sums over all rows shown (U1), the tab counts equal the rows under each tab and add up to All's, and the four patients' rows show the statuses written above. Reopening the page after a new REST bill of KES 500.00 shows Bills +1, Billed +KES 500.00, Outstanding +KES 500.00.
17. **The chart's figures.** A patient with three bills through REST: KES 1,150.50 unpaid; KES 500.00 paid in full; KES 500.00 with a payment of 200.00. "Balance owing KES 1,450.50", "Unpaid bills 2"; rows newest first.
18. **Could not load.** With the check making the backend's answer to `GET /billing/bill` fail (HTTP 500, by intercepting the request): the cashier page shows "Could not load today's bills." and "Try again", no totals and no tabs; on letting the request through, "Try again" loads the page. In the chart: "Could not load this patient's bills." and "Try again", and no "New bill".
19. **Could not save.** With `POST /billing/bill/<uuid>/payment` made to fail: "Could not save. Nothing was changed." in the panel, the answers kept, and the bill unchanged on reading again.
20. **Money, pure.** M1: `toMinor(0.125)` 13, `toMinor(2.675)` 268, `toMinor('0.135')` 14, `toMinor(1166.68)` 116668, `toMinor(500)` 50000, `toMinor(-0.005)` −1. M2: 115050 → "1150.50", 5 → "0.05", 0 → "0.00". M3: "KES 1,150.50", "KES 0.00", "KES 1,234,567.89" for 123456789, "-KES 50.00". M4: every example of its row.
21. **Status, pure.** S1 and S2 on: no payment (pending); paid 1 minor unit of 115050 (partlyPaid); waived 100 of 50000, nothing paid (partlyPaid); paid 30000 and waived 20000 of 50000 (paid); waived 50000 of 50000 (waived); paid 60000 of 50000 (paid, credit 10000); total 0 (paid); a PENDING or REJECTED waiver counts 0. `STATUS_RULES` is exactly S2a to S2d in that order. `actionsFor` gives A1's lists, with `waive` absent for a bill with a waiver of any status.
22. **Prices, pure.** P1 for a service with Cash 50000 and Insurance 80000: cash → 50000 `cash`, insurance → 80000 `insurance`, notSet → `null`; for one with Cash 65000 only: insurance → 65000 `cash`; for one with neither (only a Bank transfer price): `null` for every payer. P2 leaves out disabled services and services with no price for the payer, and orders by name ignoring case. P3 gives the setting's order, leaves out a retired mode and a name the backend lacks, and gives Insurance only for an insurance payer.
23. **Refusals, pure.** B1, R1 and W1 give every refusal of their tables, in field order, one per field; `visit` `noActiveVisit` alone; `bill` `nothingDue` alone (R1, W1) and `alreadyWaived` alone (W1). V1 on a "Payment Method" of " insurance " gives `insurance`; of "Mobile money" gives `cash`; with none, `notSet`. V2 gives the attributes in the order written. D1 gives its two examples. U1 and U2 on the figures of 16 and 17.

### Check plan

| Scenarios | Kind |
| --- | --- |
| M1 to M4, S1, S2, A1, V1, V2, P1 to P3, B1, R1, W1, W2, L1, L2, U1, U2, D1; 20 to 23 | Tests of the pure functions of `src/clinical/`. No browser, no backend. |
| 1 to 19 | Browser scenarios against the full site with the module's site settings, after the module's set-up script, on the Docker test backend. |

## The interface a checks session needs

Fixed by this spec. A builder that must change a name says so in a section "Built: what the builder states" at the end of this file; a builder that finds a scenario contradicting a rule says so there, and the rule wins.

- **Module:** folder `billing`, package `@o4-modules/billing`, `"o4Contract": 1`, `"o4Check": { "setUp": "test-backend/set-up.mjs", "siteSettings": "test-backend/site-settings.json" }`.
- **Routes** (`src/routes.json`):
  - `o4Routes`: `[{ "path": "cashier", "component": "cashierPage" }]`.
  - `extensions`: `{ "name": "billing-app-menu-link", "slot": "app-menu-slot", "component": "cashierAppMenuLink" }`, link text **"Cashier"**; `{ "name": "billing-chart-entry", "slot": "patient-chart-dashboard-slot", "component": "billsChartEntry", "meta": { "slot": "patient-chart-bills-dashboard-slot", "path": "bills" } }`, link text **"Bills"**; `{ "name": "billing-chart-page", "slot": "patient-chart-bills-dashboard-slot", "component": "billsChartPage" }`.
- **Addresses:** `/openmrs/spa/cashier`; the chart page at `/openmrs/spa/patient/<uuid>/chart/bills`.
- **Settings:** under `@o4-modules/billing`: `currency`, `cashPointUuid`, `paymentModes`, `insurancePaymentMode`, `cashPriceMode`, `insurancePriceMode`, `payerAttributeTypes`, `payerValues`, `insuranceSchemes`, `waiverReasons`, `otherWaiverReason`.
- **Button and link texts the scenarios press:** "Cashier" (menu), "Bills" (chart link), the tabs "All", "Pending", "Partly paid", "Paid", "Waived", the row action "Open", "Try again", the chart's "New bill", in the panels "Add service", "Remove", "Create bill", "Record payment", "Waive", "Save payment", "Save waiver", "Close"; the radio buttons "Cash" and "Insurance" (payer), the payment modes by their names, "Whole balance" and "Part of it".
- **On both pages.** Everything inside `[data-bl]`, with `data-page` `cashier` or `chart` and `data-state` `loading`, `ready` or `error`.
- **The cashier page** (`data-page="cashier"`):
  - `[data-bl-day]` with `data-date` (`YYYY-MM-DD`).
  - `[data-bl-total="bills|billed|collected|waived|outstanding"]`, each with `data-value` (a whole number: the count, or minor units).
  - Tabs `[data-bl-tab="all|pending|partlyPaid|paid|waived"]` with `data-count` and `aria-selected`; the shown table `table[data-bl-list="day"]`, or `[data-bl-empty="<tab>"]` when it has no row.
  - `[data-bl-error]` and `[data-bl-retry]` when the bills could not be read.
- **Rows** on both pages: `tr[data-bl-bill]`, each with `data-uuid`, `data-receipt`, `data-patient-uuid`, `data-created-at` (`YYYY-MM-DDTHH:MM`), `data-payer` (the bill's `payer.kind`: `cash`, `insurance` or `notSet`; `noVisit` when the bill has no visit), `data-total`, `data-paid`, `data-waived`, `data-balance` (minor units), `data-status` (S2), `data-backend-status` (the backend's, as read), and `[data-bl-open]`.
- **The chart page** (`data-page="chart"`): `[data-bl-owing]` with `data-value` (minor units) and `[data-bl-unpaid]` with `data-value`; `[data-bl-payer]` with `data-kind` (`cash`, `insurance`, `notSet`, `noVisit`), `data-scheme` and `data-member-number` (or empty); `[data-bl-new-bill]` only when there is an active visit; `[data-bl-no-visit]` when there is none; `[data-bl-visit-error]` when the visit could not be read; the bills as `tr[data-bl-bill]` inside `table[data-bl-list="patient"]`, or `[data-bl-empty="patient"]`; `[data-bl-error]` and `[data-bl-retry]` when the bills could not be read.
- **The side panel** (inside `[data-bl]`): `[data-bl-panel="new|bill|payment|waiver"]` with `data-bill-uuid` (empty for `new`).
  - `bill`: `[data-bl-bill-status]` with `data-status` and `data-backend-status`; `[data-bl-figure="total|paid|waived|balance|credit"]` each with `data-value`; lines `tr[data-bl-line]` with `data-service`, `data-quantity`, `data-unit-price`, `data-line-total`; payments `tr[data-bl-payment]` with `data-mode`, `data-amount`, `data-at`; `[data-bl-waiver]` with `data-amount`, `data-status` (`PENDING`, `APPROVED`, `REJECTED`) and `data-justification`, when there is one; the buttons `[data-bl-record-payment]`, `[data-bl-waive]` (present only where A1 offers them) and `[data-bl-close]`.
  - `new`: `[data-bl-field="payer"]` (a fieldset of radio buttons `cash`, `insurance`; present only when the visit's payer is `notSet`), `[data-bl-field="scheme"]` (a `select`, empty first option) and `[data-bl-field="memberNumber"]` (text), both present only when Insurance is chosen; `[data-bl-payer-set]` with `data-kind` when the visit's payer is set; lines `[data-bl-new-line]` with `data-index`, each holding `[data-bl-field="lines.<i>.service"]` (a `select`, option values the services' uuids, empty first option), `[data-bl-field="lines.<i>.quantity"]` (text), `[data-bl-unit-price]` with `data-value` (minor units, or empty) and `data-basis` (`cash`, `insurance` or empty), `[data-bl-line-total]` with `data-value`, `[data-bl-remove-line]`; `[data-bl-add-line]`; `[data-bl-new-total]` with `data-value`.
  - `payment`: `[data-bl-field="mode"]` (a fieldset of radio buttons, values the modes' uuids, labels their names), `[data-bl-field="amount"]` (text).
  - `waiver`: `[data-bl-field="how"]` (radio buttons `whole`, `part`), `[data-bl-field="amount"]` (text, present only for `part`), `[data-bl-field="reason"]` (a `select`, option values the reasons' ids, empty first option), `[data-bl-field="reasonWords"]` (text, present only for `otherWaiverReason`).
  - Every panel but `bill`: `[data-bl-save]`, `[data-bl-close]`; `[data-bl-field-error="<field>"]` with `data-reason` (`required`, `invalid`, `noActiveVisit`, `noPrice`, `duplicate`, `notOffered`, `zero`, `overBalance`, `nothingDue`, `alreadyWaived`) and, for `duplicate`, `data-with`; `[data-bl-save-error]` with `data-name` (the error's name) when the data folder rejects.
- **The clinical folder.** Nothing reads the clock or the backend inside.
  - `src/clinical/money.ts`: `toMinor(value: number | string): number` (M1), `toDecimalString(minor: number): string` (M2), `formatMoney(minor: number, currency: string): string` (M3), `parseAmount(text: string): { ok: true; minor: number } | { ok: false; reason: 'required' | 'invalid' }` (M4).
  - `src/clinical/bill.ts`: `STATUS_RULES` as `[{ rule: 'S2a', status: 'waived' }, { rule: 'S2b', status: 'paid' }, { rule: 'S2c', status: 'partlyPaid' }, { rule: 'S2d', status: 'pending' }]`, each with a `when(figures)` function; `billFigures(bill: Bill): { total, paid, waived, balance, credit, status }` (S1, S2); `actionsFor(bill: Bill): ('recordPayment' | 'waive' | 'close')[]` (A1). `Bill` is the data folder's shape above.
  - `src/clinical/payer.ts`: `readPayer(attributes: { attributeTypeUuid: string; value: string }[], settings): { kind: 'cash' | 'insurance' | 'notSet'; method: string | null; scheme: string | null; memberNumber: string | null }` (V1); `payerToSave(candidate: { payerKind: 'cash' | 'insurance'; scheme: string; memberNumber: string }, settings): { attributeTypeUuid: string; value: string }[]` (V2).
  - `src/clinical/price.ts`: `unitPrice(service: Service, payerKind, settings): { amount: number; priceUuid: string; priceName: string; basis: 'cash' | 'insurance' } | null` (P1); `priceList(services: Service[], payerKind, settings): Service[]` (P2); `paymentModesOffered(modes: { uuid; name; retired }[], payerKind, settings): { uuid; name }[]` (P3).
  - `src/clinical/new-bill.ts`: `newBillRefusals(candidate: { payerKind: 'cash' | 'insurance' | null; scheme: string; memberNumber: string; lines: { serviceUuid: string | null; quantity: string }[] }, context: { visitUuid: string | null; visitPayer: Payer; services: Service[]; settings }): Refusal[]` (B1); `parseQuantity(text: string): number | null` (B1's quantity rule; `null` when refused).
  - `src/clinical/payment.ts`: `paymentRefusals(candidate: { modeUuid: string | null; amount: string }, context: { balance: number; modesOffered: string[] }): Refusal[]` (R1).
  - `src/clinical/waiver.ts`: `waiverRefusals(candidate: { how: 'whole' | 'part' | null; amount: string; reasonId: string | null; reasonWords: string }, context: { balance: number; hasWaiver: boolean; reasons: { id: string; label: string }[]; otherReason: string }): Refusal[]` (W1); `waiverToSave(candidate, context): { amount: number; justification: string }` (W2; called only when W1 gives none).
  - `src/clinical/lists.ts`: `dayList(bills)` and `patientList(bills)` (L1, L2), returning bills; `filterByStatus(bills, tab: 'all' | 'pending' | 'partlyPaid' | 'paid' | 'waived')`; `dayTotals(bills)` (U1); `patientTotals(bills)` (U2); `dayBounds(date, offsetMinutes): [string, string]` (D1).
  - A **Refusal** is `{ field: string; reason: string; with?: number }`, with the field names of B1, R1 and W1's tables (`lines.0.service`, `lines.1.quantity`, …).
- **The data folder.** `src/data/price-list.ts` exports `listServices`, `listPaymentModes`; `src/data/visit.ts` exports `activeVisit`, `setPayer`; `src/data/bills.ts` exports `BILL_REP`, `listBillsOfDay`, `listBillsOfPatient`, `getBill`, `createBill`, `recordPayment`, `waiveBill`, as in "What is read and what is saved". `createBill`'s `lines` are `{ serviceUuid, priceUuid, priceName, unitPrice, quantity }[]` (`unitPrice` in minor units).

## Test set-up

Under amendment 1, in the module's own `test-backend/` folder:

- **`test-backend/set-up.mjs`**, run as `node billing/test-backend/set-up.mjs` with `O4_BACKEND_URL`, `O4_BACKEND_USER`, `O4_BACKEND_PASSWORD`. Safe to run twice: it looks each thing up by its exact name first and makes only what is missing; it changes nothing that is there. It makes:
  - payment modes **"Mobile money"** and **"Insurance"** (`POST /billing/paymentMode`; Cash is there);
  - five made-up services (`POST /billing/api/billable-service`, service type `161627AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` "General medicine service", status ENABLED), prices made up:

    | Service | Short name | Cash | Insurance |
    | --- | --- | --- | --- |
    | Consultation | CONS | 500.00 | 800.00 |
    | Malaria rapid test | MRDT | 250.00 | 400.00 |
    | Full blood count | FBC | 650.00 | — |
    | Wound dressing | DRSG | 150.50 | 200.00 |
    | Chest X-ray | CXR | 1200.00 | 1500.00 |

  It exits 0 when all are there, and non-zero, naming what failed, otherwise. A service of the same name made by hand with other prices is left as it is, and the scenarios may then fail: the script prints a warning when a service's prices differ from the table.
- **`test-backend/site-settings.json`**, keyed by `@o4-modules/billing`, holding the defaults.

The backend's four existing services have no price and are never offered (P2).

## What production would need

- **The billing module's own checks on the server**: a payment above 0 and no more than the balance; a bill with at least one line, quantities above 0, prices not below 0; a status that counts approved waivers (a bill paid in part and waived for the rest is settled; one wholly waived is not left pending); a waiver checked against the balance, not the total. Without them, another client (or a second cashier at the same moment) can overpay a bill or record a negative payment, as tried. Two cashiers paying the same balance at once both succeed today.
- **Who may do what:** privileges for raising a bill, taking payments and waiving, with **a waiver approved by someone other than the cashier who records it**, as O3's discount requests allow. The module records and approves in one step (K5).
- **A reference for mobile money and insurance payments** (a transaction code, a claim or authorisation number), as payment mode attribute types, which the REST API refused to make (tried); a site would make them through the billing module's administration, and the module would ask for and send them.
- **The price list and payment modes a site really uses**, its own prices and schemes, its cash points (and which a cashier works at), and the currency.
- **Coded values** where a site reports on them: the payer (CIEL 168882 and its answers), the scheme, the waiver's reason (a new question; CIEL 142514 and 5622 as answers), imported into the dictionary (most are missing from the test backend).
- **The clinical choices K3 to K13** set by the facility's finance office, against the country's rules on user fees, exemptions and waivers.

## Checks set aside

- **`4-payments.scenario.ts`, scenario 7 (a part payment): the row's items text "Consultation, Malaria rapid test ×2, Wound dressing".** The check makes Cash bill A through REST with all three lines in one `POST /billing/bill`. The backend renumbers `lineItemOrder` in an order of its own when a bill is made so (tried: four times the same input, three different orders; 2 of 4 runs of this check failed, 1 of 3 passed on a rerun), so the bill's lines come back in a different order and the row lists them in that order. The module shows lines in the order the backend keeps; its own `createBill` adds lines one at a time and keeps the order (scenario 2 passes). Left as written. A fix in the check would make the bill the same way.

Results of the last run on the Docker test backend: pure tests 268 of 268; browser tests 20 of 21 passed in a full run (the one above failing), no test skipped.

## What it leaves out

- **Insurance claims**, pre-authorisation, benefit packages and scheme caps (KenyaEMR's), and an insurer paying part of a bill by rule.
- **Refunds, cancelling or editing a bill**, adding lines to a bill once made, voiding a payment.
- **Printing** a receipt or an invoice.
- **Change**: the cash handed over is not recorded apart from the amount paid; the cashier works out change by hand.
- **A reference number** for mobile money or insurance payments (see "What production would need").
- **Blocking care or orders** while a bill is unpaid, and "payment required" prompts (KenyaEMR's and AMPATH's).
- **Bills raised from orders** (a lab test ordered adds its price), deposits and credit, exemptions by rule (age, programme), a percentage waiver, a waiver of one line, an approval step.
- **Cash points and shifts** (KenyaEMR's clock-in), other days than today on the cashier page, search, reports and the price list's administration.

## What I do not know

- **Whether a finance office would accept K3 to K13**, above all the waiver approved by the cashier who records it (K5) and part payment allowed everywhere (K4). **A cashier should read K3, K4, K5 and K9 first; a clinician K7, K8 and K10.**
- **What AMPATH runs today:** its published billing package calls the `cashier` resources and its published admin package is an empty template; whether its sites run O3's app on the newer billing module was not found.
- **Whether the billing module's privileges let a cashier (not an admin) make every call here**: not read, not tried.
- **Whether the backend's `dateCreated` for a bill and a payment is the server's local time or UTC on every site**: on the test backend it reads in UTC (`+0000`) and is turned into the browser's time zone; a server set to another zone was not tried.
- **Whether `usePatient` gives the identifier the cashier knows the patient by**: the module uses the identifier in the bill's patient `display`, which is the backend's preferred one.

## Notes for `docs/backend-friction.md`

- The billing module accepts a payment above the balance, of 0 and below 0, a bill with no line, a quantity of 0 and a negative price, and a bill created as PAID with no payment.
- Its status ignores an approved discount until the next payment; a wholly waived bill stays PENDING.
- A rejected discount still blocks any other discount on the bill.
- Payment mode attribute types cannot be made through REST; a payment's time cannot be given.
- `discounts` in a custom representation expands only as `discounts:default` (or `full`, `ref`), not with named fields.
- `POST /billing/api/billable-service` answers `true`, not the service; a duplicate name is accepted.
- A bill with no cash point fails with HTTP 500, not a validation message.
- The bill's patient comes as "<identifier> - <name>" in one `display` text, which the module must split.

## Built: what the builder states

Choices the spec left open, and the places where the build differs from the text above.

- **A bill's lines are added one at a time.** `createBill` makes the bill with its first line and adds each next line by updating the bill (`POST /billing/bill/<uuid>` with `lineItems`: the existing lines by uuid, then the new one). Reason: sent all at once, the backend renumbered `lineItemOrder` in an order of its own (tried: the same three lines came back in a different order in each of four bills), so "the lines in order" (scenario 2) could not hold. Added one at a time, the order is kept (tried: five lines, three bills). The cost: a failure part-way leaves a bill with fewer lines, and the panel then says "Could not save"; nothing in this version voids it.
- **The payment's `amount` and `amountTendered` are JSON numbers**, as M2's note says; text is refused by the backend (HTTP 400, "String cannot be cast to Double"). The discount's `discountValue` is sent as a number too.
- **Set-up.** A new billable service is made with `POST /billing/billableService` (name, short name, service type, status) and its prices are then set by updating it with `servicePrices`; the first call answers HTTP 500 after saving the service (its empty price list does not convert), so the script looks the service up again by name. The set-up script reads `O4_BACKEND_URL`, `O4_BACKEND_USER`, `O4_BACKEND_PASSWORD` (and, as the other modules' scripts do, `OPENMRS_BACKEND`, `OPENMRS_USER`, `OPENMRS_PASSWORD`).
- **The data folder reads the payer's attribute types from settings through a module-level variable** (`setPayerSettings` in `src/data/bills.ts`, set by the screens when they read the settings) because the spec's data functions take no settings argument.
- **`data-state` on the cashier page** goes back to `loading` while "Try again" reloads; a silent re-read after a save keeps the rows shown.
- **A refusal of the visit's payer (`bill` field) is shown under the fields** ("Nothing is due on this bill.", "This bill has a waiver already."), which only appears if the panel is open on a bill another cashier changed.
- **A waiver the backend recorded but did not approve** (`WaiverNotApproved`): the panel stays with "The waiver was recorded but not approved, so it does not count yet. Close this panel and open the bill again." and the page's list is read again.
- **Credit figure:** `[data-bl-figure="credit"]` is present only when the credit is above 0.
- **No concept, encounter or observation is saved**, as the spec says.
- **Screens.** `docs/screens/` holds every state, taken at device scale factor 2 on the Docker test backend with made-up patients; the numbering follows the spec's table (1 to 10), with letters for the further states.
