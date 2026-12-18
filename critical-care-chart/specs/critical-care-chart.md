# Spec: Critical care chart

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 18 Dec 2026 for contract 1 of the O4 module contract. Nothing is built. A builder may build from it without waiting for approval; the project owner judges the running module afterwards.

## Purpose

A critically ill adult on a ward or a unit is watched hour by hour. A nurse writes the same observations into one sheet every hour: heart rate, blood pressure, breathing, oxygen, consciousness, temperature, and every millilitre in and out. The sheet shows at a glance what is getting worse and whether the patient is filling up or drying out.

This module is that sheet on the patient's chart: one chart for one admission, rows of observations, a column for each clock hour, a running fluid balance, and every value outside its range plainly marked.

## What it was modelled on

Two OpenMRS implementers' packages were read on 18 Dec 2026, from their published npm tarballs, for what a nurse gets from them. No code or text was copied.

- **AMPATH's critical care page** (`@ampath/ampath-esm-critical-care-app` 0.1.0-pre.9). A "CCU" page on the patient chart with tabs for hourly observations, a ventilator chart and fluid balance; entry in O3's side panel; one encounter per entry; a running fluid balance that restarts each day at a unit's cut-off time; MAP, GCS total, urine per kg per hour and P/F ratio worked out and not saved; values outside a unit's limits shown red but saved. Admission there is a bed admission, and the page needs the bed management module.
- **KenyaEMR's ICU app** (`@kenyaemr/esm-icu-app` 5.4.11). A ward census and a patient view with many charts (respiratory, blood gas, clinical, fluid balance, lines, infusions, nursing notes, handover) on a grid of 24 clock-hour columns per chart day; abnormal values coloured from fixed thresholds in its code; start and stop of ICU monitoring as encounters. It needs emrapi, bed management, order entry, and a slot from KenyaEMR's own ward app.

What this spec takes from them: the chart on the patient's chart, entry in the side panel, concepts from site settings, clock-hour columns, a fluid day with a site-chosen start, worked-out values never saved, out-of-range values saved and marked. What it leaves: beds, ventilator detail, blood gases, everything else (see "What it leaves out").

## What it reuses from the Labour Care Guide

Named here so a builder can copy, not reinvent. Each is described in `labour-care-guide/specs/`.

| Pattern | Where in the Labour Care Guide | Here |
|---|---|---|
| A menu entry in the chart's left menu opening a page in the chart's main area | approved spec, "The slice's interface", the pieces | the same, named `critical-care-chart-entry` and `critical-care-chart-record` |
| Every concept and encounter type is a setting with no default; a site missing one sees it named and is offered nothing | approved spec, "Settings"; scenario 23 | the same page, `data-critical-care-settings-missing` (mockup 6) |
| The entry form in O3's side panel, kept while the user moves around the chart, O3's warning before a touched form is thrown away, the time of observation following the clock until the first value is typed | amendment 2, rules P1 to P9 | rules P1 to P9 apply word for word, "this woman" read as "this patient" and "the record has ended" as "the chart is closed for adding" |
| Limits read from the dictionary, refused as typed with the limits in the reason | amendment 3, rule D3 | the same rule |
| An answer that is none of a row's answers is shown by its dictionary name, marked "not one of the row's values", never counted | amendment 3, rule D2 | the same rule, for the two coded rows |
| One code, one answer setting | amendment 3, rule D1 | the same rule |
| Several values in one cell, earliest first | amendment 1 | the same |
| Clinical rules as a table in `src/clinical/` with the spec's row numbers | approved spec, "Rules" 1 and 2 | the same |

## Words

- **The chart:** one patient's critical care chart for one admission.
- **Admitted:** the active visit holds an encounter of the site's admission type, and no encounter of the site's discharge type dated after it. This is how the module reads it, through the core REST API (tried, below).
- **Entry:** one save of the side panel: values for one time of observation.
- **Out of range:** a value that meets the "Out of range" column of the rows table. Nothing else is called out of range. The module never says "alert", "abnormal" or "deteriorating".
- **Fluid day:** 24 hours from the site's `fluidDayStartsAt` (07:00 unless set).

## What the user sees and does

1. **The entry.** "Critical care chart" is in the chart's left menu for every patient. It opens the page in the chart's main area.
2. **Not admitted** (mockup 1). With no active visit, the page says a visit is needed. With an active visit and no admission in it, the page says the chart is for an admitted patient. Nothing is offered.
3. **Admitted, no chart** (mockup 2): "No critical care chart for this visit" and "Start critical care chart".
4. **Starting** (mockup 3): the start time (now, changeable; not before the admission, not in the future) and, optionally, the weight in kg. The latest weight on record, from any encounter, is shown beside it. "Start chart" saves.
5. **The chart** (mockup 4): a header (start, admission, weight used, last entry and who made it, now); "Record observations"; the grid for one fluid day, with "Earlier day" and "Later day". Rows are grouped (circulation, breathing, neurological and temperature, fluids) with the "Out of range" column printed beside each. Columns are the 24 clock hours of the fluid day; the page opens on the day holding now, scrolled to the current hour. An observation is in the column of the clock hour of its time of observation.
6. **Out of range** is shown as the value red and circled and its cell tinted, in the grid and in the side panel as it is typed, with the row's printed range (mockup 5). It is never refused, never hidden and never needs acknowledging.
7. **Recording** (mockup 5): "Record observations" opens the form in O3's side panel. Every field is optional; empty fields save nothing. MAP is shown as both pressures are typed. The fluid fields are the volumes since the last entry.
8. **Worked out, never saved:** MAP, urine in mL/kg/h, and four fluid lines: in this hour, out this hour, balance this hour, running balance since the start of the fluid day.
9. **Closed for adding** (mockup 7): after a discharge later than the admission, or when the visit has ended, "Record observations" is not offered and the page says why. Every day of the chart can still be read.

