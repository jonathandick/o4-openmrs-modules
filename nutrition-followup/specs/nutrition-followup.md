# Spec: Nutrition follow-up

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 18 Dec 2026 for contract 1 with amendment 1. Nothing is built. A builder builds from it without waiting for approval; the project owner judges the running app afterwards.

## Purpose

A nurse in an outpatient therapeutic feeding programme sees a child with severe acute malnutrition every week until the child is cured or leaves. At admission the nurse needs to know, from the child's MUAC, oedema, appetite and condition, whether the child belongs in this programme at all, or in inpatient care, or in neither. At each weekly visit the nurse needs the weight change and the ration of therapeutic food to give. At the end the nurse needs to know whether the child meets the cured criteria, and to record how the child left. Anyone opening the chart needs one answer first: is this child in the programme, since when, and is anything wrong.

This module is one page in the patient chart, "Nutrition", that says where the child stands and lists the visits of the current episode, and three forms in the chart's side panel: admit, record a visit, discharge. The classification, the weight change, the suggested ration, the flags and the cured criteria are worked out by pure rules, never typed.

## What it is modelled on

MSF's LIME EMR on OpenMRS 3 (`MSF-OCG/LIME-EMR` on GitHub, read at commit `f1f32c8`, 18 Dec 2026): the form `F45-ATFC_form.json` (encounter type "Nutrition") in `distro/configs/openmrs/initializer_config/ampathforms/`, and its translations and encounter types. Its inpatient forms (`F08-ITFC_Admission_form`, `F09-ITFC_Discharge_form`, `F10-Feeding_form`) were looked at and are not followed. It was read for what it gives the nutrition staff; nothing was copied.

What it has: one form for the ambulatory therapeutic feeding centre, with a "type of consultation" (admission, follow-up, discharge) that shows the parts for each. At admission: the admission type (new case, relapse, readmission, internal movement, referred) and the criterion chosen by hand (MUAC and weight-for-height, MUAC only, weight-for-height only, oedema, other); a history (alertness, cough, diarrhoea, vomiting, dehydration, anaemia, oedema graded +, ++, +++, appetite, and the RUTF given as free text); a prompt to record weight, height and MUAC in O3's Vitals & Biometrics; MUAC in millimetres and the weight-for-height band chosen by hand (below −3, −3 to −2, −2 or more). At discharge: weight, MUAC, the weight-for-height band by hand, the date and an outcome from eleven (cured, deceased, defaulter, discharge on demand, non-responding, transfers of several kinds, other), the average weight gain typed for a cured child, the cause of death; also tests, illnesses during the stay, vaccines and prompts for prescriptions and appointments. Nothing in it is worked out: the classification, the weight gain and whether the child is cured are typed or chosen.

What O4's module keeps: the three stages of one episode; MUAC in millimetres; oedema graded +, ++, +++; the appetite test; the RUTF given at each visit; the outcomes (cured, defaulted, transferred, non-responder, died). What it adds: the classification and the place of care worked out at admission by a stated rule; the weight change, the average gain and a suggested ration worked out; flags for weight loss, severe oedema, a missed visit and slow response; the cured criteria worked out at discharge. What it leaves out is under "What it leaves out" (weight-for-height z-scores above all).

## Where it lives

- **An entry "Nutrition" in the patient chart's left menu,** opening the page in the chart's main area: a piece in `patient-chart-dashboard-slot` made with `createDashboard`, path `nutrition`, shown for every patient. The Labour Care Guide's pattern.
- **"Admit", "Record a visit" and "Discharge" open in the chart's own side panel** (O3's workspace), as the Labour Care Guide's amendment 2 does: a half-filled form survives moving around the chart, and the chart warns before it is thrown away.

## What the user sees and does

Mockups 1 to 9, drawn from [mockups/mockups.html](mockups/mockups.html). Every person, date and value is made up; "today" in them is 18 Dec 2026.

| Screen or state | Picture |
| --- | --- |
| 1. Not in the programme | [mockups/1-not-enrolled.png](mockups/1-not-enrolled.png) |
| 2. Admitting: severe acute malnutrition, outpatient care | [mockups/2-admit-outpatient.png](mockups/2-admit-outpatient.png) |
| 3. Admitting: inpatient care; moderate acute malnutrition | [mockups/3-admit-refused.png](mockups/3-admit-refused.png) |
| 4. In the programme | [mockups/4-in-programme.png](mockups/4-in-programme.png) |
| 5. Recording a weekly visit | [mockups/5-record-visit.png](mockups/5-record-visit.png) |
| 6. Flags: weight lost twice, a missed visit | [mockups/6-flags.png](mockups/6-flags.png) |
| 7. Discharging: cured met, and not met | [mockups/7-discharge.png](mockups/7-discharge.png) |
| 8. Discharged, with an earlier episode | [mockups/8-discharged.png](mockups/8-discharged.png) |
| 9. A setting is missing | [mockups/9-settings-missing.png](mockups/9-settings-missing.png) |

1. **The status line,** at the top, one of three (rules S1 to S3):
   - **Not in the programme:** "Not in the outpatient feeding programme." (mockup 1)
   - **In the programme:** "In the programme since <date>, week <n>. Next visit due <date>." (mockup 4); "Next visit was due <date>." once that date has passed (mockup 6).
   - **Discharged:** "Discharged <outcome> on <date>, after <n> weeks (admitted <date>)." (mockup 8)
2. **The flags** (rules F1 to F4), each a notice of its own under the status line, only while the child is in the programme (mockup 6): weight lost at two visits in a row (red); severe oedema (+++) at the latest visit (red); no visit for <n> days (amber); <n> weeks without reaching the cured criteria (amber). A flag never changes the record.
3. **The admission line and the summary** of the current or latest episode (mockups 4, 6, 8): "Admitted with severe acute malnutrition: MUAC <n> mm, <oedema> · <weight> kg · <height> cm"; the weight since admission and the average gain in g/kg/day over the days between (rules W1, W2); the latest MUAC; whether the cured criteria are met (rule D1).
4. **The visits** of that episode, newest first, the admission last: date, admission or visit, weight, change since the measurement before (rule W1; "—" for the admission), MUAC in mm, oedema (None, +, ++, +++) and RUTF sachets given. A loss is shown in red.
5. **Earlier episodes,** one line each, newest first: "Admitted <date> · discharged <outcome> on <date>", or "Admitted <date> · outcome not recorded" (rule E3).
6. **Admit** (mockups 2 and 3), offered when the child is not in the programme (never admitted, or discharged). The side panel, top to bottom:
   - Date of admission (starts as today; not in the future; not before the birth date; not before the latest discharge), with the age in months on that date under it. A child outside 6 to 59 months on that date is refused with the reason (rule G1).
   - Weight (kg, one decimal), height or length (cm, one decimal), MUAC (mm, whole), bilateral pitting oedema None / + / ++ / +++. Each refused outside its range (rule M1).
   - Only when MUAC is under 115 mm or oedema is + or ++: "Appetite test with RUTF" Passed / Failed, and "Medical complications?" Yes / No.
   - The classification, worked out as the values are entered (rules K0 to K6), with the reason in a few words. Save is on only for "Severe acute malnutrition, outpatient care". For inpatient care the panel says "Refer for inpatient care"; for moderate acute malnutrition, or none, it says the child is not admitted to this programme, and why. Nothing is saved for them.
   - RUTF sachets given (whole number), with the suggestion for the next 7 days from the weight (rule W3).
   - Every field shown is required. Save is off while one is unanswered or refused, and the panel says which.
