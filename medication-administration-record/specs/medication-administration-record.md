# Spec: Medication administration record

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 19 Dec 2026 for contract 1 with amendment 1. Nothing is built. A builder builds from it without waiting for approval; the project owner judges the running app afterwards.

## Purpose

A nurse on a ward giving medicines to an inpatient needs, at each round, to see on one page every medicine the patient is prescribed, which doses fall due today and at what hour, which have been given and by whom, which were not given or held and why, and above all which doses are overdue or were missed. At handover the next nurse needs the same page for the shift that has just ended.

This module is one page in the patient chart, "Medication administration": a grid of the day's hours, one row per active inpatient drug order, each due dose in the column of its hour, marked given, given late, not given, held, due now, missed or not yet due. One action, in the chart's side panel: record a dose as given (time, by the logged-in user), not given (with a reason) or held (with a reason). Due times are worked out from each order's frequency by a stated table; nothing is typed in by hand.

## What it is modelled on

KenyaEMR's packages for OpenMRS 3 on the npm registry, read on 19 Dec 2026 (searched for `@kenyaemr` names with "ward", "inpatient", "medication", "mar"): `@kenyaemr/esm-medication-administration-app` 4.0.1-pre.6 and the "Treatment sheet" tab of `@kenyaemr/esm-ward-app` 8.5.6's in-patient dashboard. They were read for what they give the user; nothing was copied.

What they have:

- **The medication administration app** is a patient chart extension with two tabs. "Medication requests" is a paginated table of the patient's medication requests (date, one line of drug, dose, route and frequency, prescriber), each with an "Administer" action. "Medication administrations" lists what was recorded, newest first (date, drug, remarks, status, performer).
  - "Administer" opens a side panel. It shows the order, then asks for a date and a time (not in the future; not before the order), a status and an optional note.
  - The status is one of FHIR's seven codes (in progress, not done, on hold, completed, entered in error, stopped, unknown), with no coded reason. The performer is the logged-in provider, and the dose is copied from the order.
  - It reads and writes FHIR `MedicationAdministration` (`POST /ws/fhir2/R4/MedicationAdministration`), linked to the `MedicationRequest`.
  - It works out no due times, and nothing late or missed. Separate privileges guard viewing and adding.
- **The ward app's treatment sheet** lists the doses given and the fluids given as two logs (name, dose, route, frequency, time and date given, provider). Its "Add" panel offers the patient's active inpatient drug orders, each with "<n> of <limit> times today", and records the times given today.
  - The daily limit is the order's frequency per day, or is read from the frequency's words. An as-needed order has no limit, and an order at its limit is locked for the day.
  - Each dose is saved as an observation group in an encounter, with the order's details in a text observation. A dose is either given or not recorded: there is no not given, held, late or missed.

What O4's module keeps: the active inpatient drug orders read through the REST API with their dose, route and frequency (the ward app's reading); recording a dose as given, not given or held, with the time and the logged-in provider (the administration app's statuses, cut to three); as-needed orders with no limit. What it adds: due times worked out from the frequency by a table; a grid of the day by the hour; a window around each due time, so that a dose is marked given late, due now or missed; a coded reason for not given and held; the previous days. What it leaves out is under "What it leaves out".

## Where it lives

- **An entry "Medication administration" in the patient chart's left menu,** opening the page in the chart's main area: a piece in `patient-chart-dashboard-slot` made with `createDashboard`, path `medication-administration`, shown for every patient. The Labour Care Guide's pattern.
- **"Record" opens in the chart's own side panel** (O3's workspace), as the Labour Care Guide's amendment 2 and the mental health follow-up do: a half-filled record survives moving around the chart, and the chart warns before it is thrown away.

## What the user sees and does

Mockups 1 to 7, drawn from [mockups/mockups.html](mockups/mockups.html). Every person, order, time and note is made up and belongs to no one; "now" in them is Friday 18 Dec 2026, 11:20.

| Screen or state | Picture |
| --- | --- |
| 1. The day, mid-morning | [mockups/1-day.png](mockups/1-day.png) |
| 2. Recording a dose given | [mockups/2-record-given.png](mockups/2-record-given.png) |
| 3. Recording a dose held: a note required | [mockups/3-record-held.png](mockups/3-record-held.png) |
| 4. A time refused | [mockups/4-time-refused.png](mockups/4-time-refused.png) |
| 5. The previous day: a stopped order, two records for one dose | [mockups/5-previous-day.png](mockups/5-previous-day.png) |
| 6. No inpatient medication orders | [mockups/6-no-orders.png](mockups/6-no-orders.png) |
| 7. A setting is missing | [mockups/7-settings-missing.png](mockups/7-settings-missing.png) |

1. **The day.** A heading with the day shown ("Friday 18 Dec 2026", and "Today" when it is today), "Previous day" and, except on today, "Next day". The page opens on today. Days after today are not offered.
2. **The summary line** for the day (rule W7): "Missed <n> · Due now <n> · Given late <n> · Not given <n> · Held <n> · Given on time <n> · Not yet due <n>". Missed is red and due now blue when above 0. As-needed and no-set-times doses given are counted after it: "· Other doses given <n>".
3. **The grid:** one row per order on the day (rules O1 to O4), and 24 columns, 00 to 23, for the hours of the day. The current hour's column is shaded on today.
   - The first column is the order. It shows the drug, the dose and unit, the route and the frequency. An as-needed order shows "As needed: <condition>". A no-set-times order shows "No set times" with its dosing instructions. Under these: "Started <date time>", and "Stopped <date time>" or "Until <date time>" when the order has an end. Any part missing from the order is left out.
   - Each due dose (rules S1, S2) is in the column of its due hour, marked by its state (rules W3, W4):
     - *not yet due*: an empty circle and the due time;
     - *due now*: a blue filled circle, "Due" and the due time, and the cell is a button;
     - *missed*: red, "Missed" and the due time, a button;
     - *given*: green "✓" and the time given;
     - *given late*: amber "✓ Late" and the time given;
     - *not given*: grey "✕ Not given";
     - *held*: grey "Held".
   - Hovering or focusing a recorded dose shows who recorded it, the time, the reason and the note.
   - When more than one record names the same dose (rule W2), the cell adds "2 records" (or the number).
   - Other records of the day (rule W6) are in the column of the hour they were given, green "✓" and the time, or grey for not given and held.
   - On today's page, an as-needed or no-set-times order has a "Record a dose" button at the end of its row while it is active now (rule D1).