## The rows

Row numbers are this spec's and are carried into `src/clinical/`. Limits: the module refuses a value outside its own wide limits of plausibility, and also outside the dictionary's absolute limits read when the form opens (rule D3); the narrower applies. The module's limits are not from any source.

| # | Row | Key | Unit, how entered | Module's limits | Out of range when | Source of the range |
|---|---|---|---|---|---|---|
| 1 | Heart rate | `heartRate` | /min, whole | 0 to 300 | 50 or under, or 91 and over | NEWS2 |
| 2 | Systolic blood pressure | `systolicBp` | mmHg, whole | 0 to 300 | 110 or under, or 220 and over | NEWS2 |
| 3 | Diastolic blood pressure | `diastolicBp` | mmHg, whole | 0 to 300 | never | NEWS2 scores no diastolic |
| 4 | MAP, worked out | `map` | mmHg, (systolic + 2 × diastolic) ÷ 3, rounded to the nearest whole number, halves up; from a systolic and a diastolic with the same time of observation | not entered | the rounded value under 65 | SSC 2021 |
| 5 | Respiratory rate | `respiratoryRate` | /min, whole | 0 to 100 | 11 or under, or 21 and over | NEWS2 |
| 6 | SpO2 | `spo2` | %, whole | 0 to 100 | 95 or under | NEWS2, SpO2 scale 1 |
| 7 | Respiratory support | `respiratorySupport` | one of: room air (Air), nasal cannula (NC), simple face mask (Mask), non-rebreather mask (NRB), high-flow nasal cannula (HFNC), non-invasive ventilation (NIV), invasive mechanical ventilation (IMV) | | never | |
| 8 | FiO2 | `fio2` | %, whole | 21 to 100 | never | |
| 9 | Oxygen flow | `oxygenFlow` | L/min, one decimal | 0 to 80 | never | |
| 10 | PEEP | `peep` | cmH2O, whole | 0 to 40 | never | |
| 11 | Level of consciousness | `consciousness` | A, V, P, U | | V, P or U | NEWS2 |
| 12 | Temperature | `temperature` | °C, one decimal | 25.0 to 45.0 | 36.0 or under, or 38.1 and over | NEWS2 |
| 13 | Fluid in, intravenous | `fluidInIntravenous` | mL since the last entry, whole | 0 to 5000 | never | |
| 14 | Fluid in, by mouth or tube | `fluidInOther` | mL, whole | 0 to 5000 | never | |
| 15 | Urine output | `urineOutput` | mL, whole | 0 to 5000 | see row 17 | |
| 16 | Other output (drains, gastric tube, vomit, stool) | `fluidOutOther` | mL, whole | 0 to 5000 | never | |
| 17 | Urine, mL/kg/h, worked out | `urinePerKg` | the clock hour's urine (sum of row 15 in that column) ÷ the chart's weight; shown rounded down to two decimals | not entered | under 0.5, compared before rounding; not worked out with no weight, and the row then reads "no weight recorded" | KDIGO 2012 |
| 18 | In this hour | `inThisHour` | rows 13 + 14 in the column | not entered | never | |
| 19 | Out this hour | `outThisHour` | rows 15 + 16 in the column | not entered | never | |
| 20 | Balance this hour | `balanceThisHour` | row 18 − row 19, signed | not entered | never | |
| 21 | Running balance | `runningBalance` | the sum of row 20 from the fluid day's first hour to this one; starts at 0 each fluid day | not entered | never | |

"Never" is printed as "none". Rows 17 to 21 show nothing in a column with no fluid entry and before the chart's start. An hour with only an "in" or only an "out" still counts it.

### The sources

**Not verified by the project owner.** Each range above was written from the publication named, as its author knows it. The publications themselves could not be opened in the session that wrote this: the network refused the hosts of all three. A physician should compare each row with the source before anyone relies on it.

- **NEWS2:** Royal College of Physicians. *National Early Warning Score (NEWS) 2: Standardising the assessment of acute-illness severity in the NHS.* Updated report of a working party. London: RCP, 2017. Its chart scores each parameter 0 to 3. **This module's reading:** a value is out of range when NEWS2 gives it any score above 0. The module does not add the scores, and does not score "air or oxygen", because a total is a different tool (see "What it leaves out").
- **SSC 2021:** Evans L, Rhodes A, Alhazzani W, et al. *Surviving Sepsis Campaign: international guidelines for management of sepsis and septic shock 2021.* Intensive Care Med. 2021;47(11):1181–1247. It recommends an initial target MAP of 65 mmHg for adults with septic shock on vasopressors. **This module's reading:** a MAP under 65 is out of range for every patient, septic or not.
- **KDIGO 2012:** Kidney Disease: Improving Global Outcomes (KDIGO) Acute Kidney Injury Work Group. *KDIGO Clinical Practice Guideline for Acute Kidney Injury.* Kidney Int Suppl. 2012;2(1):1–138. Its urine criterion for acute kidney injury is under 0.5 mL/kg/h for 6 hours. **This module's reading:** one hour under 0.5 is marked; the mark says nothing about acute kidney injury, which needs six hours.

## Clinical choices made for the demonstration

Made by the spec's author so the builder need not stop for them. **Each is not verified by the project owner.** Changing one is a change to the rows table and its scenarios, nothing else.