7. **Record a visit** (mockup 5), offered only in the programme: date of visit (starts as today; not in the future; after the latest measurement), weight, MUAC, oedema, RUTF sachets given, with the suggested ration; the weight change since the last measurement and since admission, and the average gain, worked out as the weight is typed.
8. **Discharge** (mockup 7), offered only in the programme: date of discharge (starts as today; not in the future; not before the latest measurement), the cured criteria worked out (rule D1) with the dates and values they rest on, and the outcome: Cured, Defaulted, Transferred, Non-responder, Died. "Cured" is offered only when D1 is met; otherwise it is shown as not offered, and the panel says which value fails. The others are always offered.
9. **A setting missing** (mockup 9): the Labour Care Guide's missing-settings page, reused: each missing setting by name; nothing read, nothing offered.
10. **A record outside an episode** (rule E4): an amber notice "<n> visit or discharge records outside any admission are not shown (<dates>)."
11. **A failed read or save** says so in one line, keeps a half-filled form as it was, and shows nothing it has not read back from the backend.

Nothing on any screen is mocked: everything it shows is read from the standard backend.

## The clinical rules

**Not verified by the project owner.** See "Clinical choices made for the demonstration" for the sources and what was chosen where they leave room.

MUAC is in whole millimetres in every rule. Oedema is one of `none`, `plus1`, `plus2`, `plus3`. Dates are `YYYY-MM-DD` on the clinic's calendar; "today" is handed in; nothing inside reads the clock.

### Age (`src/clinical/dates.ts`)

| # | Rule |
| --- | --- |
| G1 | The age in months on a date is the whole calendar months from the birth date: `(years × 12 + months) − 1` when the day of the month is earlier than the birth day, otherwise without the `− 1`. A child is admitted only when it is 6 to 59 months on the date of admission. |

### Classification at admission (`src/clinical/classification.ts`, `ADMISSION_TABLE`)

"SAM criteria" means MUAC under 115 mm, or oedema + or ++. Rows are read in order; the first that applies decides.

| # | When | Classification | Care | Admitted here |
| --- | --- | --- | --- | --- |
| K0 | MUAC or oedema not yet given | none yet | — | no |
| K1 | Oedema +++ (whatever the MUAC) | Severe acute malnutrition | Inpatient | no: refer |
| K2 | SAM criteria; appetite or complications not yet answered | Severe acute malnutrition | not yet known (ask them) | no, not yet |
| K3 | SAM criteria; appetite failed, or complications Yes | Severe acute malnutrition | Inpatient | no: refer |
| K4 | SAM criteria; appetite passed and complications No | Severe acute malnutrition | Outpatient | **yes** |
| K5 | MUAC 115 to 124 mm, no oedema | Moderate acute malnutrition | — | no |
| K6 | MUAC 125 mm or more, no oedema | Not acutely malnourished | — | no |

The criteria named on the page: `muac` when MUAC is under 115 mm, `oedema` when there is any oedema, both when both.

### Weight and ration (`src/clinical/growth.ts`)

| # | Rule |
| --- | --- |
| W1 | The weight change at a measurement is its weight less the weight at the measurement before it in the episode (the admission has none), in kg, to one decimal. |
| W2 | The average gain since admission, at a measurement after it, is `(weight − admission weight) × 1000 ÷ admission weight ÷ days between`, in g/kg/day, rounded half away from zero to one decimal. None at the admission. |
| W3 | The suggested ration for `visitIntervalDays` days is `ceil(weight × rutfKcalPerKgPerDay × visitIntervalDays ÷ rutfKcalPerSachet)` sachets, worked out in whole numbers from the weight in tenths of a kilogram (`ceil(w10 × kcal × days ÷ (10 × kcalPerSachet))`), so that an exact number of sachets is never rounded up by a floating-point error. With the defaults (200, 7, 500): 5.0 kg gives 14, 7.1 kg gives 20, 8.1 kg gives 23. A suggestion; the nurse types what was given. |

### Episodes and status (`src/clinical/episodes.ts`)

| # | Rule |
| --- | --- |
| E1 | The records are the module's encounters of the three types, sorted by date and time; at the same date and time an admission comes before a visit and a visit before a discharge. |
| E2 | An admission opens an episode. The visits after it belong to it until the first discharge after it, which closes it. |
| E3 | An admission while an episode is open opens a new one; the earlier is an earlier episode with its outcome "not recorded". |
| E4 | A visit or discharge with no open episode belongs to none: it counts for no rule, and the page names it in a notice. |
| S1 | No episode: **not in the programme**. |
| S2 | The latest episode open: **in the programme**, since its admission date; week `floor(days since admission ÷ 7) + 1`; next visit due on the latest measurement's date plus `visitIntervalDays`, overdue after that date. |
| S3 | The latest episode closed: **discharged**, with its outcome and date; weeks `floor((discharge date − admission date) ÷ 7)`. |

### Flags (`src/clinical/episodes.ts`), in the programme only

| # | Raised when |
| --- | --- |
| F1 | **Weight loss:** the weight fell at each of the two latest measurements (each lower than the one before it). An equal weight is not a loss. |
| F2 | **Severe oedema:** the latest visit's oedema is +++. |
| F3 | **Missed visit:** today is `missedVisitDays` days or more after the latest measurement. |
| F4 | **Slow response:** today is `nonResponseWeeks × 7` days or more after admission, and D1 is not met. |

### Cured (`src/clinical/episodes.ts`)

| # | Rule |
| --- | --- |
| D1 | The cured criteria are met when the two latest measurements of the episode (the admission counts as one) both have MUAC 125 mm or more and no oedema. Weight is not part of it. |
| D2 | "Cured" can be saved only when D1 is met on the day of saving. The other outcomes can always be saved. |

### Values refused (`src/clinical/measurements.ts`)

| # | Rule |
| --- | --- |
| M1 | Weight 1.0 to 30.0 kg, at most one decimal; height or length 45.0 to 120.0 cm, at most one decimal; MUAC 70 to 200 mm, whole; RUTF sachets 0 to 100, whole. Outside: `range`; too many decimals: `precision`. |
| M2 | Dates: in the future: `future`; an admission before the birth date: `beforeBirth`; an admission outside 6 to 59 months: `outsideAge`; a visit on or before the latest measurement: `notAfterLast`; a discharge before the latest measurement, or an admission before the latest discharge: `beforeLast`. Checked in that order. |

## Clinical choices made for the demonstration

Made by the spec's author so the builder need not stop for them. **Each is not verified by the project owner.** They were read from WHO's publication pages and from summaries and copies of the guidance found by web search, not checked line by line against the full text; that is the first thing a physician should check.