4. **Under the grid,** a key to the marks, and the sentence: "Due times follow the ward's standard times for each frequency; a dose counts as on time within <the windows of W1> of its due time."
5. **Record** (mockups 2 to 4), from a due or missed dose, or from "Record a dose". The side panel, titled "Record a dose", first repeats the order and the dose: drug, dose, route, frequency, and "Due <time>", or "As needed"/"No set times". Then:
   - *Outcome* (required): Given / Not given / Held. As-needed and no-set-times orders offer only Given (rule D4).
   - *Given:* *Time given*, a date and a time. It starts as now and is checked against rule D2, which refuses it with its reason. *Given by*: the logged-in user's name, not editable.
   - *Not given:* *Reason*, from the site's list for not given (required).
   - *Held:* *Reason*, from the site's list for held (required).
   - *Note* (free text): required when the reason is "Other", optional otherwise (rule D3).
   - Save is off while an answer is missing or refused, and the panel names which. Save closes the panel and the page reads the day again.
   - When the logged-in user has no provider record, the panel says "Your user has no provider record, so a dose cannot be recorded." and Save is off.
6. **No orders** (mockup 6): "No inpatient medication orders on <day>." The summary line and the grid are not shown.
7. **A setting missing** (mockup 7): the Labour Care Guide's missing-settings page, reused. It names each missing setting; nothing is read and nothing offered.
8. **A failed read or save** says so in one line, keeps a half-filled record as it was, and shows nothing it has not read back from the backend.
9. **While the page is open on today,** it works the states out again every minute from the clock, without reading the backend again.

**Nothing on any screen is mocked.** The orders are read from the standard backend. The doses are saved in it as encounters with observations, each linked to its order. The page carries no mocked-data band. The backend has no medication administration record of its own (tried, below); "What production would need" says what would replace the encounters.

## The clinical rules

**Not verified by the project owner.** See "Clinical choices made for the demonstration" for the sources and what was chosen where they leave room.

Times are `YYYY-MM-DDTHH:MM` on the clinic's clock, days `YYYY-MM-DD`; a day runs from 00:00 to 00:00 of the next day. "Now" is handed in; nothing inside reads the clock.

### Orders on the page (`src/clinical/orders.ts`)

| # | Rule |
| --- | --- |
| O1 | An order is on a day's page when it is a drug order in the care setting `careSettingUuid`, its action is not DISCONTINUE, and its period overlaps the day. The period: its **start** is its scheduled date when it has one, otherwise its date activated. Its **end** is its date stopped when it has one, otherwise its auto-expire date. With neither, it has no end. Overlap means the start is before the next day's 00:00 and, when it has an end, the end is after the day's 00:00. |
| O2 | Each order is one of three kinds. **As needed** when it is marked as needed, whatever its frequency. Otherwise **scheduled** when its frequency per day is a line of `DUE_TIMES` (S1). Otherwise **no set times**: no frequency, free-text dosing, or a frequency per day not in the table. |
| O3 | The rows are ordered by drug name, A to Z, ignoring case; an order with no drug uses its concept's name. The same name: earlier start first. |
| O4 | An order with no dose, unit, route or frequency shows what it has; a free-text order shows its dosing instructions. Nothing is worked out from the free text. |

### Due times (`src/clinical/schedule.ts`)

| # | Rule |
| --- | --- |
| S1 | `DUE_TIMES`, the standard times by frequency per day: **1** 08:00 · **2** 08:00, 20:00 · **3** 06:00, 14:00, 22:00 · **4** 00:00, 06:00, 12:00, 18:00 · **6** 02:00, 06:00, 10:00, 14:00, 18:00, 22:00 · **8** every three hours from 00:00 to 21:00 · **12** every two hours from 00:00 to 22:00 · **24** every hour from 00:00 to 23:00. |
| S2 | A scheduled order's doses on a day are the table's times on that day that are at or after its start and, when it has an end, before its end. A dose exactly at the start is due; one exactly at the end is not. |
| S3 | An as-needed or no-set-times order has no due doses. |

### Windows and the state of a dose (`src/clinical/doses.ts`)

| # | Rule |
| --- | --- |
| W1 | `WINDOWS`, the window either side of a due time, by frequency per day: **1** 120 minutes · **2, 3, 4, 6** 60 minutes · **8, 12, 24** 30 minutes. |
| W2 | A dose's **records** are the records of the same order whose scheduled time equals its due time, to the minute. When there are several, the one with the latest time (time given, or time recorded) counts; at the same minute, the one later in the list handed in counts. The rest are counted ("2 records") and not otherwise shown. |
| W3 | A dose with no record, with now handed in: **not yet due** (`upcoming`) when now is before due − window; **due** from due − window to due + window, both included; **missed** when now is after due + window. |
| W4 | A dose with a record: **given** (`givenOnTime`) when the time given is at or before due + window; **given late** (`givenLate`) when after it; **not given** (`notGiven`) and **held** (`held`) as recorded, never late or missed. |
| W5 | A record whose status is missing, or is not one of the three answers, is treated as absent: not counted, not shown, and the dose keeps the state W3 gives it. |
| W6 | **Other records of the day:** the records of an order on the page that have no scheduled time and were made on the day (as-needed and no-set-times doses), and the records whose scheduled time is on the day but is no due time of that order (S2), for instance after its frequency was changed. Each is shown at the hour of its time. None is ever late or missed. A record of an order not on the day's page is not shown. |
| W7 | **The day's counts,** over the scheduled doses of the day: `missed`, `due`, `upcoming`, `givenOnTime`, `givenLate`, `notGiven`, `held`; and `otherGiven`, the other records (W6) with status given. |

### Recording a dose (`src/clinical/recording.ts`)

| # | Rule |
| --- | --- |
| D1 | **What can be recorded:** a scheduled dose that is due or missed and has no record, on any day's page; and a new dose of an as-needed or no-set-times order while it is active now (started, and not ended at now), from today's page only. A dose not yet due, or already recorded, cannot be recorded, nor can a dose be changed. |
| D2 | **Time given**, for Given only, refused, checked in this order: missing (`required`); after now, to the minute (`future`); before the order's start (`beforeStart`); for a scheduled dose, before due − window (`tooEarly`). Any later time is accepted and, past the window, is given late (W4). |
| D3 | **Reason:** required for Not given and for Held (`required`), from that outcome's list. **Note:** required when the reason is `concepts.otherReason` (`required`); optional otherwise, and for Given. |
| D4 | **Outcome:** required (`required`). An as-needed or no-set-times order offers Given only. |
| D5 | **The record's time:** the time given for Given; now, to the minute, for Not given and Held. Its **scheduled time** is the dose's due time; an as-needed or no-set-times dose has none. |

## Clinical choices made for the demonstration

Made by the spec's author so the builder need not stop for them. **Each is not verified by the project owner.** They were read from the publications' summaries and the packages as published; not checked line by line against the full texts. That is the first thing a physician or a senior nurse should check.