| # | Choice | Source |
|---|---|---|
| K1 | A value is out of range when NEWS2 gives it any score above 0 (rows 1, 2, 5, 6, 11, 12). | NEWS2 (above); the "above 0" reading is the module's own. |
| K2 | NEWS2's SpO2 scale 1 for every patient; scale 2 is not offered. | NEWS2 |
| K3 | Diastolic pressure, FiO2, oxygen flow, PEEP, respiratory support and every volume are never out of range. | None: NEWS2 scores none of them, and no single published threshold was chosen for them. |
| K4 | A MAP under 65 mmHg is out of range for every adult. | SSC 2021, whose target is for septic shock on vasopressors; the widening to every patient is the module's own. |
| K5 | One clock hour of urine under 0.5 mL/kg is out of range, using the latest weight on record. | KDIGO 2012, whose criterion is six hours; the single hour is the module's own. |
| K6 | Level of consciousness is AVPU, four values; the "C" of NEWS2's ACVPU (new confusion) is not offered, and GCS is left out. | NEWS2 uses ACVPU; CIEL 162643's answer list has the four of AVPU. |
| K7 | Seven kinds of respiratory support, from room air to invasive ventilation, as one coded row. | None. The list is the author's, from CIEL's answers that exist. |
| K8 | FiO2 is entered as a percentage, 21 to 100. | CIEL 165927 is a whole-number percentage (B11). |
| K9 | A fluid day starts at 07:00 unless a site sets another time. | None. AMPATH's package uses 08:00; KenyaEMR's fluid chart uses midnight. |
| K10 | The module's limits of plausibility (the "Module's limits" column). | None. They only catch typing errors; the dictionary's limits apply too. |
| K11 | MAP is worked out as (systolic + 2 × diastolic) ÷ 3. | The usual bedside estimate, used by both implementers' packages; no clinical source was read for it. |

## What the module never does

- It does not decide care: no score, no trend, no "worsening", no advice, no call to anyone.
- It never refuses a value because it is out of range, and never hides one.
- It never changes or deletes an observation. A wrong value stays (see "What it leaves out").
- It never saves a worked-out value (MAP, mL/kg/h, the fluid lines).

## What is saved

Through the OpenMRS REST API, by `src/data/` only, in the patient's active visit.

- **Starting** is one encounter of the type `encounterTypeUuid`, its `encounterDatetime` the start time typed, holding one observation of `concepts.weight` if a weight was typed. A chart exists for a visit when the visit holds a non-voided encounter of that type. Its start is the earliest such encounter's `encounterDatetime`.
- **An entry** is one encounter of the same type, its time left to the backend, with the logged-in provider under `encounterRoleUuid` and one observation for each field filled in, each with the time of observation as its `obsDatetime`. Coded rows save the concept of the answer's setting as the value (rule D1).
- **The weight used** for row 17 is the latest `concepts.weight` observation of the patient, from any encounter, at the time the page is read; the header says which and when.
- **Reading** is one call: the active visit with its encounters and their observations (tried, below). The grid is built from the encounters of the type; admission and discharge from the encounters of the two other types.
- **When.** Only on "Start chart" or "Save". A save that fails leaves the form open with everything in it and says so (rule P8). The grid shows only what the backend has confirmed.
- **What is refused before saving:** a field that is not a number of the row's kind; a value outside the module's limits or the dictionary's; a time of observation in the future or before the chart's start. An empty field is not refused.

### Settings

None of the concept or encounter-type settings has a default. The names follow the Labour Care Guide's.

| Setting | What | Default |
|---|---|---|
| `encounterTypeUuid` | The chart's encounter type ("Critical care chart") | none |
| `admissionEncounterTypeUuid` | The site's admission encounter type | none |
| `dischargeEncounterTypeUuid` | The site's discharge encounter type | none |
| `encounterRoleUuid` | The role of the person recording | the role "Unknown" every OpenMRS ships with |
| `fluidDayStartsAt` | `HH:MM`, local time | `07:00` (the module's choice; AMPATH uses 08:00, KenyaEMR's fluid chart 00:00) |
| `concepts.<name>` | one for each concept below | none |

### The concept for every setting

Searched on 18 Dec 2026 in this order: CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, about 60 searches, each candidate read in full with its mappings); then LOINC (`/orgs/Regenstrief/sources/LOINC/`) and the SNOMED CT Global Patient Set (`/orgs/SNOMED-International/sources/SNOMED-GPS/`) for what CIEL lacks; then a new concept. The test backend's dictionary was searched by name too. "CIEL n" has the id n padded with "A"s to 36 characters unless one is written out.