Sources:
- **[WHO-2013]** WHO. Guideline: updates on the management of severe acute malnutrition in infants and children. Geneva: WHO; 2013. ISBN 978-92-4-150632-8.
- **[WHO-2023]** WHO. Guideline on the prevention and management of wasting and nutritional oedema (acute malnutrition) in infants and children under 5 years. Geneva: WHO; 2023. Read through a MAGICapp copy whose text WHO says it has not checked, and through WHO's and UNHCR's briefing notes.
- **[FANTA-2010]** FANTA. Generic guidelines for community-based management of acute malnutrition (CMAM). Washington: FHI 360/FANTA; 2010. Its look-up table title only, not its values.

| # | Choice | Source |
| --- | --- | --- |
| C1 | **Children 6 to 59 months only.** Younger and older children are refused at admission. | WHO-2013 and WHO-2023 give these criteria for 6 to 59 months; infants under 6 months are managed differently (breastfeeding support, inpatient care more often). |
| C2 | **MUAC cut-offs:** under 115 mm severe; 115 to 124 mm moderate; 125 mm or more not acutely malnourished. | WHO-2013; WHO-2023 keeps 115 mm for severe wasting. |
| C3 | **Any bilateral pitting oedema is severe acute malnutrition;** + and ++ may be treated as outpatients, +++ is referred for inpatient care. | WHO-2013: children with severe bilateral oedema (+++) are admitted for inpatient care even without complications and with appetite. |
| C4 | **Outpatient care only with a passed appetite test and no medical complications;** otherwise refer for inpatient care. The module does not list the complications; the nurse answers Yes or No. | WHO-2013: children who pass the appetite test and are clinically well and alert are treated as outpatients. |
| C5 | **Weight-for-height z-scores are not used.** Admission is on MUAC and oedema alone; height or length is recorded and not used by any rule. A child with a z-score below −3 and MUAC 115 mm or more is not found by this module. | Leaving it out is the module's own choice. The WHO child growth standards give weight-for-length (45 to 110 cm) and weight-for-height (65 to 120 cm) as L, M and S values every 0.1 cm for each sex: some 2,600 rows, which would have to be fetched from WHO and checked line by line, and a length or height choice by age added. Too large to verify for a demonstration. WHO-2013 and WHO-2023 accept MUAC alone for admission; LIME EMR's form offers "MUAC only" as an admission criterion. |
| C6 | **Cured is MUAC 125 mm or more with no oedema at two visits in a row** (D1). Percentage weight gain is never a criterion. | WHO-2023's exit criteria for outpatient care (MUAC 125 mm or more at two consecutive visits, no oedema at two consecutive visits), as read from the MAGICapp copy. WHO-2013 put it as MUAC 125 mm or more and no oedema for at least two weeks; that wording was not found in the copy read. WHO-2013: percentage weight gain should not be used as a discharge criterion. |
| C7 | **The suggested ration is 200 kcal per kg per day** of RUTF in 500 kcal sachets, for 7 days (W3), both site settings. It is a suggestion. | FANTA-2010's look-up table is built on 200 kcal/kg/day and 92 g sachets of 500 kcal (its title, as found); WHO's range was read as 150 to 220 kcal/kg/day. National ration tables differ. |
| C8 | **Weekly visits** (`visitIntervalDays` 7). | The brief, and common practice for outpatient programmes; WHO-2023 allows less frequent visits in some settings. |
| C9 | **The flags:** two weight losses in a row; +++ oedema at a visit; 14 days without a visit; 16 weeks without reaching the cured criteria (F1 to F4). They inform; they never discharge. | F2 follows C3. F1, F3 and F4 are the module's own, from the author's reading of common CMAM practice (a defaulter being a child absent from two weekly visits in a row; non-response after about four months); not taken from WHO's text. |
| C10 | **Five outcomes:** cured (only when D1 is met), defaulted, transferred, non-responder, died. | The brief. LIME EMR has eleven (several kinds of transfer, discharge on demand, other); they are folded into these five or left out. |

## What is read and what is saved

All through the OpenMRS REST API, by files in `src/data/` only.

**Read,** when the page opens and after each save:

- `GET /encounter?patient=<id>&encounterType=<uuid>&limit=100&v=custom:(uuid,encounterDatetime,encounterType:(uuid),obs:(uuid,concept:(uuid),value,obsDatetime))`, once for each of the three encounter types (the backend does not take two types in one call: tried). Voided encounters are not returned (tried).
- The patient's birth date from the patient the chart hands the page; the session's location and provider from the framework's session.

**Saved:** one encounter for each form, `encounterDatetime` the date chosen (the current time if the date is today, 12:00 on the clinic's clock otherwise; and never earlier than one minute after the latest record of the child's episodes, so that a discharge or a readmission on the day of the latest record sorts after it, rule E1), location the session's location, the logged-in user's provider under `encounterRoleUuid`, no visit; each observation with `obsDatetime` equal to the encounter's.

- **Admit:** encounter of `admissionEncounterTypeUuid` with `concepts.weight` (kg), `concepts.height` (cm), `concepts.muac` (**the MUAC in mm divided by 10: the concept is in cm**), `concepts.oedema` `concepts.yes` or `concepts.no`, `concepts.oedemaGrade` `concepts.oedemaPlus1` or `concepts.oedemaPlus2` only when there is oedema, `concepts.appetiteTest` `concepts.yes` (passed), `concepts.complications` `concepts.no`, `concepts.rutfSachets`. Only K4 is ever saved, so the last two are always "passed" and "No".
- **Record a visit:** encounter of `followUpEncounterTypeUuid` with `concepts.weight`, `concepts.muac`, `concepts.oedema`, `concepts.oedemaGrade` (`oedemaPlus1`, `oedemaPlus2` or `oedemaPlus3`) only when there is oedema, `concepts.rutfSachets`.
- **Discharge:** encounter of `dischargeEncounterTypeUuid` with `concepts.outcome`: `concepts.cured`, `concepts.defaulted`, `concepts.transferred`, `concepts.nonResponder` or `concepts.died`.
- Nothing else is written: no programme enrolment, no visit, no order, no diagnosis. An observation is never changed or voided.

MUAC is read back in cm and turned into whole mm by `Math.round(value × 10)`.

### Settings

O3's settings system, under `@o4-modules/nutrition-followup`. Labour Care's shape. A site that has not set one marked "required" sees the missing-settings page with its name.

| Setting | What | Default |
| --- | --- | --- |
| `admissionEncounterTypeUuid` | The encounter type of an admission | none; required |
| `followUpEncounterTypeUuid` | The encounter type of a weekly visit | none; required |
| `dischargeEncounterTypeUuid` | The encounter type of a discharge | none; required |
| `encounterRoleUuid` | The role of the person recording | `a0b03050-c99b-11e0-9572-0800200c9a66`, the role "Unknown" every OpenMRS ships with |
| `visitIntervalDays` | C8, W3 | `7` |
| `missedVisitDays` | F3 | `14` |
| `nonResponseWeeks` | F4 | `16` |
| `rutfKcalPerKgPerDay` | C7 | `200` |
| `rutfKcalPerSachet` | C7 | `500` |
| `concepts.<name>` | One for each concept below | none; required |