Sources:
- **[ISMP-2011]** Institute for Safe Medication Practices. Acceptable Administration Times for Scheduled Medications. ISMP; 2011.
- **[ASHP-1993]** American Society of Hospital Pharmacists. ASHP guidelines on preventing medication errors in hospitals. Am J Hosp Pharm. 1993;50:305–314. (Its types of error: "omission error", "wrong time error".)
- **[KenyaEMR]** The two packages, as read above.

| # | Choice | Source |
| --- | --- | --- |
| C1 | **Due times are fixed standard clock times by frequency per day** (S1), the same for every patient and every drug, not counted from the first dose: once daily at 08:00, twice daily at 08:00 and 20:00, three times at 06:00, 14:00 and 22:00, four times at 00:00, 06:00, 12:00 and 18:00, and so on. "Every twelve hours" and "Twice daily" both give 08:00 and 20:00, because both are two a day in the backend. | ISMP-2011 asks each hospital to set standard administration times. The times themselves are the module's own, a common pattern: evenly spaced for three, four and six a day, and daytime for once and twice a day. A real ward would set its own. KenyaEMR's ward app counts doses per day but sets no times. |
| C2 | **The window around a due time** (W1): 120 minutes for once a day, 60 minutes for two to six a day, 30 minutes for more often than every four hours. A dose given within the window is on time. | Read from ISMP-2011's summary: within 2 hours for daily or less often, within 1 hour for more often than daily but not more often than every 4 hours, within 30 minutes for time-critical medicines. Using 30 minutes for every 3, 2 and 1 hours is the module's own, from the shorter interval. **Time-critical medicines (for instance some antibiotics, insulin, anticonvulsants) are not singled out:** ISMP-2011 leaves the list to each hospital. |
| C3 | **"Missed" means not recorded by the end of the window,** and is shown until a record is made. A dose can still be recorded as given afterwards, and is then "given late". | The module's own. ASHP-1993 calls a dose given outside a set window a "wrong time error" and a dose not given before the next scheduled dose an "omission error". This module marks earlier than an omission: at the end of the window, so that it is seen while it can still be given. |
| C4 | **A dose cannot be recorded as given more than one window before its due time** (D2 `tooEarly`): it belongs to an earlier dose or should wait. | The module's own, from C2. |
| C5 | **As-needed orders show no due times and are never late or missed;** each dose given is recorded when it is given, with no limit per day and no minimum interval. The frequency is shown as prescribed (for instance "Every six hours"). | ISMP-2011's times are for scheduled medicines only. KenyaEMR's ward app also sets no limit for as-needed orders. A minimum interval between as-needed doses is left out (see "What it leaves out"). |
| C6 | **No set times** for an order whose frequency is not in the table or which has free-text dosing: the page does not guess from the words. KenyaEMR's ward app does read "every N hours", "TDS" and so on from free text; this module does not. | The module's own, to keep one rule. |
| C7 | **The reasons for not giving a dose** offered on the test backend: Refusal of treatment by patient, Patient currently unavailable, Medications unavailable, Vomiting, Other. | A short list in CIEL's words. KenyaEMR's administration app has no reason list, only a note. |
| C8 | **The reasons for holding a dose:** Allow nothing by mouth, Surgery planned, Suspected intolerance to drug, Other. A dose held for a finding at the bedside (for instance a low pulse before a beta-blocker) is "Other" with a note. | CIEL's words, from its "Medication dispense status reason" set (168099) and "Allow nothing by mouth" (170412). |
| C9 | **Given, not given and held are the only outcomes.** FHIR's other statuses (in progress, stopped, entered in error, unknown), which KenyaEMR's administration app offers, are left out. A wrong record cannot be corrected from the page. | The module's own, to keep the smallest core. |
| C10 | **The first dose of a new order is not scheduled at once:** an order started at 10:00 "once daily" is first due at 08:00 the next day. A dose given at once, as a nurse often does, cannot be recorded against a due time. | The module's own; see "What I do not know". |

## What is read and what is saved

All through the OpenMRS REST API, by files in `src/data/` only.

**Read,** when the page opens, when the day changes, and after each save:

- `GET /order?patient=<id>&careSetting=<careSettingUuid>&status=any&t=drugorder&v=custom:(uuid,action,dateActivated,scheduledDate,urgency,dateStopped,autoExpireDate,asNeeded,asNeededCondition,dose,doseUnits:(display),route:(display),frequency:(display,frequencyPerDay),dosingType,dosingInstructions,drug:(display),concept:(display))` (tried: lists stopped and expired orders with `dateStopped` and `autoExpireDate`; `status=active` leaves them out). The data folder reads page after page.
- `GET /encounter?patient=<id>&encounterType=<encounterTypeUuid>&v=custom:(uuid,encounterDatetime,encounterProviders:(provider:(person:(display))),obs:(uuid,concept:(uuid),value,order:(uuid)))`: every dose record with its observations and the order each names. Voided ones are not returned. The data folder reads page after page.
- `GET /concept/<id>?v=custom:(uuid,display)` for each id in `notGivenReasons` and `heldReasons`, for the names in the lists.
- The logged-in user's name and provider, and the session's location, from the framework's session.

The data folder hands the clinical functions:

- each order as plain values: its id, the drug's name (or the concept's), dose, unit, route, frequency's name, frequency per day, as needed, the condition, dosing instructions, start and end (O1), and whether its action is DISCONTINUE;
- each record as plain values: its id, the order it names, its time, its scheduled time, its status (`given`, `notGiven`, `held`, or none: rule W5), reason, note and who recorded it.

A record's observations name no order, or several different orders, then it is not handed in.

**Saved,** by "Save" in Record: one encounter of `encounterTypeUuid`. Its `encounterDatetime` is the record's time (D5); its location is the session's location; the logged-in user's provider is under `encounterRoleUuid`. It has no visit and no form. Its observations, each with `order` set to the order's id and `obsDatetime` equal to the encounter's:

- `concepts.administrationStatus`: `concepts.given`, `concepts.notGiven` or `concepts.held`;
- `concepts.scheduledTime`: the due time, as a date and time, only for a scheduled dose;
- `concepts.reason`: the chosen answer, only for Not given and Held;
- `concepts.note`: the text, only when given.

Nothing else is written: no change to the order, no dispense, no visit. An observation is never changed or voided.

### Settings

O3's settings system, under `@o4-modules/medication-administration-record`. Labour Care's shape. A site that has not set one marked "required" sees the missing-settings page with its name.