| Setting | Concept | Datatype, units | In the test backend? |
|---|---|---|---|
| `heartRate` | CIEL 5087 "Pulse" (also named "Heart rate") | Numeric, beats/min | yes |
| `systolicBp` | CIEL 5085 "Systolic blood pressure" | Numeric, mmHg | yes |
| `diastolicBp` | CIEL 5086 "Diastolic blood pressure" | Numeric, mmHg | yes |
| `respiratoryRate` | CIEL 5242 "Respiratory rate" | Numeric, /min | yes |
| `spo2` | CIEL 5092 "Arterial blood oxygen saturation (pulse oximeter)" | Numeric, % | yes |
| `temperature` | CIEL 5088 "Temperature (C)" | Numeric, °C | yes |
| `weight` | CIEL 5089 "Weight (kg)" | Numeric, kg | yes |
| `consciousness` | CIEL 162643 "Level of consciousness" (also "AVPU") | Coded | no: the set-up adds it |
| `consciousnessAlert` | CIEL 160282 "Awake" (an answer of 162643) | answer | no |
| `consciousnessVoice` | CIEL 162645 "Responds to voice" | answer | no |
| `consciousnessPain` | CIEL 162644 "Responds to pain" | answer | no |
| `consciousnessUnresponsive` | CIEL 159508 "Staring or unresponsive to stimuli" (also "Unresponsive") | answer | no |
| `respiratorySupport` | **New, the module's own**, coded, "Respiratory support". CIEL has no question for it: CIEL 165932 "Ventilatory mode" is narrower (a ventilator's mode) and lists no answers; CIEL 165864 and 165946 are histories. LOINC has only parts ("Oxygen inhaled mechanism"); the SNOMED CT set has procedures and devices, no question. | Coded | no |
| `supportRoomAir` | CIEL 162735 "Room air" | answer | no |
| `supportNasalCannula` | CIEL 165893 "Provide supplemental oxygen via nasal cannula" | answer | no |
| `supportSimpleMask` | CIEL 165989 "Provide supplemental oxygen via simple mask" | answer | no |
| `supportNonRebreather` | CIEL 165990 "Provide supplemental oxygen via non-rebreather mask" | answer | no |
| `supportHighFlow` | CIEL 167152 "Provide supplemental oxygen via high flow nasal cannula" | answer | no |
| `supportNonInvasive` | CIEL 165936 "Noninvasive mechanical ventilation" | answer | no |
| `supportInvasive` | CIEL 165998 "Mechanical ventilation". Wider than "invasive": CIEL has no concept for invasive ventilation alone. | answer | no |
| `fio2` | CIEL 165927 "Inspired oxygen concentration (percent)" | Numeric, %, whole, 0 to 100 | no |
| `oxygenFlow` | CIEL 165986 "Delivered oxygen flow rate (L/m)" | Numeric, L/min, decimals | no |
| `peep` | **Own**, numeric, cmH2O, SAME-AS LOINC 20077-4 "Positive end expiratory pressure setting Ventilator" (SNOMED CT 416595007 "Positive end expiratory pressure setting" as a second mapping). CIEL has none: searched "PEEP", "positive end expiratory pressure", "end expiratory pressure". | Numeric | no |
| `fluidInIntravenous` | CIEL 170482 "Intravenous fluid volume administered (mL)", id `33c24894-7dc0-4a07-939a-8a246f47e9cb` | Numeric, mL | no |
| `fluidInOther` | **Own**, numeric, mL, "Fluid in, by mouth or tube", related mapping to SNOMED CT 251851008 "Fluid intake volume". CIEL has only 24-hour totals (162658 oral, 163036 total). LOINC has oral and tube separately (9001-9, 8994-6, one hour each), not together. | Numeric | no |
| `urineOutput` | CIEL 161929 "Urine output (cc)" (also "Urine output (ml)") | Numeric, cc | no |
| `fluidOutOther` | **Own**, numeric, mL, "Other fluid output", NARROWER-THAN SNOMED CT 251840008 "Fluid output". CIEL has 24-hour totals only (162659, 162661). | Numeric | no |

**Found and not used:** CIEL 163187 "Mean arterial pressure" (the module does not save worked-out values); CIEL 160347 "Glasgow coma scale" (left out, below); CIEL 165987 "Intravenous fluid intake rate (mL/hr)" (a rate, not a volume); CIEL 163261 "Residual urine volume (ml)", which KenyaEMR's package points its hourly urine at, though its meaning is the urine left after voiding.

**Not found anywhere searched:** a respiratory support question; PEEP; one concept for oral and tube intake together; one for other outputs per entry. Four concepts are the module's own; every answer is CIEL's.

## Backend assumptions, tried

On 18 Dec 2026, against the foundation's Docker test backend (`openmrs/openmrs-reference-application-3-backend:3.8.0`, started from the foundation's pre-filled database), through its REST API with short scripts, on a made-up patient made for the trial. The concepts and the "Critical care chart" encounter type made stay on that one backend.