### The concept for every setting

Searched on 18 Dec 2026 in this order: the Docker test backend's dictionary (by name, `GET /concept?q=`, and by CIEL id); CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, candidates read with their answers); then MSF's own dictionary on Open Concept Lab (`/orgs/MSF/sources/MSF/`) and Open Concept Lab across every source, for what CIEL lacks. "CIEL n": its id in an OpenMRS dictionary is n padded with "A"s to 36 characters.

| Setting | Uses | In the test backend? | Searched with; turned down |
| --- | --- | --- | --- |
| `admissionEncounterTypeUuid` | A new encounter type "Nutrition admission", `c54e59d1-506f-49c6-9ea7-a91c21616cd0` | **No**: the set-up adds it. The test backend's 19 encounter types have nothing for nutrition | Encounter types are a site's metadata; CIEL has none. LIME EMR uses one type "Nutrition" with a coded "type of consultation"; three types make each record's kind plain without reading an observation |
| `followUpEncounterTypeUuid` | A new encounter type "Nutrition follow-up", `931a589a-dc9f-4029-9f1f-78cf4300e658` | **No**: the set-up adds it | as above |
| `dischargeEncounterTypeUuid` | A new encounter type "Nutrition discharge", `788a814c-44fb-43b1-af55-c7af49c13d50` | **No**: the set-up adds it | as above |
| `concepts.weight` | CIEL 5089 "Weight (kg)", Numeric, 0 to 250 | Yes | "weight". 166604 "Weight on admission (kg)" turned down: the same concept serves every visit |
| `concepts.height` | CIEL 5090 "Height (cm)", Numeric, 10 to 272 | Yes | "height", "length": CIEL has no separate concept for length lying down; 1503 "Birth length" is at birth |
| `concepts.muac` | CIEL 1343 "Mid-upper arm circumference (cm)", Numeric, **in cm** | Yes ("Mid-upper arm circumference", cm, decimals allowed, no limits) | "mid-upper arm circumference", "MUAC". 160908 "MUAC, qualitative" (colour bands) turned down. MSF's dictionary has its own "Admission MUAC (mm)" and "Discharge MUAC (mm)"; its "Mid Upper Arm Circumference" is mapped SAME-AS CIEL 1343 |
| `concepts.oedema` | CIEL 460 "Oedema", Coded Yes/No/Unknown | Yes | "oedema", "edema". CIEL has no concept for "bilateral pitting oedema" as such |
| `concepts.oedemaGrade` | CIEL 164494 "Oedema grading", Coded: One plus, Two plus, Three plus, Four plus | **No**: the set-up adds it with those answers | "edema grade", "pitting edema". 165597 to 165601 "Trace" to "4+ pitting edema" are findings, not a question |
| `concepts.oedemaPlus1` / `Plus2` / `Plus3` | CIEL 1362 "One plus", 1363 "Two plus", 1364 "Three plus" | Yes | answers of 164494; 1365 "Four plus" not offered (nutritional oedema is graded to +++) |
| `concepts.appetiteTest` | **A new concept** "Passed appetite test with RUTF", Question, Coded Yes/No, `b36849ca-3d20-4974-871b-699ee1238737` | **No**: the set-up adds it | CIEL: "appetite test", "appetite", "appetite test RUTF": only symptoms (6031 "Poor appetite") and 167070 "Poor appetite or overeating over past two weeks", a mental-health question. MSF's dictionary: 6279 "Normal appetite" (no answers), not a test result. Across Open Concept Lab: "IMAM, Appetite test" (Nigeria's NHN dictionary) and "Appetite test (using RUTF) results" (Swiss TPH's): national or project dictionaries, not standard. So a new one |
| `concepts.complications` | **A new concept** "Medical complications of acute malnutrition", Question, Coded Yes/No, `03f76bae-dda2-438b-8e77-7b6292ca0e09` | **No**: the set-up adds it | CIEL: "medical complication", "complications", "danger signs", "complicated malnutrition". 162330 "Severe complicated malnutrition" and 162331 "Severe uncomplicated malnutrition" are diagnoses, not a question; 1880 "Danger sign(s) present" is IMCI's general danger signs, narrower than medical complications. So a new one |
| `concepts.rutfSachets` | **A new concept** "RUTF sachets given", Question, Numeric, whole, units "sachets", 0 to 200, `251dbb0d-3dd1-4da1-ba1f-3c98c2b419a3` | **No**: the set-up adds it | CIEL: "RUTF", "sachets", "number of sachets", "dispensed": 163394 "Plumpy'Nut" is a product, not a quantity; 166864 "Quantity distributed" turned down: it names no product, and an encounter could hold other distributions. MSF's: 6278 "RUTF intake" is free text (LIME EMR records "RUTF type and qty/day" as text). Across Open Concept Lab: "IMAM, RUTF Given" (NHN) and "RUTF Given" (an HMIS form's), numeric, not standard |
| `concepts.yes` / `concepts.no` | CIEL 1065 "Yes", 1066 "No" | Yes | |
| `concepts.outcome` | CIEL 160433 "Patient outcome status", Coded | **No**: the set-up adds it with the five answers below | "nutrition program outcome", "treatment outcome", "outcome", "exit". MSF's dictionary uses the same question (its 1552 "Patient outcome" is SAME-AS CIEL 160433) with its own answers, Cured among them. CIEL's own answers of 160433 (alive, ran away, lost to follow-up, deceased, discharged, transferred and others) do not include cured or treatment failure; the set-up adds them as answers, as MSF's dictionary does. 159786 "Tuberculous treatment outcome" turned down: tuberculosis's |
| `concepts.cured` | CIEL 159791 "Cure, outcome" | Yes | "cured". MSF's 1548 "Cured" is SAME-AS 159791 |
| `concepts.defaulted` | CIEL 160031 "Defaulted" | **No**: the set-up adds it | "defaulted", "defaulter". 5240 "Lost to followup" turned down: Boolean, and a nutrition programme names this "defaulted" |
| `concepts.transferred` | CIEL 159492 "Transferred out" | **No**: the set-up adds it | "transferred out". 1693 "Transferred" turned down: Boolean. MSF's 1460 "Transfer to another facility" is mapped to CIEL 285, which is "Clotrimazole pessaries" on Open Concept Lab: a wrong mapping, not used |
| `concepts.nonResponder` | CIEL 167387 "Treatment failure" | **No**: the set-up adds it | "non-responder", "non response", "non-responding": none in CIEL. MSF's 3605 "Non-responding" is Text. MSF's 1549 "Failure" is SAME-AS 167387; the screen says "Non-responder" |
| `concepts.died` | CIEL 159 "Deceased" | Yes | "died": 160034 "Died" (State) is not in the test backend; 159 is among CIEL's own answers of 160433 and MSF's 1461 "Deceased" maps to it |