| Setting | What | Default |
| --- | --- | --- |
| `careSettingUuid` | The care setting whose drug orders are shown | none; required |
| `encounterTypeUuid` | The encounter type of a dose record | none; required |
| `encounterRoleUuid` | The role of the person recording | `a0b03050-c99b-11e0-9572-0800200c9a66`, the role "Unknown" every OpenMRS ships with |
| `notGivenReasons` | The answers offered as reasons for Not given, a list of concept ids | none; required, at least one |
| `heldReasons` | The answers offered as reasons for Held, a list of concept ids | none; required, at least one |
| `concepts.<name>` | One for each concept below | none; required |

### The concept for every setting

Searched on 19 Dec 2026 in this order: the Docker test backend (by CIEL id; its care settings, order types, frequencies and encounter types); CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, candidates read with their answers and set members); Open Concept Lab across every source, for what CIEL lacks. "CIEL n": its id in an OpenMRS dictionary is n padded with "A"s to 36 characters.

| Setting | Uses | In the test backend? | Searched with; turned down |
| --- | --- | --- | --- |
| `careSettingUuid` | "Inpatient", `c365e560-c3ec-11e3-9c1a-0800200c9a66` | **Yes** (core OpenMRS) | `GET /caresetting`. Care settings are core metadata, not concepts |
| `encounterTypeUuid` | "Medication administration", `7d3a4c61-2b8e-4f0a-9c55-0e1f6a2b3c4d`, made up for this module | **No**: the set-up adds it | `GET /encountertype`: none fits ("Inpatient Note", "Order" and the others are for other things). Encounter types are a site's metadata; CIEL has none |
| `concepts.administrationStatus` | A new concept, "Medication administration status", Coded, Question, id `9b1f2e64-5a0c-4d7e-8f31-6c2a7e9d0b15`; answers below | **No**: the set-up adds it | CIEL: "medication administration", "administration status", "medication given", "dose given", "drug administered", "medication given status", "not done". CIEL 166665 "Treatment given" (Yes/No/Unknown) turned down: it has no held. CIEL 167157 "Medication dispense status" turned down: it is a set of answers for a dispense, not a question. Across Open Concept Lab, "medication administration status": nothing standard (FHIR's code system `medication-admin-status` is not a concept dictionary; its codes are the answers' meaning) |
| `concepts.given` | CIEL 1267 "Completed" (FHIR `completed`) | Yes | answer of the status |
| `concepts.notGiven` | CIEL 1118 "Not done" (FHIR `not-done`; CIEL maps it SAME-AS `not-done`) | Yes | CIEL 162854 "Medication not administered" turned down: not in the test backend, and 1118 matches FHIR's status |
| `concepts.held` | CIEL 167154 "On hold" (FHIR `on-hold`) | Yes | answer of the status |
| `concepts.scheduledTime` | A new concept, "Scheduled date and time of medication dose", Datetime, Question, id `3c8e5f20-7b1d-4a96-a2e4-5d0f9c1b7e38`, mapped SAME-AS LOINC 90118-1 "Date and time of scheduled task" | **No**: the set-up adds it | CIEL: "scheduled date time", "scheduled time", "time due", "scheduled administration time". CIEL 170954 "Medication administration date/time" turned down: it is the time given, which the encounter's time holds. Across Open Concept Lab: LOINC 90118-1 |
| `concepts.reason` | A new concept, "Reason medication not given", Coded, Question, id `5e2d7a93-1c4f-4b08-9e6a-8f3b2c0d1a57`, mapped SAME-AS LOINC 72113-4 "Reason medication not given NEMSIS"; answers below | **No**: the set-up adds it | CIEL: "reason medication not given", "reason not administered", "dose not given", "withheld", "drug withheld". CIEL 1743 "Reason for not receiving any treatment" turned down: its answers are about transport and money. CIEL 168099 "Medication dispense status reason" turned down: a set, not a question. Across Open Concept Lab: LOINC 72113-4 |
| `notGivenReasons` | CIEL 127750 "Refusal of treatment by patient", 1899 "Patient currently unavailable", 1754 "Medications unavailable", 122983 "Vomiting", 5622 "Other" | Yes, each | "patient refused medication", "patient away from ward", "drug out of stock", "vomiting after medication". 1899 and 1754 are Coded questions in CIEL, used here as answers, as CIEL's own set 168099 uses 1754 |
| `heldReasons` | CIEL 170412 "Allow nothing by mouth", 168097 "Surgery planned", 168096 "Suspected intolerance to drug", 5622 "Other" | 5622 yes; **170412, 168097, 168096 no**: the set-up adds them | "nil by mouth", "medication held", "drug withheld", and CIEL 168099's members. Nothing in CIEL for "held for a finding at the bedside" (C8) |
| `concepts.otherReason` | CIEL 5622 "Other" | Yes | |
| `concepts.note` | CIEL 161011 "Free text comment", Text | Yes | "comment" |

**Also found, not used:** CIEL 170954 "Medication administration date/time" and 170955 "Medication route of administration" (members of 170958 "Prehospital medication administration construct", an observation group for one dose given outside a hospital); 165169 "Administered dose" (a set: quantity per dose, dosing unit); 168978 "Partial dose administered"; 162854 "Medication not administered"; the frequencies in the test backend, each a CIEL concept (160862 Once daily, 160858 Twice daily, 160866 Thrice daily, 162249 Every six hours, 162247 Every four hours, 162246 Every three hours, 162245 Every two hours, 162244 Every hour, 162251 Every twelve hours).

**Not found:** a CIEL question for the outcome of a dose (given, not given, held); a CIEL date and time a dose is scheduled for; a CIEL question for the reason a dose was not given. The three new concepts above are made only for these.

## Backend assumptions, tried

On 19 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0), with short scripts through the REST API and FHIR, on one made-up patient ("Madeup Marprobe"), at "Inpatient Ward", as the test backend's admin. Afterwards the patient, its encounters and its orders were voided and the two dispenses purged. Two orders could not be voided directly: HTTP 500, "A collection with cascade=all-delete-orphan was no longer referenced". Voiding their encounters voided them. A made-up encounter type made to try the API could not be purged (HTTP 500: its voided encounters still point at it) and was retired instead; it stays, retired, on that one backend, as "Madeup medication administration probe". A made-up concept and reference term were purged.