| # | Assumption | Result |
|---|---|---|
| B1 | An admission can be recorded through core REST as an encounter of the "Admission" type in an active visit, and is then seen as an admission. | **Tried and true.** Encounter type "Admission" (`e22e39fd-7db2-45e7-80f1-60fa0d5a4378`) saved in a visit at "Inpatient Ward"; emrapi's own list of admissions (`/emrapi/inpatient/admission`) then held that visit. The module itself reads only the visit's encounters. |
| B2 | A discharge encounter dated after the admission ends it. | **Tried and true** for emrapi's reading: after a "Discharge" encounter (`181820aa-88c9-479b-9077-af92f5364329`), emrapi's list was empty. The module's own reading (rule A1 below) is the same test on the visit's encounters. |
| B3 | An encounter can be saved after a discharge while the visit is still active. | **Tried and true.** So the backend does not close the chart; the module does (rule A2). |
| B4 | An encounter with no observations can be saved (a start with no weight). | **Tried and true.** |
| B5 | An encounter type can be made through REST. | **Tried and true** ("Critical care chart"). |
| B6 | The CIEL concepts the test backend lacks can be made under their CIEL ids, a coded one with its answers. | **Tried and true** for 162643 with its four answers, 161929, 170482 (under its written-out id), 165927 and 165986. Mappings were not made in this trial; amendment 3 of the Labour Care Guide tried them and they work. |
| B7 | One encounter can hold eleven observations of these rows, each with a time of observation earlier than the encounter's own time. | **Tried and true** (heart rate, both pressures, respiratory rate, SpO2, temperature, level of consciousness, IV fluid, urine, FiO2, PEEP). |
| B8 | One call reads the active visit with its encounters and their observations. | **Tried and true:** `GET /visit/<id>?v=custom:(uuid,startDatetime,stopDatetime,encounters:(uuid,encounterDatetime,voided,encounterType:(uuid),obs:(uuid,concept:(uuid),value,obsDatetime,voided)))`. A coded value reads back as the answer's id and its display name. |
| B9 | The backend refuses an answer that is not on a coded question's list. | **Tried and false: it accepts it.** "Oliguria" saved as the level of consciousness. Hence rule D2, which shows such a value, and scenario 13, which makes one. |
| B10 | The dictionary's limits can be read before saving. | **Tried and true:** `GET /concept/<id>` gives `lowAbsolute`, `hiAbsolute`, `allowDecimal`, `units`. Urine output (161929) has no upper limit. |
| B11 | FiO2 can be entered as a fraction (0.4). | **Tried and false:** refused, HTTP 400, "Assigning decimal value to numeric concept with 'Allowed decimal' property set to false". FiO2 120 is refused with only the code `error.value.outOfRange.high`. Hence FiO2 is entered as a percentage, and rule D3 refuses both as typed. |
| B12 | The test backend's copies of the vital signs have CIEL's limits. | **Tried and false.** The test backend's pulse accepts 0 to 230 (CIEL: 300), temperature 25 to 43 (CIEL: 47), SpO2 accepts decimals (CIEL: whole numbers). The module reads whichever the site has (rule D3); the checks must not assume CIEL's. |
| B13 | Urine 0 is accepted. | **Tried and true** (0 and 4000). |
| B14 | The latest weight can be read in one call. | **Tried and true**, on one example: `GET /obs?patient=<id>&concept=<weight>&limit=1` returned the weight with the latest `obsDatetime` of three saved out of order. |
| B15 | An observation dated before the visit's start is refused. | **Tried and false: it is accepted.** An encounter dated before the visit's start is refused ("The encounter datetime should be between the visit start and stop dates"). The module refuses a time of observation before the chart's start itself. |
| B16 | Nothing can be added once the visit has ended. | **Tried and true:** an encounter dated after the visit's stop was refused. |
| B17 | A voided observation still appears when the visit is read. | **Tried: it does not.** Known already from the Labour Care Guide. It is why correcting a value is left out. |
| B18 | O3's "Vitals & Biometrics" page shows heart rate, pressures, respiratory rate, SpO2 and temperature saved here. | **Not tried:** the module does not exist. They are saved under the concepts O3's vitals use on the test backend, so it is expected; scenario 20 is its check. |
| B19 | A module's piece in the chart's menu, and its form in O3's side panel. | **Not tried again:** both were tried for the Labour Care Guide on the same foundation (approved spec, "The slice's interface"; amendment 2, "What was tried first"). |

## Rules (the module's own)

- **A1. Admitted** means the active visit holds a non-voided encounter of `admissionEncounterTypeUuid` and no non-voided encounter of `dischargeEncounterTypeUuid` dated after the latest admission. Transfers do not matter.
- **A2. Closed for adding** when the patient is no longer admitted (A1) or the visit has ended. Nothing is offered but reading. If it happens while a form is open, "Save" saves nothing and the panel says the chart is closed (as rule P9).
- **A3. One chart a visit.** A second admission in the same visit continues the same chart.
- **T1. Columns are clock hours** in the browser's local time; a fluid day is 24 of them from `fluidDayStartsAt`. An observation at 06:59 with the day starting 07:00 belongs to the day before.
- **T2. Several values in one cell** are all shown, earliest first. Volumes in one column are summed for rows 17 to 21. MAP is worked out for each pair of pressures with the same time of observation.
- **D1, D2, D3** of the Labour Care Guide's amendment 3, for rows 7 and 11 (D1, D2) and every number row (D3).
- **P1 to P9** of the Labour Care Guide's amendment 2, for the entry form.

## Scenarios

They run on a site built with this module against the Docker test backend after the test set-up below. "The patient" is a made-up adult with an active visit holding an admission. "The clock" is set by the checks.