**Also found, not used:** CIEL 170643 "Weight for height (z-score)" and 163515 "Weight for height status" (see C5); 163302 "Severe acute malnutrition", 163303 "Moderate acute malnutrition", 162330 and 162331 (no diagnosis is saved; see "What it leaves out"); 161542 "Enrolled in supplementary nutrition program".

**Not found** in CIEL: an appetite test, medical complications of malnutrition as a question, a quantity of RUTF given, a non-responder outcome.

## Backend assumptions, tried

On 18 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0), with a short script through the REST API. The trial used encounter types and concepts of its own with fresh ids (stand-ins with the same datatypes and answers as the spec's), not the ids above, so that nothing the builder's set-up looks for was made. One made-up patient, born 10 Jun 2025. Afterwards every encounter and the patient were voided, and the trial's concepts and encounter types retired.

| Assumption | Result |
| --- | --- |
| A new encounter type can be made through REST with a fixed id. | **Tried and true** (three). |
| A new Numeric concept can be made through REST with a fixed id, units, no decimals and limits. | **Tried and true.** |
| A new Coded concept can be made through REST with a fixed id and its answers, including Boolean-datatype concepts such as 1362 "One plus" as answers. | **Tried and true.** Adding CIEL's own concepts under their CIEL ids was not tried here: tried and true for the HIV care panel's set-up on the same backend image. |
| An encounter can be saved with no visit, with a location, a provider under the role "Unknown", and all its observations in one `POST`. | **Tried and true.** |
| A decimal weight (7.1) and a MUAC in cm (11.1) read back exactly. | **Tried and true.** |
| A Boolean-datatype concept (1362) is accepted and read back as the answer of a coded observation. | **Tried and true.** |
| The backend refuses a weight above CIEL's limit (300 kg). | **Tried and true** (HTTP 400, out of range). The module's own limits (M1) are narrower. |
| The backend refuses an impossible MUAC (50 cm). | **Tried and false: it accepts it.** The test backend's 1343 has no limits. The module refuses it (M1). |
| The backend refuses a decimal for a concept that allows none, and a value below its lower limit. | **Tried and true** for both (HTTP 400), on the trial's sachets concept. |
| The backend refuses an encounter dated in the future. | **Tried and true** (HTTP 400). |
| The backend refuses an encounter dated before the patient's birth. | **Tried and false: it accepts it.** The module refuses it (M2). |
| Encounters of several types can be listed in one call with `encounterType=<a>,<b>`. | **Tried and false: it returns none.** The data folder makes one call per type. (Without `encounterType` every type is listed, the patient's other encounters too.) |
| Encounters of one type for a patient are listed oldest first. | **Tried and true.** The data folder sorts (E1); it does not rely on the order. |
| A voided encounter is not listed. | **Tried and true.** (With `includeAll=true` it was still not listed; the module does not need it.) |
| The patient's birth date reads back as a date. | **Tried and true** (`2025-06-10T00:00:00.000+0000`; the data folder keeps the first ten characters). |
| The logged-in user has a provider. | **Tried and true** for the test backend's admin. A user with none: not tried. |
| More than 100 encounters of one type for a patient. | **Not tried:** a child has some 20 visits an episode; the data folder asks for 100 and pages if the answer says there are more (`links` with `rel: next`), not tried. |
| The chart's side panel and left-menu entry work for this module. | **Not tried here;** tried for the Labour Care Guide (its slice and amendment 2) the same way. |

## Rules (the module's own)

1. Clinical logic is pure functions in `src/clinical/`: rules G1, K0 to K6, W1 to W3, E1 to E4, S1 to S3, F1 to F4, D1 and D2, M1 and M2. The admission table is one table in the code, each line naming its rule number above.
2. Only `src/data/` calls the backend.
3. No executed strings. Every text through translations. Synthetic data only.
4. The module never changes or voids an observation, never saves an admission the table does not admit, and never discharges a child by itself.

## Scenarios

"The child" is a made-up patient each check makes, born 12 Mar 2025 (21 months on 18 Dec 2026). "Today" is 18 Dec 2026 unless the check says otherwise. Admissions, visits and discharges are added through the REST API before the page is opened unless the scenario records them. "A standard history" is: admitted 20 Nov 2026 at 7.1 kg, 76.0 cm, MUAC 108 mm, no oedema, 20 sachets; visits 27 Nov (7.3 kg, 110 mm, none, 21), 4 Dec (7.6 kg, 114 mm, none, 22), 11 Dec (7.9 kg, 118 mm, none, 23).

1. **The entry is there.** On any patient's chart the left menu holds "Nutrition"; choosing it opens the page at `.../chart/nutrition`.
2. **Not in the programme.** For a child with no record, the status reads "Not in the outpatient feeding programme", the visits list says no admission is recorded, "Admit" is offered and "Record a visit" and "Discharge" are not.
3. **Admitting on MUAC.** Admit today: 7.1 kg, 76.0 cm, MUAC 108 mm, oedema None; appetite and complications are then asked; Passed, No: the classification reads severe acute malnutrition, outpatient care (K4), the ration hint reads 20 sachets; with 20 typed, after Save the backend holds one "Nutrition admission" encounter dated today with exactly: weight 7.1, height 76.0, MUAC 10.8, oedema 1066, appetite test 1065, complications 1066, sachets 20, and no oedema grade. The page then reads in the programme since today, week 1, next visit due 25 Dec 2026, with one row, the admission.
4. **Admitting on oedema.** MUAC 121 mm, oedema ++, appetite Passed, complications No: outpatient care, criteria `oedema`; after Save the backend holds MUAC 12.1, oedema 1065 and oedema grade 1363.
5. **Inpatient, not admitted.** Oedema +++ with MUAC 119 mm: inpatient care (K1), the panel says to refer, appetite and complications are not asked, Save is off. MUAC 108 mm, oedema None, appetite Failed: inpatient (K3), Save off; the same with appetite Passed and complications Yes. Nothing is saved in any of them.
6. **Moderate, or none.** MUAC 118 mm, oedema None: moderate acute malnutrition (K5); MUAC 125 mm, oedema None: not acutely malnourished (K6). In both appetite and complications are not asked, the panel says the child is not admitted, and Save is off. MUAC 114 mm, oedema None: severe (the edge of 115).
7. **Age.** A child born 19 Jun 2026 (5 months today) is refused with `outsideAge` and Save is off; one born 18 Jun 2026 (6 months) is accepted; one born 19 Dec 2021 (59 months) is accepted; one born 18 Dec 2021 (60 months) is refused.
8. **Values refused.** Weight 0.9, 30.1 and 7.15; height 44.9; MUAC 69 and 201; sachets 12.5 and 101: each refused with its reason (`range` or `precision`) and Save is off. Weight 1.0 and 30.0, MUAC 70 and 200 are accepted. An admission date tomorrow is refused `future`; one before the birth date `beforeBirth`.
9. **Recording a visit.** With the standard history, Record a visit today at 8.1 kg: the panel reads +0.2 kg since 11 Dec 2026, +1.0 kg since admission, 5.0 g/kg/day over 28 days, and the ration hint 23 sachets; with MUAC 121 mm, oedema None and 23 sachets, after Save the backend holds one "Nutrition follow-up" encounter dated today with exactly weight 8.1, MUAC 12.1, oedema 1066, sachets 23. The page reads week 5, next visit due 25 Dec 2026, five rows, newest first, the newest with change +0.2. Before that, a visit dated 11 Dec 2026 is refused `notAfterLast`.
10. **The ration and the gain, by the numbers.** W3: 5.0 kg gives 14, 7.1 gives 20, 8.1 gives 23, 10.6 gives 30; with `rutfKcalPerKgPerDay` 150, 5.0 kg gives 11. W2: admitted 20 Nov 2026 at 6.0 kg, a visit 11 Dec 2026 at 6.6 kg: 4.8 g/kg/day; admitted 21 Oct 2026 at 6.4 kg, latest 11 Nov 2026 at 6.3 kg: −0.7.
11. **Weight lost twice.** Admitted 21 Oct 2026 at 6.4 kg, visits 28 Oct 6.6, 4 Nov 6.5, 11 Nov 6.3: the weight-loss flag names 4 Nov and 11 Nov 2026. With 11 Nov at 6.5 instead (equal), no weight-loss flag.
12. **Severe oedema at a visit.** The standard history with a visit on 15 Dec 2026 with oedema +++: the severe-oedema flag is shown; with ++ it is not.
13. **A missed visit, and its edge.** The standard history without its 11 Dec visit, so the latest measurement is on 4 Dec 2026: on 18 Dec the missed-visit flag reads 14 days; on 17 Dec (pure test) there is none. The status reads "Next visit was due 11 Dec 2026."
14. **Slow response, and its edge.** Admitted 28 Aug 2026 with every MUAC under 125 mm: on 18 Dec 2026 (112 days) the slow-response flag is shown; admitted 29 Aug 2026, it is not. Admitted 28 Aug with the two latest visits at 126 and 127 mm, no oedema: not shown (D1 met).
15. **The cured criteria.** The two latest measurements at 124 and 126 mm: not met, and the discharge panel shows "Cured" as not offered, naming 124 mm and its date. At 125 and 125 mm, no oedema: met, "Cured" offered. At 126 and 128 mm with oedema + at the latest: not met. Admitted at 110 mm with one visit at 130 mm: not met.
16. **Discharging cured.** Admitted 4 Sep 2026; visits on 11 Dec (126 mm) and 18 Dec 2026 at 08:00 (128 mm), no oedema: Discharge today, Cured: the backend holds one "Nutrition discharge" encounter dated today with outcome 159791. The page reads "Discharged cured on 18 Dec 2026", the visits stay listed, "Admit" is offered and "Record a visit" and "Discharge" are not.
17. **The other outcomes and the date.** With the latest measurement on 11 Dec 2026: a discharge dated 10 Dec is refused `beforeLast`, 11 Dec is accepted. Defaulted, Transferred, Non-responder and Died each save their answer (160031, 159492, 167387, 159) and the status names it.
18. **Readmission.** Admitted 3 Feb 2026, a visit 10 Feb, discharged defaulted 17 Mar 2026: Admit dated 16 Mar 2026 is refused `beforeLast`; admitted today, the page shows one row (today's admission), and under "Earlier episodes" "Admitted 3 Feb 2026 · discharged defaulted on 17 Mar 2026".
19. **A record outside an episode.** A follow-up encounter on 1 Dec 2026 and no admission: the status reads not in the programme, the visits list is empty, and the notice names 1 Dec 2026.
20. **A setting is missing; a save fails; a half-filled form.** On a site without `admissionEncounterTypeUuid`, and on one without `concepts.rutfSachets`, the page names that setting and offers nothing. With the backend made to refuse, Save leaves the side panel open with its values and says the record was not saved; the page is unchanged. With weight and MUAC typed in Admit, "Vitals & biometrics" opened and "Nutrition" opened again, the panel still holds them; "Cancel" raises O3's warning.

### Check plan

| Scenarios | Kind |
| --- | --- |
| The admission table (K0 to K6), G1, W1 to W3, E1 to E4, S1 to S3, F1 to F4, D1, M1, M2; the numbers of 10 and the edges of 6, 7, 8, 13, 14 and 15 | Tests of the pure functions of `src/clinical/`. No browser, no backend. |
| 1 to 9 and 11 to 20 | Browser scenarios against the Docker backend, reading the backend afterwards where they say what is saved. The edges of 13 and 14 as browser scenarios only where "today" can be set; otherwise by the pure tests. |

## The interface a checks session needs

Fixed by this spec. A builder that must change a name says so in a section "Built: what the builder states" at the end of this file.

- **Module:** folder `nutrition-followup`, package `@o4-modules/nutrition-followup`, `"o4Contract": 1`, `"o4Check": { "setUp": "test-backend/set-up.mjs", "siteSettings": "test-backend/site-settings.json" }`.
- **Pieces** (`src/routes.json`, `extensions`): `nutrition-followup-chart-entry` in `patient-chart-dashboard-slot`, made with `createDashboard`, link text "Nutrition", `"meta": { "slot": "patient-chart-nutrition-dashboard-slot", "path": "nutrition" }`; `nutrition-followup-page` in `patient-chart-nutrition-dashboard-slot`. Three workspaces in the chart's group `patient-chart`, `nutrition-followup-admit`, `nutrition-followup-visit` and `nutrition-followup-discharge`, opened with the framework's public `launchWorkspace2`.
- **Address:** `/openmrs/spa/patient/<patient's id>/chart/nutrition`.
- **Settings:** under `@o4-modules/nutrition-followup`, named as in the Settings table: `admissionEncounterTypeUuid`, `followUpEncounterTypeUuid`, `dischargeEncounterTypeUuid`, `encounterRoleUuid`, `visitIntervalDays`, `missedVisitDays`, `nonResponseWeeks`, `rutfKcalPerKgPerDay`, `rutfKcalPerSachet`, and `concepts.weight`, `concepts.height`, `concepts.muac`, `concepts.oedema`, `concepts.oedemaGrade`, `concepts.oedemaPlus1`, `concepts.oedemaPlus2`, `concepts.oedemaPlus3`, `concepts.appetiteTest`, `concepts.complications`, `concepts.rutfSachets`, `concepts.yes`, `concepts.no`, `concepts.outcome`, `concepts.cured`, `concepts.defaulted`, `concepts.transferred`, `concepts.nonResponder`, `concepts.died`. Missing means an empty encounter type or `concepts.*`.
- **The site's settings file:** `nutrition-followup/test-backend/site-settings.json`, keyed by `@o4-modules/nutrition-followup`.
- **On the page.** Everything inside `[data-nut]`, whose `data-state` is `loading`, `settings-missing`, `failed` or `ready`.
  - `settings-missing`: one `[data-nut-missing-setting="<name>"]` per missing setting, named as above.
  - `ready`: `[data-nut-status]` with `data-status` one of `notEnrolled`, `inProgramme`, `discharged`, and, where they apply, `data-admitted-on`, `data-week`, `data-next-visit` (`YYYY-MM-DD`), `data-visit-overdue` (`true` or `false`), `data-cured-met` (`true` or `false`), `data-outcome` (`cured`, `defaulted`, `transferred`, `nonResponder`, `died`), `data-discharged-on`.
  - `[data-nut-admit]` ("Admit"), present only for `notEnrolled` and `discharged`; `[data-nut-record-visit]` and `[data-nut-discharge]`, present only for `inProgramme`.
  - `[data-nut-flag="weightLoss"]` with `data-dates` (the two dates, space-separated); `[data-nut-flag="severeOedema"]` with `data-date`; `[data-nut-flag="missedVisit"]` with `data-days`; `[data-nut-flag="slowResponse"]` with `data-weeks`.
  - `[data-nut-admission]` with `data-weight`, `data-height`, `data-muac-mm`, `data-oedema` (`none`, `plus1`, `plus2`), `data-criteria` (`muac`, `oedema` or `muac oedema`); `[data-nut-gain]` with `data-kg` (signed, one decimal, or empty) and `data-g-per-kg-day` (signed, one decimal, or empty).
  - `table[data-nut-visits]` with rows `tr[data-nut-visit]`, newest first, each with `data-date` (`YYYY-MM-DD`), `data-kind` (`admission` or `followUp`), `data-weight`, `data-weight-change` (signed, one decimal; empty for the admission), `data-muac-mm`, `data-oedema` (`none`, `plus1`, `plus2`, `plus3`), `data-sachets`. With no episode, `[data-nut-visits-empty]` instead of the table.
  - `[data-nut-earlier-episode]`, one per earlier episode, newest first, with `data-admitted-on`, `data-outcome` (as above, or `notRecorded`) and `data-discharged-on` (or empty).
  - `[data-nut-notice="outsideEpisode"]` with `data-dates` (space-separated).
- **The side panels** (not inside `[data-nut]`):
  - `[data-nut-admit-form]` with `[data-nut-field="<name>"]` for `date`, `weight`, `height`, `muac`, `oedema` (values `none`, `plus1`, `plus2`, `plus3`), `appetite` (`passed`, `failed`), `complications` (`yes`, `no`), `sachets`. A field not offered is absent. `[data-nut-age]` with `data-months`. `[data-nut-classification]` with `data-rule` (`K0` to `K6`), `data-classification` (`sam`, `mam`, `notMalnourished` or empty), `data-care` (`outpatient`, `inpatient` or empty).
  - `[data-nut-visit-form]` with fields `date`, `weight`, `muac`, `oedema`, `sachets`; `[data-nut-weight-change]` with `data-since-last`, `data-since-admission` and `data-g-per-kg-day` (signed, one decimal, empty until a weight is typed).
  - In both: `[data-nut-ration-hint]` with `data-sachets`.
  - `[data-nut-discharge-form]` with fields `date` and `outcome` (`cured`, `defaulted`, `transferred`, `nonResponder`, `died`; the `cured` input disabled when D1 is not met); `[data-nut-cured-rule]` with `data-met` (`true` or `false`) and `data-dates` (the two measurements' dates, space-separated, or one when there is only the admission).
  - In all three: `[data-nut-field-error="<name>"]` with `data-reason` `future`, `beforeBirth`, `outsideAge`, `notAfterLast`, `beforeLast`, `range`, `precision` or `required`; `[data-nut-save]`, `[data-nut-cancel]`; `[data-nut-save-failed]` when the backend refused.
- **The clinical folder.** Dates are `YYYY-MM-DD` strings, date-times `YYYY-MM-DDTHH:MM`, on the clinic's calendar; nothing reads the clock inside. MUAC is whole mm; weight kg; oedema `'none' | 'plus1' | 'plus2' | 'plus3'`.
  - `src/clinical/classification.ts` exports `ADMISSION_TABLE`, one line per rule K1 to K6 (K0 is the empty case): `{ rule: 'K5', when: 'MUAC 115 to 124 mm, no oedema', classification: 'mam', care: null, admit: false }`, where `classification` is `'sam' | 'mam' | 'notMalnourished'` and `care` `'outpatient' | 'inpatient' | null`; and `classify({ muacMm, oedema, appetite, complications })`, taking `number | null`, the oedema or `null`, `'passed' | 'failed' | null` and `boolean | null`, returning `{ rule, classification: (as above) | null, care, admit: boolean, criteria: Array<'muac' | 'oedema'>, ask: Array<'appetite' | 'complications'> }`. `ask` lists the questions to show (K2 to K4 only).
  - `src/clinical/growth.ts` exports `weightChange(weightKg, previousKg)` (one decimal, or `null` with no previous), `averageGain({ weightKg, date, admissionKg, admissionDate })` (g/kg/day, one decimal, or `null` when the dates are equal), and `suggestedSachets({ weightKg, kcalPerKgPerDay, kcalPerSachet, days })` (W3).
  - `src/clinical/episodes.ts` exports `nutritionStatus({ records, today, settings })`, where `records` is `Array<{ id: string; kind: 'admission' | 'followUp' | 'discharge'; datetime: string; weightKg: number | null; heightCm: number | null; muacMm: number | null; oedema: (as above) | null; sachets: number | null; outcome: 'cured' | 'defaulted' | 'transferred' | 'nonResponder' | 'died' | null }>` and `settings` holds `visitIntervalDays`, `missedVisitDays`, `nonResponseWeeks`, returning `{ episodes, outside, status }`: `episodes` newest first, each `{ admission, visits (newest first), discharge | null, outcome: (as above) | 'notRecorded' | null }`; `outside` the records of E4; and `status` one of
    - `{ status: 'notEnrolled' }`
    - `{ status: 'inProgramme'; admittedOn: string; week: number; nextVisit: string; overdue: boolean; curedMet: boolean; flags: Array<{ flag: 'weightLoss'; dates: [string, string] } | { flag: 'severeOedema'; date: string } | { flag: 'missedVisit'; days: number } | { flag: 'slowResponse'; weeks: number }> }`
    - `{ status: 'discharged'; admittedOn: string; dischargedOn: string; outcome: (as above) | 'notRecorded'; weeks: number }`

    It also exports `curedCriteria(episode)` returning `{ met: boolean; dates: string[] }` (D1).
  - `src/clinical/dates.ts` exports `ageInMonths(birthDate, date)` (G1), `addDays(date, n)`, `daysBetween(from, to)`, and `dateRefusal(date, { form: 'admit' | 'visit' | 'discharge', today, birthDate, latestMeasurement, latestDischarge })` returning `null` or a reason of M2.
  - `src/clinical/measurements.ts` exports `measurementRefusal(field: 'weight' | 'height' | 'muac' | 'sachets', value: number)` returning `null`, `'range'` or `'precision'` (M1).

## Test set-up

`nutrition-followup/test-backend/` (amendment 1), named in `o4Check`: `set-up.mjs`, reading `O4_BACKEND_URL`, `O4_BACKEND_USER` and `O4_BACKEND_PASSWORD`, and `site-settings.json`. Through the REST API, looking first and leaving alone what is there (a second `POST` of a concept fails with HTTP 500, as Labour Care found); safe to run twice:

- Adds the three encounter types with the ids above.
- Adds under their CIEL ids, with CIEL's name, datatype and class and a SAME-AS mapping to the CIEL number: 160031 "Defaulted", 159492 "Transferred out", 167387 "Treatment failure" (class and datatype as CIEL's, N/A); 164494 "Oedema grading", Coded, answers 1362, 1363, 1364, 1365; 160433 "Patient outcome status", Coded, with the answers 159791, 160031, 159492, 167387, 159 (the file says these answers follow MSF's use, not CIEL's list).
- Adds the module's three concepts with the ids above, with no mapping (the file says they are the module's own): "Passed appetite test with RUTF" and "Medical complications of acute malnutrition" (Question, Coded, answers 1065, 1066); "RUTF sachets given" (Question, Numeric, units "sachets", no decimals, 0 to 200).
- Adds no patient, encounter or observation.
- `site-settings.json` names every setting with those ids, and the defaults of the five numbers.
- Checks make their own patients and encounters (with observations), at the test backend's "Outpatient Clinic".

## What production would need

**Nothing the Docker test backend lacks.** The module uses only the core REST API (encounters, observations, concepts). No data is mocked, and no screen says it is.

A real site would need:

- **The dictionary entries:** the five CIEL concepts the set-up adds (a site with CIEL has them), the answers added to 160433, the module's three concepts (or a site's own), and three encounter types. On the test backend the set-up makes them through REST; a real site would import them (LIME EMR does this with Initializer).
- **Weight-for-height z-scores,** if the site admits on them: the WHO tables kept as data in `src/clinical/`, a rule for length or height by age, and the admission table widened. See C5.
- **Its own national protocol,** if it is not C1 to C10: the ration table, the visit interval, the flags and the outcomes are settings or table lines; other cut-offs are a change to the admission table.
- **For programme lists and reports** (children due today, defaulters to trace, cure and default rates): a backend report or module that works the E and F rules out for every child. This version has no lists.
- **RUTF stock:** the sachets given are a number only; a site tracking stock would also take them from its stock (the test backend has the stock management module installed with no stock).

## Checks set aside

None is set aside. One thing was wrong and has been corrected:

- **Scenarios that change a setting.** `checks/browser/support.ts` changed only a served file ending `config.json`; `check:module` serves the module's settings as `o4-module-site-settings.json`. It now changes either.


Run against the built module on 19 Dec 2026 (Docker test backend, site built with the module): the 145 pure tests of `checks/clinical/` pass (145 of 145) and the 40 browser tests of `checks/browser/` pass (40 of 40, covering all 20 scenarios). A first browser run found one real fault in the module (the admission line's words ran together without spaces); it was fixed in the module, not in the check.

## What it leaves out

- **Weight-for-height z-scores** (C5), and admission on them.
- **Inpatient care** (LIME EMR's ITFC forms, the feeding chart) and **infants under 6 months**.
- **Moderate acute malnutrition** (supplementary feeding): the module says such a child is not admitted, and saves nothing.
- **The history and examination** of LIME EMR's form (cough, diarrhoea, vomiting, dehydration, anaemia, xerophthalmia), tests, illnesses during the stay, vaccines, prescriptions and appointments; the admission type (new, relapse, referred) and the referral source; the cause and time of death.
- **A diagnosis** (CIEL 163302 or 162331) saved with the admission. O3's own diagnosis entry is the place for it.
- **The list of medical complications.** The nurse answers one Yes / No (C4).
- **The RUTF product,** its lot and its stock.
- **Lists across children,** a programme dashboard and reports.
- **Editing or voiding a saved record.** A wrong visit stays; a correction is a new one. A discharge cannot be undone; the child can be admitted again.
- **A visit** in O3's sense. Records are saved outside any visit, so they do not appear in O3's visit list.
- **Programme enrolment** (OpenMRS programmes and their outcomes). Episodes are read from the encounters (E1 to E4), as LIME EMR does.

## What I do not know

- **Whether the criteria and numbers are read right** (C1 to C9), above all the cured rule C6 (WHO-2023 read through a copy WHO has not checked; the WHO-2013 wording not found), the ration C7 (FANTA's table title, not its values) and the flags C9 (the author's own). **A physician should look at C5 (no z-scores), C6 and C9 first.**
- **Whether one CIEL concept for weight, height and MUAC across admission and visits is right,** and whether O3's Vitals & Biometrics page then shows these weights as the child's. Not tried. LIME EMR asks the nurse to record the measurements in Vitals & Biometrics instead.
- **Height or length.** One field, saved as CIEL 5090 "Height (cm)", whether measured lying or standing; no rule uses it.
- **Whether CIEL 460 "Oedema" with 164494 "Oedema grading" is the right pair for bilateral pitting oedema.** CIEL 460 is any oedema.
- **Whether 160433 with answers added outside CIEL's list is acceptable** to a dictionary maintainer; MSF's dictionary does the same.
- **What O3 does with an encounter outside a visit** on its other pages. Not tried.
- **A user with no provider record.** Not tried; the encounter would be saved with no provider.
- **Time zones.** A past date is saved at 12:00 on the clinic's clock; a clinic far from the server's zone may read a different date. Not tried here.

## Notes for `docs/backend-friction.md`

- The test backend's MUAC concept (CIEL 1343) is in cm with no limits; nutrition staff measure in mm, so the module converts both ways and guards the range itself. The backend accepts an encounter dated before the patient's birth.
- The backend lists encounters of one type per call, or of every type; three calls for one page.
- The episode, the flags and the cured criteria are worked out in the browser for one child; a clinic list would have to repeat this for every child. This is logic the backend could own.

## Built: what the builder states

The interface above is built as written; no name was changed. Where the spec left room, the builder chose as follows (none of these is a clinical rule):

- **K2 and K3 with one question answered.** The table reads K2 before K3, but scenario 5 says "appetite Failed" alone gives K3. Built so: a failed appetite test, or complications Yes, gives K3 even while the other question is unanswered; K2 only when neither answer decides. Both questions are still shown.
- **The ration field in the admit panel** is shown while the child is or may yet be admitted (K0, K2, K4) and hidden once the table has turned the child away (K1, K3, K5, K6), so it is never required of a child who cannot be saved.
- **Oedema read back.** An oedema grade observation decides the grade; "No" with no grade is `none`; "Yes" with no grade is unknown (`null`), which never meets the cured criteria.
- **The two dates of `curedCriteria` and `data-dates`** are in time order, older first.
- **Signed numbers in data attributes** use an ASCII sign (`+0.2`, `-0.7`); on screen a loss is written with a true minus sign.
- **Fields** are `data-nut-field` on the input itself for the date and the number boxes, and on the radio group (inputs inside, with `value`) for oedema, appetite, complications and outcome. Weight, height, MUAC and sachets are text boxes, so a value such as `7.15` can be typed and refused with its reason.
- **More than 100 encounters of one type** are not paged (not needed: some 20 a child).
- **Not type-checked:** like the other modules here, the module was linted and built, not type-checked.