| Assumption | Result |
| --- | --- |
| The backend has an inpatient care setting and a drug order type. | **Tried and true:** "Inpatient" `c365e560-c3ec-11e3-9c1a-0800200c9a66`; "Drug Order" `131168f4-15f5-102d-96e4-000c29c2a5d7`. |
| A patient's active drug orders in one care setting are read in one call with dose, unit, route, frequency (with frequency per day), as needed and its condition, start and end. | **Tried and true** (`/order?patient&careSetting&status=active&t=drugorder&v=custom:(...)`). |
| `status=any` also lists stopped and expired orders. | **Tried and true:** a discontinued order is listed with `dateStopped`. The DISCONTINUE order itself was not listed (`status=inactive` lists only the stopped one). The module still ignores DISCONTINUE (O1). |
| `status=active` leaves out an order not yet started. | **Tried and false:** an order with `urgency` ON_SCHEDULED_DATE and a `scheduledDate` two days ahead is listed as active. The module takes the scheduled date as the start (O1). |
| `asOfDate` gives the orders active at a past moment. | **Tried and true.** The module does not use it: it reads `status=any` once and works the day out (O1). |
| Every simple order has a frequency. | **Tried and true:** an order with simple dosing and no frequency is refused (HTTP 400). A free-text order has none, and has its dosing instructions instead. |
| The test backend's frequencies carry a frequency per day. | **Tried and true:** Once daily 1, Twice daily 2, Thrice daily 3, Every six hours 4, Every four hours 6, Every three hours 8, Every two hours 12, Every hour 24, Every twelve hours 2. There is no "as needed" or "once" frequency: as needed is a field of the order. |
| An as-needed order keeps its condition. | **Tried and true** (`asNeeded` true, `asNeededCondition` "pain"). |
| An order can be made with a date activated in the past. | **Tried and true** when its encounter is dated before it. **Tried and false** otherwise: HTTP 400 "Date activated cannot be before that of the associated encounter". Checks make the order's encounter first. |
| An order can be made with an auto-expire date. | **Tried and true.** |
| A second active order for the same drug in the same care setting can be made. | **Tried and false:** HTTP 500 "Order.cannot.have.more.than.one". Checks use a different drug for each order. |
| An outpatient drug order needs a quantity and refills; an inpatient one does not. | **Tried and true** (the outpatient one HTTP 400 without them). |
| FHIR has a `MedicationAdministration` resource. | **Tried and false:** HTTP 404 "Unknown resource type 'MedicationAdministration'"; the server's capability statement (FHIR 4.0.1, fhir2 4.3.0) lists `MedicationRequest` (read and search only) and `MedicationDispense`. KenyaEMR's administration app writes to `MedicationAdministration`, so its backend has it; how, not tried. |
| REST has a medication administration resource. | **Tried and false:** `GET /medicationadministration` HTTP 404 "Unknown resource". |
| REST and FHIR have a medication dispense that can hold a dose given or refused, linked to the order. | **Tried and true, turned down.** `POST /medicationdispense` with `drugOrder`, a status (a concept of CIEL's set 167157: "Completed", "Refused"), a `statusReason` (1754) and `dateHandedOver` is saved and read back. Without a status, HTTP 500. FHIR `MedicationDispense` reads them back as `completed` and `declined`. It is turned down because a dispense is the pharmacy handing a medicine out, and O3's dispensing app counts these. |
| An encounter can hold a dose record: observations each linked to the order by `order`, a coded, a date-and-time and a text observation, with the logged-in provider. | **Tried and true** (on a made-up encounter type). Each observation reads back with `order:(uuid)`; the provider reads back with `provider:(person:(display))`. |
| An observation naming an order that does not exist is refused. | **Tried and false:** it is saved, with no order. The module never sends one. A record whose observations name no order is not handed in. |
| The backend refuses an encounter dated in the future. | **Tried and true** (HTTP 400). |
| The backend refuses a dose record dated before its order started. | **Tried and false: it accepts it.** The module refuses it (D2 `beforeStart`). |
| Encounters can be filtered by `fromdate` and `todate`. | **Tried and true.** The module does not use it: a late dose may be recorded the day after it was due, so it reads them all. |
| A voided encounter or order is not listed. | **Tried and true** for encounters. For orders, nothing was listed after the orders and their patient were voided; the orders alone voided was not tried. |
| A concept can be made through REST with a fixed id and a SAME-AS mapping to LOINC. | **Tried and true** (the test backend has a LOINC source; the mapping is made with `POST /conceptreferenceterm` then `POST /concept/<id>/mapping`). A concept with no observations can be purged. |
| An encounter type can be made through REST. | **Tried and true** (with an id given by the backend); a fixed id: not tried, as for concepts it is expected to work. |
| The logged-in user has a provider. | **Tried and true** for the test backend's admin ("Super User"). A user with none: not tried; the panel then refuses to save. |
| The chart's side panel and left-menu entry work for this module. | **Not tried here;** tried for the Labour Care Guide and the mental health follow-up the same way. |

## Rules (the module's own)

1. Clinical logic is pure functions in `src/clinical/`: rules O1 to O4, S1 to S3, W1 to W7 and D1 to D5. `DUE_TIMES` and `WINDOWS` are tables in the code, each line naming its rule.
2. Only `src/data/` calls the backend.
3. No executed strings. Every text through translations. Synthetic data only: no check, mockup or test writes anything that reads as a real person's record.
4. The module never changes an order, never changes or voids an observation, never records a dose that rule D1 does not allow, and never hides a missed dose except by a record of it.

## Scenarios

"The patient" is a made-up patient each check makes, born 2 Apr 1971. "Today" is Friday 18 Dec 2026 and "now" 11:20 unless the scenario says otherwise: the check fixes the browser's clock. The day is in the past for the backend, so a record "now" is accepted. Orders are made through the REST API before the page is opened, in the care setting "Inpatient", in an encounter dated before them. Unless the scenario says otherwise:

- **A**, Amoxicillin 500mg, 500 mg oral, Every six hours;
- **B**, Amlodipine 5mg, 5 mg oral, Once daily;
- **C**, Atenolol 50mg, 50 mg oral, Twice daily;
- each started 17 Dec 2026 07:00, with no end.

Records are made through the REST API when the scenario says "a record"; otherwise through the page.

1. **The entry is there.** On any patient's chart the left menu holds "Medication administration"; choosing it opens the page at `.../chart/medication-administration` on today.
2. **No orders.** For a patient with no drug order, the page reads "No inpatient medication orders on Friday 18 Dec 2026" and shows no grid. Add an outpatient order (Acetaminophen 325 mg, with a quantity and refills): the page still reads so.
3. **The day's doses.** With A, B and C:
   - A shows 00:00 and 06:00 missed, 12:00 due and 18:00 not yet due.
   - B shows 08:00 missed.
   - C shows 08:00 missed and 20:00 not yet due.
   - The rows are in the order Amlodipine, Amoxicillin, Atenolol.
   - The summary reads Missed 4, Due now 1, Not yet due 2, and 0 for the rest.
4. **Given on time.** Record A's 12:00 dose as given at 11:15:
   - After Save the backend holds a new encounter of the type dated 18 Dec 2026 11:15 with the admin's provider.
   - It has exactly these observations, each naming order A: the status 1267, and the scheduled time 2026-12-18 12:00.
   - The cell reads "✓ 11:15"; its details name "Super User".
   - The summary reads Due now 0 and Given on time 1.
5. **Given late.** Record A's 06:00 dose as given at 07:30: the cell reads "✓ Late 07:30" and the summary counts it in Given late. A record given at 07:00 for the same dose reads on time (the window's edge, by the pure tests).
6. **Not given.** Record B's 08:00 dose as not given, reason "Medications unavailable":
   - The backend holds an encounter dated 18 Dec 2026 11:20, with the status 1118, the scheduled time 2026-12-18 08:00 and the reason 1754, each naming order B, and no note.
   - The cell reads "✕ Not given". Missed goes down by one.