1. **Not admitted, nothing to start.** For a patient with an active visit and no admission, the page says the chart is for an admitted patient and offers no start. With no active visit it says a visit is needed.
2. **Admitted, the start is offered.** For the patient, the page shows "No critical care chart for this visit" and "Start critical care chart".
3. **Starting saves a header.** Started at 07:40 with weight 80: the backend holds one "Critical care chart" encounter dated 07:40 with one weight of 80; the header reads the start, the admission time and "80 kg"; the grid's day runs 07:00 to 06:59 and opens at the current hour.
4. **A missing setting stops it.** On a site without `concepts.peep`, the page names `concepts.peep` and offers no start. The same for `dischargeEncounterTypeUuid`.
5. **Only what is filled in is saved.** An entry with heart rate 104 and urine 25 and nothing else adds exactly two observations, and the grid shows them in the column of the time of observation and nothing else new.
6. **The time of observation places it.** An entry saved at 10:05 with its time of observation 09:40 is in the 09:00 column.
7. **Impossible values are refused, alarming ones are not.** Heart rate "abc", FiO2 0.4, FiO2 120 and a time of observation in the future each stop the save and say why, the FiO2 messages naming the dictionary's limits. Heart rate 35 and SpO2 70 save.
8. **Each range at its edges.** Marked: heart rate 50 and 91, systolic 110 and 220, respiratory rate 11 and 21, SpO2 95, temperature 36.0 and 38.1, consciousness V, P and U. Not marked: heart rate 51 and 90, systolic 111 and 219, respiratory rate 12 and 20, SpO2 96, temperature 36.1 and 38.0, consciousness A. No value of diastolic pressure, FiO2, oxygen flow, PEEP, respiratory support or any volume is ever marked.
9. **MAP.** Systolic 86 and diastolic 52 at the same time show MAP 63, marked. Systolic 91 and diastolic 52 show 65, not marked. A systolic with no diastolic at its time shows no MAP.
10. **Shown before saving.** Typing systolic 104 marks the field with "Out of range: ≤110, ≥220" before "Save"; typing diastolic 60 then shows MAP 75.
11. **The fluid lines.** With the day starting 07:00: at 08:20 IV 125, other in 50, urine 25, other out 50; at 09:30 IV 125, urine 30. The 08:00 column reads in 175, out 75, balance +100, running +100; the 09:00 column in 125, out 30, balance +95, running +195. An entry at 06:50 the next morning counts in the first day; one at 07:10 starts the next day's running balance at its own balance.
12. **Urine per kg.** With weight 80: urine 30 in an hour shows 0.37, marked; 40 shows 0.50, not marked; 20 at 11:05 and 20 at 11:45 show 0.50, not marked. A patient with no weight on record shows "no weight recorded" in that row, and nothing marked in it.
13. **Not one of the row's values.** A level of consciousness saved through the backend with the answer "Oliguria" shows "Oliguria" in its cell, marked as not one of the row's values, not marked out of range, and the page says it was not checked.
14. **The side panel keeps an entry.** Heart rate 84 typed, "Vitals & Biometrics" opened, the panel still holds 84; "Cancel" raises O3's warning; "Keep editing" keeps 84; "Save" from that page adds the observation and the chart shows it when opened again, without a reload.
15. **A failed save loses nothing.** With the backend made to refuse, "Save" leaves the panel open with its values and says the entry was not saved; the grid is unchanged.
16. **Closed after discharge.** After a discharge encounter dated 15:10, the page says the patient was discharged at 15:10, "Record observations" is not offered, and every value is still shown. A form open at that moment saves nothing and says the chart is closed.
17. **Another day.** "Earlier day" shows the previous fluid day with its own running balance starting from that day's first entry; "Later day" is off on the current day.
18. **The printed column is the table.** The "Out of range" column on screen reads, row by row, what the rows table of this spec prints ("≤50, ≥91" and so on, "none" for never).
19. **Another nurse.** A second user opening the same chart sees the same values, and the header's last entry names who made it.
20. **Seen in O3's vitals.** Heart rate 96, blood pressure 128/84, respiratory rate 18, SpO2 97 and temperature 36.9 recorded here appear on the chart's "Vitals & Biometrics" page.

### Check plan

| Scenarios | Kind |
|---|---|
| 8, 9, 11, 12, 17, 18 (the arithmetic and the edges) | Tests of the pure functions of `src/clinical/`. No browser, no backend. |
| The rows table | A test that reads this spec's rows table and the module's table and fails if the printed column, the edges or the units differ. |
| 1 to 7, 10, 13 to 16, 19, 20 | Browser scenarios against the Docker backend, reading the backend afterwards where they say what is saved. |

## The interface a checks session needs

Fixed by this spec, as the Labour Care Guide's "Interface names" were. The builder states anything added in a section "Built: what the builder states" at the end of this file.

- **Module:** folder `critical-care-chart`, package `@o4-modules/critical-care-chart`, `"o4Contract": 1`.
- **Pieces** (`src/routes.json`): `critical-care-chart-entry` in slot `patient-chart-dashboard-slot`, made with `createDashboard`, a link reading "Critical care chart", with `"meta": { "slot": "patient-chart-critical-care-chart-dashboard-slot", "path": "critical-care-chart" }`; `critical-care-chart-record` in that slot. The workspace is `critical-care-chart-entry-workspace`, its window `critical-care-chart-entry`, in the group `patient-chart`.
- **Address:** `/openmrs/spa/patient/<patient's id>/chart/critical-care-chart`.
- **Settings:** as the Settings table, concept settings under `concepts.` with the names of the concept table.
- **On the page:** everything inside `[data-critical-care]` with `data-state` one of `loading`, `settings-missing`, `no-visit`, `not-admitted`, `not-started`, `starting`, `chart`, `failed`.
  - `settings-missing`: `[data-critical-care-missing-setting="<name>"]` for each, named as in the tables (`concepts.peep`, `dischargeEncounterTypeUuid`).
  - `not-started`: `[data-critical-care-start]`. `starting`: `[data-critical-care-start-form]` with `[data-critical-care-field="startAt"]`, `[data-critical-care-field="weight"]`, `[data-critical-care-start-save]`, `[data-critical-care-start-reason]` when it is off.
  - `chart`: `[data-critical-care-header-item="<name>"]` for `startAt`, `admittedAt`, `weight`, `lastEntry`, `now`, each with `data-value`. `[data-critical-care-closed]` with `data-reason` `discharged` or `visitEnded` when closed for adding. `[data-critical-care-record]` is "Record observations". `[data-critical-care-day]` with `data-start` (`YYYY-MM-DDTHH:MM`); `[data-critical-care-day-earlier]`, `[data-critical-care-day-later]`.
  - The grid: `table[data-critical-care-grid]`; `th[data-critical-care-column="<YYYY-MM-DDTHH:00>"]`; `tr[data-critical-care-row="<spec row number>"][data-key="<key>"]`; `td[data-critical-care-range]` (the printed column); `td[data-critical-care-cell][data-row][data-column]`; each value a `span[data-critical-care-value="<value as saved; the code A, V, P, U, Air, NC… for coded>"]` with `data-out-of-range` `true` or `false` and `data-time`. Worked-out rows' cells carry their value in `data-value` (MAP whole; mL/kg/h two decimals as shown; balances signed whole numbers, `+100`, `-55`). A D2 value has `data-not-a-row-value="true"` and the dictionary's name as its text; `[data-critical-care-not-checked]` says it was not checked. Row 17 with no weight: `[data-critical-care-no-weight]`.