7. **Held, with a note for Other.** For C's 08:00 dose, choose Held and the reason "Other" with no note: Save is off and the note is named. Write "Made-up: pulse 48 before the dose" and Save. The backend holds the status 167154, the reason 5622 and 161011 with the text; the cell reads "Held".
8. **Times refused as typed.** Recording A's 12:00 dose as given:
   - 10:59 is refused as too early and 11:00 accepted;
   - 11:21 is refused as in the future;
   - an empty time is refused as required.

   For an as-needed order D (Acetaminophen 325 mg, 650 mg oral, Every six hours, as needed "pain") started 18 Dec 2026 09:00, recording a dose at 08:59 is refused as before its start, and 09:00 accepted.
9. **An order that starts or ends within the day.**
   - An order E (Advil 400mg, 400 mg oral, Every six hours) started 18 Dec 2026 09:00 shows only 12:00 and 18:00.
   - An order F (Allegra 180mg, 180 mg oral, Every six hours) started 17 Dec 2026 07:00 with an auto-expire date of 18 Dec 2026 12:00 shows only 00:00 and 06:00, with "Until 18 Dec 2026 12:00".
   - An order G (Azithromycin, 500 mg oral, Once daily) scheduled to start on 19 Dec 2026 08:00 is not on the page.
10. **As needed.** Order D started 17 Dec 2026 07:00:
    - Its row reads "As needed: pain", has no due dose and offers "Record a dose", whose panel offers only Given.
    - Record a dose given at 09:40: the backend holds the status 1267 naming order D and no scheduled time. The row shows "✓ 09:40" in column 09.
    - The summary's Other doses given reads 1, and nothing of D is ever missed.
11. **No set times.** A free-text order H (Aspirin 325mg, "325 mg by mouth at night") started 17 Dec 2026 07:00: its row reads "No set times" and "325 mg by mouth at night", has no due dose, and offers "Record a dose" with only Given.
12. **The previous day.** With A, a record of A's 17 Dec 18:00 dose given at 18:20 (through the REST API). "Previous day" shows Thursday 17 Dec 2026:
    - A's 12:00 is missed and 18:00 given at 18:20;
    - B and C have no dose before 07:00 and show their 08:00 doses missed (and C's 20:00 missed);
    - "Next day" is offered there and returns to today, where it is not offered.
13. **Every hour.** An order J (Albuterol Inhalation 2.5mg/3ml, 2.5 mg by inhalation, Every hour) started 18 Dec 2026 07:00:
    - at 11:20, 10:00 is missed, 11:00 due, 12:00 not yet due;
    - recording 10:00 as given at 11:10 reads late, and 11:00 as given at 11:20 on time.
14. **Once a day's window.** With B: at 09:30 and at 10:00 the 08:00 dose is due; at 10:01 it is missed. By the pure tests, given at 10:00 is on time and at 10:01 late.
15. **Two records for one dose.** Two records of A's 06:00 dose (through the REST API): given at 06:10, then not given at 06:30 with the reason 127750. The cell reads "✕ Not given" and "2 records". The dose is not offered for recording.
16. **A record with an unknown status.** A record of A's 06:00 dose whose status is CIEL 1065 "Yes" (through the REST API; the backend accepts it): the dose still reads missed and is offered for recording.
17. **A setting is missing.** On a site without `concepts.scheduledTime`, on one with `heldReasons` empty, and on one without `careSettingUuid`, the page names that setting and offers no grid and no action.
18. **A failed save loses nothing.** With the backend made to refuse, Save leaves the side panel open with its values and says the dose was not saved; the page is unchanged.
19. **The side panel keeps a half-filled record.** With Not given and a reason chosen, "Vitals & Biometrics" opened and "Medication administration" opened again, the panel still holds them; "Cancel" raises O3's warning before they are thrown away.

### Check plan

| Scenarios | Kind |
| --- | --- |
| O1 to O4 (9's three orders; an order with no drug; DISCONTINUE; an end before the day; an end exactly at 00:00), S1 to S3 (each line of `DUE_TIMES`; 9's edges: start exactly at a due time, end exactly at one), W1 to W7 (3; 5's 07:00 and 07:30; 13; 14's 09:30, 10:00 and 10:01; 15; 16; a record whose scheduled time is no due time), D1 to D5 (8's edges; 7's note) | Tests of the pure functions of `src/clinical/`. No browser, no backend. |
| 1 to 19 | Browser scenarios against the Docker backend, with the browser's clock fixed, reading the backend afterwards where they say what is saved. |

## The interface a checks session needs

Fixed by this spec. A builder that must change a name says so in a section "Built: what the builder states" at the end of this file.

- **Module:** folder `medication-administration-record`, package `@o4-modules/medication-administration-record`, `"o4Contract": 1`, `"o4Check": { "setUp": "test-backend/set-up.mjs", "siteSettings": "test-backend/site-settings.json" }`.
- **Pieces** (`src/routes.json`):
  - Under `extensions`:
    - `medication-administration-record-chart-entry`, in `patient-chart-dashboard-slot`, made with `createDashboard`, with link text "Medication administration" and `"meta": { "slot": "patient-chart-medication-administration-record-dashboard-slot", "path": "medication-administration" }`;
    - `medication-administration-record-page`, in `patient-chart-medication-administration-record-dashboard-slot`.
  - One workspace, `medication-administration-record-dose`, in the chart's group `patient-chart`, opened with the framework's public `launchWorkspace2`. Its props are `{ orderId: string; due: string | null }`.
- **Address:** `/openmrs/spa/patient/<patient's id>/chart/medication-administration`.
- **Settings:** under `@o4-modules/medication-administration-record`:
  - `careSettingUuid`, `encounterTypeUuid`, `encounterRoleUuid`, `notGivenReasons`, `heldReasons`;
  - `concepts.administrationStatus`, `concepts.given`, `concepts.notGiven`, `concepts.held`, `concepts.scheduledTime`, `concepts.reason`, `concepts.otherReason`, `concepts.note`.

  Missing means an empty `careSettingUuid`, `encounterTypeUuid` or `concepts.*`, or an empty `notGivenReasons` or `heldReasons`.
- **On the page.** Everything inside `[data-mar]`, whose `data-state` is `loading`, `settings-missing`, `failed` or `ready`.
  - `settings-missing`: one `[data-mar-missing-setting="<name>"]` per missing setting, named as above.
  - `ready`:
    - `[data-mar-day]`, with `data-day` (`YYYY-MM-DD`) and `data-today` (`true` or `false`).
    - `[data-mar-previous]`, and `[data-mar-next]` only when the day is before today.
    - `[data-mar-empty]` when no order is on the day; otherwise the rest below.
  - `[data-mar-summary]`, with `data-missed`, `data-due`, `data-upcoming`, `data-given-on-time`, `data-given-late`, `data-not-given`, `data-held` and `data-other-given` (numbers).
  - `table[data-mar-grid]`, with rows `tr[data-mar-order]` in the order of O3. Each row has:
    - `data-order` (the order's id);
    - `data-kind` (`scheduled`, `asNeeded`, `noSetTimes`);
    - `data-window` (minutes; empty unless scheduled);
    - `data-start`, and `data-end` (empty when none).

    Inside each row:
    - `[data-mar-dose]` per due dose, in its hour's `td[data-hour="<00 to 23>"]`. Each has:
      - `data-due` (`YYYY-MM-DDTHH:MM`);
      - `data-dose-state` (`upcoming`, `due`, `missed`, `givenOnTime`, `givenLate`, `notGiven`, `held`);
      - `data-at` (the counting record's time, or empty);
      - `data-records` (a number);
      - `data-reason` (concept id, or empty).

      A dose that can be recorded (D1) is a button.
    - `[data-mar-other]` per other record (W6), in the hour of its time, with `data-at` and `data-status` (`given`, `notGiven`, `held`).
    - `[data-mar-record-new]` on an as-needed or no-set-times row, while D1 allows it.
- **The side panel** (not inside `[data-mar]`):
  - `[data-mar-dose-form]`, with `data-order` and `data-due` (empty for as needed or no set times).
  - Fields `[data-mar-field="<name>"]`:
    - `outcome` (`given`, `notGiven`, `held`; only `given` offered when `data-due` is empty);
    - `date` (`YYYY-MM-DD`) and `time` (`HH:MM`), only for Given;
    - `reason` (concept ids, from the outcome's list);
    - `note`.
  - `[data-mar-given-by]` with the logged-in user's name; `[data-mar-no-provider]` when the user has none.
  - `[data-mar-field-error="<name>"]` with `data-reason` `required`, `future`, `beforeStart` or `tooEarly`. The name is `outcome`, `time`, `reason` or `note`; a refused date and time is named `time`.
  - `[data-mar-save]`, `[data-mar-cancel]`, and `[data-mar-save-failed]` when the backend refused.
- **The clinical folder.** Times `YYYY-MM-DDTHH:MM`, days `YYYY-MM-DD`, on the clinic's clock; nothing reads the clock inside.
  - `Order` is `{ id: string; name: string; dose: number | null; doseUnit: string | null; route: string | null; frequency: string | null; perDay: number | null; asNeeded: boolean; asNeededCondition: string | null; instructions: string | null; start: string; end: string | null; discontinue: boolean }`.
  - `DoseRecord` is `{ id: string; orderId: string; at: string; scheduled: string | null; status: 'given' | 'notGiven' | 'held' | null; reason: string | null; note: string | null; by: string | null }`.
  - `src/clinical/orders.ts` exports:
    - `ordersOnDay(orders: Order[], day: string): Order[]` (O1, sorted by O3);
    - `orderKind(order: Order): 'scheduled' | 'asNeeded' | 'noSetTimes'` (O2).
  - `src/clinical/schedule.ts` exports:
    - `DUE_TIMES`, one line per frequency per day: `{ rule: 'S1', perDay: 1, times: ['08:00'] }` and so on;
    - `WINDOWS`, one line per frequency per day: `{ rule: 'W1', perDay: 1, minutes: 120 }` and so on;
    - `dueTimes(order: Order, day: string): string[]` (S2, S3; empty when not scheduled);
    - `windowMinutes(perDay: number | null): number | null` (null when not in the table).
  - `src/clinical/doses.ts` exports `marDay({ orders, records, day, now })`, with `orders: Order[]`, `records: DoseRecord[]`, `day: string` and `now: string`. It returns:

    ```ts
    {
      rows: Array<{
        order: Order;
        kind: 'scheduled' | 'asNeeded' | 'noSetTimes';
        window: number | null;
        doses: Array<{
          due: string;
          state: 'upcoming' | 'due' | 'missed' | 'givenOnTime' | 'givenLate' | 'notGiven' | 'held';
          record: DoseRecord | null;
          records: number;
        }>;
        others: DoseRecord[];
      }>;
      counts: {
        missed: number; due: number; upcoming: number; givenOnTime: number;
        givenLate: number; notGiven: number; held: number; otherGiven: number;
      };
    }
    ```

    This covers O1 to O3, S2, and W2 to W7. Doses are in due order, others in time order.
  - `src/clinical/recording.ts` exports:
    - `canRecord({ order, due, records, day, now })`, returning `boolean` (D1; `due` null for a new as-needed or no-set-times dose, which is allowed only when `day` is now's day);
    - `givenTimeRefusal(time, { order, due, now })`, returning `null`, `'required'`, `'future'`, `'beforeStart'` or `'tooEarly'` (D2; `time` may be `null`);
    - `recordRefusals({ outcome, reason, note, otherReason, kind })`, returning `Array<{ field: 'outcome' | 'reason' | 'note'; reason: 'required' }>` (D3, D4).

## Test set-up

The module's own `test-backend/` folder (amendment 1), named in `o4Check`: `set-up.mjs` and `site-settings.json`. The script reads `O4_BACKEND_URL`, `O4_BACKEND_USER` and `O4_BACKEND_PASSWORD`, works through the REST API, looks first and leaves alone what is there (a second `POST` of a concept fails with HTTP 500, found by the Labour Care Guide), and is safe to run twice:

- Adds the encounter type "Medication administration" with the id above.
- Adds the three new concepts with the ids, names, datatypes and classes above:
  - "Medication administration status" (Coded, Question), with answers 1267, 1118 and 167154;
  - "Scheduled date and time of medication dose" (Datetime, Question), with a reference term LOINC 90118-1 and a SAME-AS mapping;
  - "Reason medication not given" (Coded, Question), with a reference term LOINC 72113-4 and a SAME-AS mapping, and answers 127750, 1899, 1754, 122983, 170412, 168097, 168096 and 5622.
- Adds under their CIEL ids, with CIEL's name, datatype and class and a SAME-AS mapping to the CIEL number: 170412 "Allow nothing by mouth" (N/A, Procedure), 168097 "Surgery planned" (N/A, Misc) and 168096 "Suspected intolerance to drug" (N/A, Finding).
- Adds no care setting, order, patient, encounter or observation.
- `site-settings.json` names every setting with those ids, `careSettingUuid` the Inpatient care setting, `notGivenReasons` [127750, 1899, 1754, 122983, 5622] and `heldReasons` [170412, 168097, 168096, 5622].
- Checks make their own patients, orders (in an encounter of type "Order" at "Inpatient Ward", dated before the order) and records, and void them afterwards: encounters first, which voids their orders (tried), then the patient. Every free text a check writes is plainly made up ("Made-up: …").

## What production would need

**Nothing the Docker test backend lacks, so nothing is mocked.** The backend has no medication administration record (no FHIR `MedicationAdministration`, no REST resource), but an encounter with observations linked to the order holds a dose record, and the module uses only the core REST API (orders, encounters, observations, concepts). What the test backend lacks are an encounter type and dictionary entries, which the test set-up adds as any site would.

A real site would need:

- **A proper home for a dose given: FHIR `MedicationAdministration`.** It has the status (`completed`, `not-done`, `on-hold`), `statusReason`, `effectiveDateTime`, `performer`, `request` (the order) and `dosage`, so the three new concepts above would not be needed. KenyaEMR's administration app writes there, so a backend that offers it exists; the fhir2 module on the test backend (4.3.0) does not. Replacing the encounters would change only `src/data/` (one `POST /ws/fhir2/R4/MedicationAdministration` per record, one search by patient) and nothing in `src/clinical/` or the screens. Records already saved as encounters would have to be moved or read from both. A due time has no field of its own in `MedicationAdministration`; it would go in an extension or in `dosage`.
- **The ward's own standard times and windows** (C1, C2), as settings rather than tables in the code, and the list of time-critical medicines with their shorter window.
- **Who may record.** A site would show the page and the panel only to nursing and clinical roles, with O3's display conditions and privileges on the encounter type, as KenyaEMR's app uses its own privileges. Not tried here.
- **The dictionary entries:** the encounter type and the three new concepts (or `MedicationAdministration` instead); CIEL 170412, 168097 and 168096 (a site with CIEL has them).
- **A ward list of doses due and missed** across patients, for the nurse in charge. It needs every patient's orders and records at once; a backend report would do it, not this page.
- **Stock.** A dose given does not take stock off the ward's store; the test backend's stock management module (3.0.0) was not looked at.

## Checks set aside

None. All 189 pure tests and all 25 browser tests of `checks/` were run against the finished module and the Docker backend, and passed (see the pull request).

## What it leaves out

- **Editing, correcting or voiding a record,** and FHIR's "entered in error". A wrong record stays; a second record for the same dose cannot be made from the page (D1).
- **A dose given at once when an order starts** (C10), and any dose given at a time that is not a due time of a scheduled order.
- **A minimum interval or a daily limit for as-needed doses,** and any warning when one is close to another.
- **The dose given, if not the dose ordered,** a partial dose, the site of an injection, a second nurse's check, and witnessed doses for controlled medicines.
- **Infusions and fluids:** rates, volumes, start and stop of a drip (KenyaEMR's treatment sheet keeps fluids beside medicines).
- **Orders with complex dosing** (tapering, a dose that changes by day, sliding scales such as insulin by blood glucose).
- **Days after today,** and a view of more than one day at once.
- **Outpatient orders,** and orders in any care setting but the one set.
- **Whether the patient is admitted:** the page shows the orders of the care setting for any patient.

## What I do not know

- **Whether the standard times and windows are right** (C1, C2). They are the module's own, from ISMP-2011's summary, not from a ward's policy or the full text. **A physician or senior nurse should look at C2 and C3 (when a dose is late and when it is missed) first, then C1 and C10 (the first dose of a new order).**
- **Whether a missed dose should be marked at the end of its window or only at the next dose** (C3, ASHP-1993's omission error).
- **Whether "held" needs a coded reason at all,** or a note is enough; and whether "Allow nothing by mouth" and "Surgery planned" are the reasons a ward uses.
- **Time zones.** The test backend's server is on UTC and returns times with `+0000`. The data folder turns them into the clinic's clock, and a day runs midnight to midnight on that clock. A clinic far from the server's zone was not tried.
- **What O3 does with an encounter outside a visit** on its other pages. Not tried.
- **How KenyaEMR's backend offers `MedicationAdministration`** (a newer fhir2, or a module of its own). Not tried.
- **A user with no provider record.** Not tried; the panel refuses to save.

## Notes for `docs/backend-friction.md`

- No record of a dose given: the core API has orders and dispenses but no administration. The module saves each dose as an encounter with observations linked to the order, and needs three made-up concepts for it.
- `status=active` lists an order scheduled to start in the future; the start must be worked out from `scheduledDate`.
- The backend accepts a dose record dated before its order started, and an observation naming an order that does not exist (it drops the link). The module guards the first and never sends the second.
- Voiding two of the made-up orders directly failed with HTTP 500 (a Hibernate error about a person's addresses); voiding their encounters worked.
- Due times, windows, late and missed are worked out in the browser for one patient at a time. A ward's list would have to repeat this for every patient. This is logic the backend could own.

## Built: what the builder states

Names, attributes and function shapes are as the interface above, with these differences:

- **`Order` has one optional extra field, `stopped?: boolean`**, true when `end` is a date stopped (the row then reads "Stopped <time>" instead of "Until <time>"). `src/clinical/types.ts` holds the types; `orders.ts` re-exports them.
- **The workspace's props are `{ orderId, due, patientUuid, order, notGivenReasons, heldReasons }`**: the patient is passed in as the other modules' panels do, and the page hands in the order and the two reason lists it has already read, so the form is complete when it opens (a first version read them itself and offered only Given until the read finished: found by the checks).
- **"Given by" is shown whatever the outcome** (labelled "Recorded by" until Given is chosen), as the interface lists `[data-mar-given-by]` apart from the outcome.
- **Backend finding:** CIEL 168097 and 168096 are already in the test backend, under their own ids (see `docs/backend-friction.md`), so the set-up adds only 170412 and the three made-up concepts, and `site-settings.json` names those two ids in `heldReasons`. Reasons saved are therefore not `168097AAAA…`/`168096AAAA…`.
- **Outcome has no default:** no outcome is chosen when the panel opens; Save is off until one is.
- **Units** such as "Milligram" are shown as "mg" (data folder).
- Extra pure helpers: `recordsOfDose`, `doseState` (`doses.ts`), `recordTime` (`recording.ts`), and `time.ts`.
- The page re-reads the backend when the day changes, after a save and when it opens; each minute only the states are worked out again.