- **The side panel:** `[data-critical-care-panel]` (not inside `[data-critical-care]`), fields `[data-critical-care-field="<key>"]` for `observedAt` and every entered row's key; radio values for `consciousness` are `A`, `V`, `P`, `U`; `respiratorySupport` is a select with the values `Air`, `NC`, `Mask`, `NRB`, `HFNC`, `NIV`, `IMV`. `data-out-of-range="true"` on a field that meets its range, with `[data-critical-care-field-range="<key>"]` beside it; `[data-critical-care-field-error="<key>"]` for a refused value; `[data-critical-care-map]` the MAP as typed; `[data-critical-care-save]`, `[data-critical-care-cancel]`, `[data-critical-care-save-refused]`, `[data-critical-care-save-failed]`, `[data-critical-care-save-closed]`.
- **Clinical folder:** `src/clinical/rows-table.ts` exports `ROWS_TABLE`, 21 lines in this spec's order, each `{ row, key, label, unit, moduleLimits, outOfRange, printed, source }`; `outOfRange(key, value)`; `meanArterialPressure(systolic, diastolic)`; `urinePerKgPerHour(urineMl, weightKg)`; `fluidLines(observations, dayStart)`; `columnOf(time)`; `fluidDayOf(time, startsAt)`.
- **The clock:** the browser's `Date`, read when a form opens, on "Save", and twice a minute for the grid.

## Test set-up

As the Labour Care Guide's, in `test-backend/critical-care-chart/` (outside the module, because it calls the backend): `set-up.mjs`, `test-dictionary.json`, `site-settings.json`.

- It adds, if not there: the encounter type "Critical care chart"; the CIEL concepts 162643 (with answers 160282, 162645, 162644, 159508), 160282, 162645, 162644, 159508, 165927, 165986, 161929, 170482 (id `33c24894-7dc0-4a07-939a-8a246f47e9cb`), 162735, 165893, 165989, 165990, 167152, 165936, 165998, each under its CIEL id with CIEL's name, datatype, units and limits and a SAME-AS mapping to its CIEL number; and the module's four own concepts (`respiratorySupport` with its seven CIEL answers, `peep`, `fluidInOther`, `fluidOutOther`), each with a fixed id of its own and the mapping named above. It looks before it makes, because a second make answers HTTP 500.
- It uses as the test backend has them: CIEL 5087, 5085, 5086, 5242, 5092, 5088, 5089, and the encounter types "Admission" and "Discharge".
- `site-settings.json` holds every setting with those ids.
- Each check makes its own made-up patient, an active visit at "Inpatient Ward", and an "Admission" encounter in it through the REST API. No patient or visit is in the set-up.

## Mockups

Drawn before anything is built from [mockups/mockups.html](mockups/mockups.html). Every person and value is made up.

| Screen | Picture |
|---|---|
| 1. Not admitted | [mockups/1-not-admitted.png](mockups/1-not-admitted.png) |
| 2. Admitted, no chart | [mockups/2-not-started.png](mockups/2-not-started.png) |
| 3. Starting | [mockups/3-start.png](mockups/3-start.png) |
| 4. The chart, seven hours in, with out-of-range values and a value that is not one of the row's | [mockups/4-chart.png](mockups/4-chart.png) |
| 5. Recording in the side panel: a value out of range, and one the dictionary refuses | [mockups/5-entry.png](mockups/5-entry.png) |
| 6. A setting is missing | [mockups/6-settings-missing.png](mockups/6-settings-missing.png) |
| 7. Closed after discharge | [mockups/7-discharged.png](mockups/7-discharged.png) |
| 8. Close-up of cells | [mockups/8-cells.png](mockups/8-cells.png) |

O3's own warning before a half-typed form is thrown away looks as the Labour Care Guide's mockup 18.

## What production would need

**Nothing the Docker test backend lacks.** The module needs only the core REST API (visits, encounters, observations, concepts) and the dictionary entries of the test set-up. No data is mocked, and no screen says it is. Checked on 18 Dec 2026: the test backend also runs `emrapi` and `bedmanagement` (`GET /admissionLocation` answers with the "Inpatient Ward"), so a later version that shows the patient's bed, as AMPATH's does, could read it there without mocking.

A real site would need:

- **The dictionary entries:** the 23 CIEL concepts (a site with CIEL has them), the four of the module's own with their mappings, and the encounter type "Critical care chart". On the test backend the set-up makes them one by one through REST; a real site would import them.
- **Its admission and discharge encounter types** named in the settings, and admissions recorded as encounters (as O3's ward app does through emrapi).
- **Its own ranges** if K1 to K5 do not suit its units; this version cannot change them by setting.

## Checks set aside

One, set aside by the builder on 18 Dec 2026. Nothing was edited in `checks/`.

- **Scenario 19, "Another nurse"** (`checks/browser/5-panel-closing-and-another-nurse.scenario.ts`, line 117). The check records a heart rate of 77 at 09:00 and, as a second user, one of 79 at 09:20, then reads `values(page, 1, at('09:20'))` expecting one element with value 79. `values` returns every value in the **column** of that time, and by rule T1 and scenario 6 both are in the 09:00 column, so the locator finds two elements (77 and 79) and Playwright stops on its strict-mode rule. The module shows what the spec says: both values in the 09:00 column, earliest first, 79 with `data-time` of 09:20. Every earlier line of the scenario passes (the second user sees 77, the header's last entry names the first user, the second user's save works and the header names them). The fix is in the check: read the value by its time (`[data-time$="T09:20"]`) rather than by its column. It is red as written and is reported red.

On this demonstration module, a check that is wrong or stuck may be corrected or set aside by the session that meets it; it is listed here with the scenario, what was wrong, and what was done. Results are still reported as they are.

## Built: what the builder states

Built on 18 Dec 2026 from this spec, to the interface names above. Added or settled in building:

- **Shapes the spec left open** (so the checks could fix them): `ROWS_TABLE` lines carry the spec's cells character for character in `label`, `unit` and `source`, and add `symbol` (the unit as the screen writes it, `/min`) and `short` (`Systolic BP`); `printed` is the "Out of range when" column as printed (`≤50, ≥91`; `see row 17` for urine output; `none` for never, rows 18 to 21 included). `fluidLines(observations, dayStart)` takes `{ key, value, time }` and a day start as milliseconds (or `YYYY-MM-DDTHH:MM`) and gives a `Map` from column (`YYYY-MM-DDTHH:00`) to `{ urine, inThisHour, outThisHour, balanceThisHour, runningBalance }`, for columns holding a fluid observation. `columnOf` and `fluidDayOf` give `YYYY-MM-DDTHH:00` / `YYYY-MM-DDTHH:MM` in local time. `urinePerKgPerHour` gives the number rounded down to two decimals; `urinePerKgDetail` gives it with the unrounded value for marking.
- **Times on the page** (`data-value`, `data-time`, `data-start`) are local `YYYY-MM-DDTHH:MM`.
- **Worked-out cells** carry `data-value` and also `data-out-of-range` on the cell itself, and on each value inside it.
- **Settings:** `encounterRoleUuid` is also in the test site's settings file.
- **The mockups differ in two places:** the printed range of urine output reads `see row 17` (the rows table) where mockup 4 reads "see below", and rows 18 to 21 print `none` (the rows table) where the mockup leaves them blank.
- **Screens:** `docs/screens/` holds screenshots of each state from the running module, made-up patients only.

### Clinical choices made for the demonstration (the builder's, not verified)

| # | Choice |
|---|---|
| B-K1 | The weight typed at the start must be a number of kilograms from 1 to 500 (the module's own sanity limits; the dictionary's limits apply as well). |
| B-K2 | "Earlier day" goes back as far as the fluid day holding the visit's start; "Later day" stops at the day holding now. |
| B-K3 | "Last entry" is the latest saved encounter of the chart's type that holds at least one row value (not the start), by the time it was saved; it names the provider, or the user who saved it when there is no provider. |
| B-K4 | "Admitted" in the header and the lower bound of the start time are the visit's earliest admission; the discharge test (A1) uses the latest. |
| B-K5 | A visit with a discharge and no chart reads as "not admitted" (nothing to start); a chart whose visit has ended is shown closed with reason `visitEnded`. |
| B-K6 | A fluid day start that is not on the hour (`07:30`) is accepted, but the 24 columns are still whole clock hours from the start's hour. |

## What it leaves out

- **Correcting a wrong value.** The backend does not list voided observations (B17), and the Labour Care Guide's work-round costs a second encounter type and a call for each correction. A wrong value stays on the chart. This is the largest gap for real use.
- **A score.** No NEWS2 total, no escalation level, no "air or oxygen" point, no SpO2 scale 2 for patients with hypercapnic respiratory failure.
- **Glasgow coma scale, RASS, pain, pupils, blood glucose, heart rhythm.** AVPU only.
- **Ventilator detail and blood gases:** mode, tidal volume, pressures, P/F ratio.
- **Infusions and drugs,** and what fluid each "in" was.
- **Beds and the ward.** No bed, no unit, no census, no admitting or discharging from here; admission and discharge are read, never written.
- **Children and neonates.** Every range is for adults.
- **Graphs, printing, handover notes, reminders or sounds.**
- **A site changing the ranges.**

## What I do not know

- **Whether marking every NEWS2-scored value is useful in a critical care unit,** where most patients score somewhere most hours. KenyaEMR's package marks only past wider bands; AMPATH's leaves the limits to each unit's lead. A screen full of red teaches staff to ignore it.
- **Whether the ranges are right.** None was read from its source in this session (see "The sources").
- **Whether "Mechanical ventilation" (CIEL 165998) is acceptable as the answer for invasive ventilation,** and whether the seven kinds of support are the right list.
- **How a long admission reads.** A week is seven fluid days of 24 columns; reading it is one visit call, but how heavy that call is with a week of hourly entries was not measured.
- **The fluid day across a change of clocks** (summer time): not considered.
- **How the page looks on a tablet.** The mockups are at a desktop's width; the side panel takes much of a tablet's.
- **Whether a site's discharge is always an encounter of one type.** A site may discharge through emrapi's dispositions or a transfer to another ward without a discharge; rule A1 would then still read the patient as admitted.

## For a physician to look at first

1. The ranges, row by row, against NEWS2, SSC 2021 and KDIGO 2012: none was read from the source in this session.
2. Whether "out of range" should be NEWS2's score above 0 (as here) or a narrower band, for patients in critical care.
3. MAP under 65 for every patient, when the source's target is for septic shock on vasopressors.
4. A single hour of urine under 0.5 mL/kg marked, when KDIGO's criterion is six hours.
5. That a wrong value cannot be corrected in this version.
