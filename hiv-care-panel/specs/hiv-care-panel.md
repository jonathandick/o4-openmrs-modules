# Spec: HIV care panel

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 18 Dec 2026 for contract 1. Nothing is built. A builder builds from it without waiting for approval; the project owner judges the running app afterwards.

## Purpose

A clinician opening the chart of a person living with HIV wants a few answers before anything else: is this person in HIV care, since when, what are they taking, what was the last viral load and is it suppressed, is a viral load due, when are they next seen. Today O3 scatters those over the results, orders and programmes pages.

This module is one page in the patient chart that answers them, read from what a standard OpenMRS backend holds: programme enrolments, observations, drug orders and appointments. It also lets the clinician enrol the patient in the site's HIV programme and discontinue that enrolment.

## What it is modelled on

Two Kenyan implementers built a "care panel" for OpenMRS 3: AMPATH (`packages/esm-care-panel-app` in `AMPATH/ampath-esm-3.x`) and KenyaEMR (`@kenyaemr/esm-care-panel-app`, read at version 5.4.11 from npm). AMPATH's is a fork of KenyaEMR's. Both were read for what they show a clinician; nothing was copied.

What they show: a card per programme the patient was ever enrolled in; for HIV, the last viral load, the last CD4 count and percentage, the last WHO stage, the current regimen and the date it started, each value with its date and "--" when missing; a regimen history; an enrolment history with "edit" and "discontinue"; a list of programmes to enrol in; and a printable HIV summary, which in KenyaEMR's version lists every viral load and CD4 with its date. Every one of those values is computed by a backend module of the implementer's own (`/ws/rest/v1/kenyaemr/...`, `/ws/rest/v1/amrs/...`). Enrolment and discontinuation open the implementer's own forms. Neither works out whether a viral load is suppressed or due: no threshold appears in their frontend code.

What O4's module keeps: one page for HIV, every value with its date, enrol and discontinue, the latest results and a viral load history. What it changes: everything is read from the standard REST API, so a site needs no backend module; and it says plainly "not suppressed" and "viral load overdue", from published WHO guidance, which the two panels leave to their backend or do not do. What it leaves out is under "Not in this version".

## Where it lives

- **An entry "HIV care" in the patient chart's left menu,** which opens the page in the chart's main area. This is the Labour Care Guide's pattern (its "slice's interface"): a piece in `patient-chart-dashboard-slot` made with the framework's `createDashboard`, path `hiv-care`. It is shown for every patient.
- **Enrol and discontinue open in the chart's own side panel** (O3's workspace), the way Labour Care's amendment 2 opens its entry form, so a half-filled form survives moving around the chart and the chart warns before it is thrown away.
- **Nothing is added to the patient summary page or to O3's programmes widget.** O3's own "Programs" page still lists the enrolment the module makes.

## What the user sees

Mockups: [1](mockups/1-enrolled.png) to [8](mockups/8-settings-missing.png), drawn from [mockups/mockups.html](mockups/mockups.html). Every person, date and value is made up; "today" in them is 18 Dec 2026.

| Screen or state | Picture |
| --- | --- |
| 1. Enrolled, suppressed, nothing due | [mockups/1-enrolled.png](mockups/1-enrolled.png) |
| 2. Not enrolled, no results yet | [mockups/2-not-enrolled.png](mockups/2-not-enrolled.png) |
| 3. Viral load not suppressed | [mockups/3-not-suppressed.png](mockups/3-not-suppressed.png) |
| 4. Viral load overdue | [mockups/4-overdue.png](mockups/4-overdue.png) |
| 5. Enrolling (side panel, a date refused) | [mockups/5-enrol.png](mockups/5-enrol.png) |
| 6. Discontinuing (side panel) | [mockups/6-discontinue.png](mockups/6-discontinue.png) |
| 7. Previously enrolled | [mockups/7-previously-enrolled.png](mockups/7-previously-enrolled.png) |
| 8. A setting is missing | [mockups/8-settings-missing.png](mockups/8-settings-missing.png) |

1. **The heading** says the enrolment in one tag: "Enrolled since 10 Mar 2024" (green) with "Discontinue", or "Not enrolled in HIV care" (grey) with "Enrol in HIV care". A patient whose last enrolment ended also sees "Previously enrolled: 10 Mar 2024 to 18 Dec 2026 · Transferred out" and a table of past enrolments (mockup 7).
2. **The summary**, eight fields, each with the date it was observed:
   - Date of HIV diagnosis; Started ART (the date recorded, not worked out from orders); WHO stage (the dictionary's name of the answer, as recorded); Latest CD4 (with the concept's units).
   - Latest viral load, with its reading: "Undetectable", "Suppressed" or "Not suppressed" (rules V1).
   - Next viral load due (rules V2), and "Overdue" when that date has passed (V3).
   - Current ARVs: each active drug order whose drug is in the site's set of antiretroviral drugs, one line per drug, with the date the earliest of its active orders began.
   - Next appointment: the earliest booked appointment from today on; if none, a return visit date recorded on a form that is today or later, labelled as such; else "None booked".
3. **Empty is said, not guessed.** A field with nothing recorded reads "No result yet"; no ARVs reads "None ordered"; a due date that cannot be worked out says why ("Not worked out: not enrolled", "Not worked out: no ART start date recorded").
4. **Two notices at the top,** each only when it applies, both when both apply: red "Viral load not suppressed: 12 400 copies/mL on 2 Nov 2026 (over 1000). Next viral load due 2 Feb 2027." (mockup 3); amber "Viral load overdue: due 14 Aug 2026, 12 months after the last one (14 Aug 2025). None recorded since." (mockup 4).
5. **Viral load: last 5,** newest first: date, result as recorded (a number with units, or the dictionary's name of a coded result), and the reading. Below it, how many results there are in all, and the line "Thresholds: WHO 2021 and 2023, not verified by the project owner."
6. **Enrol** (mockup 5): the site's programme, shown not chosen; date enrolled, starting as today; location, starting as the session's location. A date in the future or before the patient's birth date is refused as typed, with the reason. "Enrol" is not offered while an enrolment in the programme is active.
7. **Discontinue** (mockup 6): date discontinued, starting as today, refused if in the future or before the enrolment date; a reason from the site's list, optional. The enrolment is kept and shown as past.
8. **A setting missing** (mockup 8): the Labour Care Guide's missing-settings page, reused: each missing setting by name; nothing read, nothing offered.
9. **A failed read or save** says so in one line, keeps a half-filled form as it was, and shows nothing it has not read back from the backend.

## The clinical rules

**Not verified by the project owner.** Every threshold below cites a published source. They were read in this session through WHO's publication pages and secondary summaries of them, not from the full text of the guidelines; that is the first thing a physician should check.

Sources:
- **[WHO-2021]** WHO. Consolidated guidelines on HIV prevention, testing, treatment, service delivery and monitoring: recommendations for a public health approach. Geneva: WHO; 2021. ISBN 978-92-4-003159-3. Its viral load recommendations carry forward those of the 2016 edition.
- **[WHO-2023]** WHO. The role of HIV viral suppression in improving individual health and reducing transmission: policy brief. Geneva: WHO; 2023. ISBN 978-92-4-005517-9.

| # | Rule | Source |
| --- | --- | --- |
| V1a | A numeric viral load **over 1000 copies/mL** reads "Not suppressed". | WHO-2023 (three categories: unsuppressed >1000; suppressed, detected but ≤1000; undetectable); WHO-2021 (1000 copies/mL as the threshold for treatment failure) |
| V1b | A numeric viral load **of 1000 copies/mL or less** reads "Suppressed". 0 reads "Suppressed": a number is never read as "undetectable". | WHO-2023 |
| V1c | A coded result that is the site's "not detected" or "beyond detectable limit" reads "Undetectable". | WHO-2023 ("not detected by the test used") |
| V1d | Any other coded result (CIEL's "Detected", "Poor sample quality", or an answer not on the list) is shown by its dictionary name with no reading, and does not count as a result for V2. | Module's own: nothing is guessed |
| V2a | A viral load is due **6 months after ART was started** if none has been recorded on or after that date. | WHO-2021: routine viral load at 6 months, at 12 months, then every 12 months |
| V2b | If the only results since ART started were taken before 9 months on ART (the "6-month" test), the next is due **12 months after ART was started**. | WHO-2021, same recommendation; the 9-month cut is the module's reading |
| V2c | Otherwise the next is due **12 months after the latest result**. | WHO-2021, same recommendation |
| V2d | If the latest result on or after the ART start date reads "Not suppressed", the next is due **3 months after it**, whatever V2a to V2c say. | WHO-2021 algorithm: repeat viral load after 3 months of enhanced adherence support |
| V3 | "Overdue" when today, on the clinic's calendar, is after the due date. On the due date itself it is not overdue. | Module's own |
| V4 | No due date or "overdue" is worked out for a patient not enrolled in the site's programme now, or with no ART start date recorded. Results are still shown and read. | Module's own |
| V5 | "Latest" is by the date and time of observation. A numeric and a coded result at the same time: the numeric one is the latest; both are in the history. | Module's own |
| V6 | Months are calendar months; a due date that would fall on a day the month lacks (31 Aug + 6 months) is that month's last day. | Module's own |

## What is read and what is saved

All through the OpenMRS REST API, by files in `src/data/` only.

**Read**, each time the page opens and after each save:

- `GET /programenrollment?patient=<id>&v=full`: enrolments in the site's programme (`programUuid`). The active one has no `dateCompleted`.
- `GET /obs?patient=<id>&concept=<id>`: the newest observation for diagnosis date, ART start date, WHO stage and CD4; every viral load, numeric and coded; return visit dates. Voided observations are not returned and are not shown.
- `GET /concept/<antiretroviralDrugs>?v=custom:(setMembers:(uuid))`: the drugs that count as ARVs.
- `GET /order?patient=<id>&t=drugorder&status=ACTIVE`: active drug orders, kept when their concept is a member of the set.
- `POST /appointments/search` with the patient and a `startDate` of today: booked appointments (the appointments module ships in the reference backend). Cancelled and missed ones are left out.
- The patient's birth date, for refusing an enrolment before birth, from the patient the chart hands the page.

**Saved**, only on "Enrol" or "Discontinue":

- Enrol: `POST /programenrollment` with patient, `programUuid`, `dateEnrolled` (the date chosen, at the start of the day) and location.
- Discontinue: `POST /programenrollment/<id>` with `dateCompleted` and, if a reason was chosen, `outcome` (the reason's concept).
- Nothing else is ever written. Observations and orders are read only.

**Settings** (O3's settings system, under the module's name), Labour Care's shape: one `programUuid` and a `concepts.<name>` for each concept, none with a default. A site that has not set one sees the missing-settings page.

## The concept and programme for every setting

Searched in this order on 18 Dec 2026: the Docker test backend's dictionary (by name, `GET /concept?q=`, and by CIEL id); CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, each candidate read with its mappings); another standard dictionary only where CIEL had nothing (it never came to that). "CIEL n": its id in an OpenMRS dictionary is n padded with "A"s to 36 characters.

| Setting | Uses | In the test backend? | Searched with |
| --- | --- | --- | --- |
| `programUuid` | The test backend's programme **"HIV Care and Treatment"**, `64f950e6-1b07-4ac0-8e7e-f3e148f3463f` (its concept is CIEL 138405 "Human immunodeficiency virus (HIV) disease"; one workflow, "HIV treatment status", one state). A programme is a site's metadata, not a dictionary entry. CIEL also has 160631 "HIV Program" (class Program), which a new site might use as its programme's concept. | Yes | `GET /program` |
| `concepts.hivDiagnosisDate` | CIEL 160554 "Date of HIV diagnosis", Date | Yes | "HIV diagnosis date", "date of HIV diagnosis" |
| `concepts.artStartDate` | CIEL 159599 "Antiretroviral treatment start date", Date | **No**: the set-up adds it | "antiretroviral start date", "ART start date", "date started antiretroviral" |
| `concepts.whoStage` | CIEL 5356 "Current WHO HIV stage", Coded; CIEL's answers 1204 to 1207 (adult stages 1 to 4), 1220 to 1223 (paediatric), 1067 Unknown | **No**, nor its stage answers: the set-up adds 5356, 1204 to 1207 and 1220 to 1223 | "WHO stage", "WHO HIV stage". CIEL 160553 "Initial WHO HIV stage" was turned down: it is the stage at enrolment, not the current one |
| `concepts.cd4Count` | CIEL 5497 "CD4 count", Numeric, cells/µL, whole numbers | Yes | "CD4 count". CIEL 169124 "Baseline CD4 count" turned down |
| `concepts.viralLoad` | CIEL 856 "HIV viral load", Numeric, copies/mL, whole numbers, 0 and over | Yes | "HIV viral load", "viral load". CIEL 163545 "Last HIV viral load" and 163280 "Patient-reported" turned down |
| `concepts.viralLoadQualitative` | CIEL 1305 "HIV viral load, qualitative", Coded: Beyond detectable limit, Poor sample quality, Detected, Not detected | Yes, with those four answers | "viral load", "viral load detectable" |
| `concepts.viralLoadNotDetected` | CIEL 1302 "Not detected" | Yes | answer of 1305 |
| `concepts.viralLoadBeyondDetectableLimit` | CIEL 1306 "Beyond detectable limit" | Yes | answer of 1305 |
| `concepts.antiretroviralDrugs` | CIEL 1085 "Antiretroviral drugs", a set (class MedSet) of 27 drug concepts on Open Concept Lab | **No**. 11 of its 27 members are in the test backend; the set-up makes the set with those 11, and adds CIEL 165085 "Dolutegravir" as a site's own addition (see below) | "antiretroviral drugs", "current ARV regimen". CIEL 1088 "Current antiretroviral drugs used for treatment" is a question for a form, not a list of drugs |
| `concepts.returnVisitDate` | CIEL 5096 "Return visit date", Date | Yes | "return visit date" |
| `discontinuationReasons` | A list, default empty (no reason field). The set-up gives CIEL 161555 "Reason for discontinuation of program"'s own answers less one: 160034 "Died", 159492 "Transferred out", 5622 "Other", 1067 "Unknown" | 5622 and 1067 yes; **160034 and 159492 no**: the set-up adds them | "reason for exiting care", "patient outcome HIV program", "lost to follow up". CIEL 819 "Cannot afford treatment" (an answer of 161555) left out as not a reason a clinic ends HIV care for. "Lost to follow-up" in CIEL is 5240, a Boolean question, not an answer |
| `appointmentServices` | A list of appointment service ids, default empty (every service counts) | | |

**Not found in CIEL's ARV set:** CIEL 165085 "Dolutegravir", which the test backend has, is not among 1085's 27 members as read, nor is the dolutegravir/lamivudine/tenofovir combination the test backend lists under its own id. A site on current WHO first-line regimens must add its dolutegravir concepts to the set (tried: adding a member to an existing set works through REST). A physician or a CIEL maintainer should confirm whether CIEL holds a fuller ARV set.

**Nothing new is made.** Every setting is an existing CIEL concept, or the backend's own programme.

## Backend assumptions, tried

On 18 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0), with short scripts through the REST API, on a made-up patient that was voided afterwards. The concepts made in the trial (CIEL 5356, 1204 to 1207, 159599 and 1085, without their CIEL mappings) stay on that one backend; a fresh backend does not have them.

| Assumption | Result |
| --- | --- |
| The test backend has an HIV programme. | **Tried and true.** "HIV Care and Treatment", with one workflow and one state ("On Antiretrovirals Treatment"). Adding that state to an enrolment through REST was refused ("invalid patient state"); the module does not use states. |
| An enrolment can be made with a date and a location, and read back as active. | **Tried and true.** |
| The backend refuses a second active enrolment in the same programme. | **Tried and false: it accepts it**, and accepts one that overlaps a closed one. So the module refuses: "Enrol" is not offered while one is active. |
| The backend refuses an enrolment date in the future. | **Tried and true**, HTTP 400 with a message ("Enrolled date can't be in future"). |
| The backend refuses an enrolment before the patient's birth. | **Tried and false: it accepts it.** The module refuses it. |
| Discontinuing is setting `dateCompleted`; a date before enrolment or in the future is refused. | **Tried and true** for all three, each refusal HTTP 400 with words. |
| An outcome can be saved on discontinuing. | **Tried and true**, and the backend accepted it although the programme names no outcomes concept: it does not check the outcome against anything. |
| A voided enrolment is not listed. | **Tried and true**, with and without `includeAll`. |
| Observations of a concept are read newest first, and `limit=1` gives the newest. | **Tried and true.** Several concepts in one call (`concepts=a,b`) also worked. |
| A coded answer not on the question's list is refused. | **Tried and false: accepted** ("Yes" as a WHO stage). So the WHO stage is shown by the answer's own name and no rule reads it. |
| A decimal or negative viral load is refused. | **Tried and true** ("Allowed decimal" is off; low limit 0). |
| Date concepts keep a date only. | **Tried and true**: diagnosis date, ART start date and return visit date read back as `YYYY-MM-DD`. |
| A drug order can be made for a drug concept with no drug formulation. | **Tried and true**, once quantity, quantity units and refills are given (the backend requires them for outpatients). The test backend has no ARV formulations, so O3's order basket cannot order ARVs on it; the test set-up places orders through REST. |
| `status=ACTIVE` lists only active drug orders. | **Tried and true**: a discontinued order and one whose duration had run out were not listed. |
| The backend refuses two active orders for the same drug. | **Tried and false: it accepts them.** The module shows one line per drug. |
| An order can be dated in the past. | **Tried and true** only with an encounter dated on or before it ("Date activated cannot be before that of the associated encounter"). |
| Membership of the ARV set can be read, and a member added to an existing set. | **Tried and true** for both. |
| A patient's booked appointments can be read. | **Tried and true** with `POST /appointments/search` and a `startDate`. Without `startDate`: HTTP 500. `GET /appointment?patientUuid=` is not a way: HTTP 500. |
| O3's own "Programs" page shows an enrolment made by the module, and its reason. | **Not tried**: no O3 page was opened in this session. |
| The chart's side panel and left-menu entry work for this module. | **Not tried here**; tried for the Labour Care Guide (its slice and amendment 2) the same way. |

## Rules (the module's own)

1. Clinical logic is pure functions in `src/clinical/`: V1 to V6, picking the latest result, and the ARV lines. The rules table is one table in the code, each line naming the rule number above.
2. Only `src/data/` calls the backend.
3. No executed strings. Every text through translations. Synthetic data only.
4. The module never writes an observation or an order, never suggests a regimen or an action, and never hides a result because it does not fit a rule.

## Scenarios

"The patient" is a made-up patient made by each check. "Today" is the clinic's calendar day, set by the check where it matters. Results are added through the REST API before the page is opened.

1. **The entry is there.** On any patient's chart the left menu holds "HIV care"; choosing it opens the page at `.../chart/hiv-care`.
2. **Not enrolled, nothing recorded.** The heading reads "Not enrolled in HIV care" with "Enrol in HIV care"; every summary field reads its empty text (diagnosis, ART start, WHO stage, CD4 and viral load "No result yet"; ARVs "None ordered"; appointment "None booked"; due "Not worked out: not enrolled"); the history says no viral load is recorded.
3. **Enrolling.** Enrolled with today's date at the session's location: the heading reads "Enrolled since <today>", "Enrol" is gone and "Discontinue" is there, and the backend holds one active enrolment in `programUuid` with that date and location.
4. **No date in the future, none before birth.** In the enrol form, tomorrow is refused as typed and "Enrol" is off; a date the day before the patient's birth date is refused likewise; the birth date itself is accepted. Nothing is saved while one is refused.
5. **No second enrolment.** With an active enrolment, no screen offers "Enrol", and the backend still holds one active enrolment after the page has been used.
6. **Discontinuing.** An enrolment from 10 Mar 2026, discontinued today with reason "Transferred out": the heading reads "Not enrolled in HIV care", "Previously enrolled: 10 Mar 2026 to <today> · Transferred out" is shown, the past enrolments table holds that row, and the backend holds the enrolment with that `dateCompleted` and outcome. A date before 10 Mar 2026 or after today is refused as typed.
7. **The summary is read with its dates.** Diagnosis date 20 Feb 2024, ART start 12 Mar 2024, WHO stage 2 adult on 12 Mar 2024, CD4 540 on 3 Sep 2025 and 380 on 1 Mar 2025: each field shows its value and date, and CD4 shows 540 with its units.
8. **Suppressed, and the boundary.** A latest viral load of 1000 reads "Suppressed" and shows no red notice; 1001 reads "Not suppressed" and the red notice names 1001 and its date.
9. **Undetectable.** A latest coded result "Not detected", and another patient's "Beyond detectable limit", each read "Undetectable". A latest numeric 0 reads "Suppressed".
10. **A coded result with no reading.** A latest coded "Poor sample quality" is shown by that name with no reading; the latest *read* result still decides the due date, and no notice names the unread one.
11. **Due 6 months after ART start.** Enrolled, ART started 18 Jun 2026, no viral load since: due reads 18 Dec 2026 and is not overdue today (18 Dec 2026); with today 19 Dec 2026 it reads overdue and the amber notice is shown.
12. **Then 12 months after start, then every 12 months.** ART started 1 Jan 2025 with a result on 1 Jul 2025 only: due 1 Jan 2026. With results on 1 Jul 2025 and 2 Jan 2026: due 2 Jan 2027.
13. **Not suppressed brings it forward.** ART started 1 Jan 2024, results 900 on 1 Jan 2025 and 12 400 on 2 Nov 2026: due 2 Feb 2027, and both the red notice and the due date say so. A result of 12 400 dated before ART started does not bring it forward.
14. **Overdue and not suppressed together.** Enrolled, ART started 1 Jan 2024, the last result 5 000 on 1 Jan 2026, today 18 Dec 2026: due reads 1 Apr 2026, overdue, and both notices are shown.
15. **Nothing due without enrolment or ART start.** The same results with no active enrolment: due reads "Not worked out: not enrolled", no amber notice; the readings are still shown. Enrolled with no ART start date: "Not worked out: no ART start date recorded".
16. **The history.** Seven viral loads, numeric and coded: the table shows the newest five, newest first, each with date, result and reading, and says 7 results in all. A numeric and a coded result at the same time: the numeric one is "Latest"; both are in the table.
17. **Current ARVs.** Active orders for lamivudine/tenofovir disoproxil (since 5 Jan 2026), dolutegravir twice (since 5 Jan 2026 and 18 Dec 2026), aspirin, and a discontinued efavirenz: the field lists two lines, the first with its date and dolutegravir once, since 5 Jan 2026. Aspirin and efavirenz are not listed.
18. **Next appointment.** A booked appointment on 15 Jan 2027 and a return visit date of 3 Feb 2027: the field shows 15 Jan 2027 and the service. With the appointment cancelled: 3 Feb 2027, labelled as a return visit date recorded on a form. A return visit date in the past is not shown.
19. **A setting is missing.** On a site without `concepts.whoStage`, the page names that setting and offers neither "Enrol" nor any summary.
20. **A failed save loses nothing.** With the backend made to refuse, "Enrol" leaves the side panel open with its values and says the enrolment was not saved; the heading still reads "Not enrolled in HIV care".

## Interface names

What the checks may lean on. A builder that must change a name says so in its hand-back.

- **Module:** folder `hiv-care-panel`, package `@o4-modules/hiv-care-panel`, `"o4Contract": 1`.
- **Pieces** (`src/routes.json`, `extensions`): `hiv-care-panel-chart-entry` in `patient-chart-dashboard-slot`, `"meta": { "slot": "patient-chart-hiv-care-dashboard-slot", "path": "hiv-care" }`, link text "HIV care"; `hiv-care-panel-page` in `patient-chart-hiv-care-dashboard-slot`. Two workspaces in the chart's group, `hiv-care-panel-enrol` and `hiv-care-panel-discontinue`, opened with the framework's public `launchWorkspace2`.
- **Address:** `/openmrs/spa/patient/<patient's id>/chart/hiv-care`.
- **Settings:** `programUuid`; `concepts.hivDiagnosisDate`, `concepts.artStartDate`, `concepts.whoStage`, `concepts.cd4Count`, `concepts.viralLoad`, `concepts.viralLoadQualitative`, `concepts.viralLoadNotDetected`, `concepts.viralLoadBeyondDetectableLimit`, `concepts.antiretroviralDrugs`, `concepts.returnVisitDate` (no defaults); `discontinuationReasons` and `appointmentServices` (lists, default empty). Missing means an empty `programUuid` or `concepts.*`.
- **On the page.** Everything inside `[data-hiv-care]`, whose `data-state` is `loading`, `settings-missing`, `failed` or `ready`; when `ready`, `data-enrolment` is `none`, `active` or `ended`.
  - `settings-missing`: one `[data-hiv-care-missing-setting="<name>"]` per missing setting, named as above.
  - Heading: `[data-hiv-care-enrolment-tag]`; `[data-hiv-care-enrol]` ("Enrol in HIV care"); `[data-hiv-care-discontinue]`. `[data-hiv-care-notice="previouslyEnrolled"]`; `table[data-hiv-care-enrolments]` with `tr[data-hiv-care-enrolment]` carrying `data-enrolled`, `data-completed` (`YYYY-MM-DD` or empty) and `data-reason` (the concept id or empty).
  - Fields: `[data-hiv-care-field="<name>"]` for `diagnosisDate`, `artStartDate`, `whoStage`, `cd4`, `viralLoad`, `viralLoadDue`, `regimen`, `nextAppointment`. Each has `data-empty="true"` when it has nothing, else `data-value` (a number, a date `YYYY-MM-DD`, or a concept's display name) and `data-date` (`YYYY-MM-DD`, the date observed or booked). `viralLoad` has `data-reading`: `undetectable`, `suppressed`, `notSuppressed` or `unread`. `viralLoadDue` has `data-overdue` `true` or `false`, and `data-reason` `notEnrolled` or `noArtStart` when it is not worked out. `nextAppointment` has `data-source` `appointment` or `returnVisitDate`. `regimen` holds one `[data-hiv-care-arv]` per drug with `data-concept` and `data-since`.
  - Notices: `[data-hiv-care-notice="notSuppressed"]`, `[data-hiv-care-notice="overdue"]`.
  - History: `table[data-hiv-care-vl-history]`, rows `tr[data-hiv-care-vl-row]` with `data-date` (date and time, `YYYY-MM-DDTHH:MM`), `data-value`, `data-reading`; `[data-hiv-care-vl-count]` with the total in `data-value`.
  - Forms: `[data-hiv-care-enrol-form]` with `[data-hiv-care-field="dateEnrolled"]`, `[data-hiv-care-field="location"]`, save `[data-hiv-care-enrol-save]`; `[data-hiv-care-discontinue-form]` with `dateCompleted`, `reason`, save `[data-hiv-care-discontinue-save]`. A refused value: `[data-hiv-care-field-error="<name>"]` with `data-reason` `future`, `beforeBirth` or `beforeEnrolment`. A save refused by the backend: `[data-hiv-care-save-failed]`.
- **The clinical folder:** `src/clinical/viral-load.ts` exports `VL_RULES` (the table above, by rule number), `readViralLoad(result, settings)`, `latestResult(results)`, `nextViralLoadDue({ enrolled, artStartDate, results })` giving `{ due }` or `{ reason }`, `isOverdue(due, today)`; `src/clinical/regimen.ts` exports `currentArvs(activeOrders, arvConceptIds)`. Dates are `YYYY-MM-DD` strings on the clinic's calendar; nothing reads the clock inside.

## The test set-up

`test-backend/hiv-care-panel/set-up.mjs`, outside the module's folder for the reason Labour Care's is (the contract's rule on backend calls reads every file in a module's folder). Through the REST API, looking first and leaving alone what is there (a second `POST` of a concept fails with HTTP 500, as Labour Care found):

- Adds under their CIEL ids, with CIEL's name, datatype and class and a SAME-AS mapping to the CIEL number: 159599; 1204 to 1207 and 1220 to 1223; 5356 with answers 1204 to 1207, 1220 to 1223 and 1067; 160034; 159492; 1085 as a set of the 11 CIEL members the test backend has (1652, 75628, 71647, 103166, 75523, 161364, 630, 161361, 80586, 70056, 165606) plus 165085 "Dolutegravir", the site's own addition, which the file says.
- Adds no programme, patient, order or observation.
- `test-backend/hiv-care-panel/site-settings.json` names every setting: the programme above, the concept ids above, `discontinuationReasons` [160034, 159492, 5622, 1067], `appointmentServices` [].
- Checks make their own patients, results, encounters (dated on or before any past order) and orders (with quantity, quantity units CIEL 1513 "Tablet" and refills 0), and book appointments in the test backend's "General Medicine service".

## Not in this version

Regimen history, line, switches and reasons; regimen entry (both implementers have it; it needs a form the test backend's dictionary does not hold). CD4 percentage and CD4 history. Other programmes (TB, PMTCT, maternal and child). The printable summary. Any machine-learning risk score. Editing or deleting an enrolment. The programme's workflow states. Adherence, TB screening, treatment supporter and vitals. A clinic list of patients overdue. Anything on the patient summary page.

## What I do not know

- **Whether the WHO thresholds are read right.** V1 and V2 come from WHO's publication pages and summaries of the 2021 guidelines and 2023 brief, not the full text. A country's own guideline may differ (an earlier first test, a 3-month repeat for any detectable result, a lower threshold such as 200 or 50 copies/mL). **A physician should look at V1, V2 and the 9-month reading of V2b first.**
- **Whether "Started ART" should fall back to the first ARV order** when no date is recorded. This version does not: a site whose forms do not record CIEL 159599 sees "No result yet" and no due date.
- **Whether CIEL's ARV set is complete.** It lacked dolutegravir as read.
- **What O3's "Programs" page does** with an enrolment the module makes and its outcome. Not tried.
- **Whether a site without the appointments module** gets a clean "None booked". The data folder should treat a missing endpoint as no appointments; not tried, as the test backend has the module.
- **Time zones.** Enrolment dates are sent at the start of the clinic's day; a clinic far from the server's zone may see a different date read back. Not tried here; Labour Care found the backend keeps a date as written.

## Notes for `docs/backend-friction.md`

- The backend accepts a second active enrolment in one programme, an enrolment before birth, an outcome unrelated to the programme, and duplicate active orders for one drug. The module has to guard each.
- One page is about eight calls: enrolments, several observation reads, the ARV set, active orders, appointments.
- "Due" and "not suppressed" are worked out in the browser; a clinic list of overdue patients would have to repeat this for every patient. This is logic the backend could own, as both implementers' backend modules do.
- Appointments are searched with a `POST` and need a start date.

## Clinical choices made for the demonstration

All of these are the spec's own (rules V1 to V6 above), collected here. **None of them is verified by the project owner**; the sources were read through WHO's publication pages and summaries, not the full guidelines. Built as specified; no further clinical choice was made by the builder.

| Choice | Source | Status |
| --- | --- | --- |
| Over 1000 copies/mL reads "Not suppressed"; 1000 or less "Suppressed"; 0 is never "undetectable" (V1a, V1b) | WHO-2023 policy brief; WHO-2021 (1000 copies/mL for treatment failure) | not verified by the project owner |
| The site's "not detected" and "beyond detectable limit" read "Undetectable"; any other coded result has no reading and does not count for the due date (V1c, V1d) | WHO-2023; the module's own | not verified by the project owner |
| A viral load is due 6 months after ART start; then 12 months after ART start if only the "6-month" test (before 9 months on ART) exists; otherwise 12 months after the latest (V2a to V2c) | WHO-2021 routine monitoring; the 9-month cut is the module's reading | not verified by the project owner |
| A latest result on or after ART start that is not suppressed brings the next one to 3 months after it (V2d) | WHO-2021 enhanced adherence algorithm | not verified by the project owner |
| Overdue only after the due date; calendar months, clamped to month end; no due date unless enrolled with an ART start date; latest by date and time, numeric first on a tie (V3 to V6) | the module's own | not verified by the project owner |

Reading choices made while building, none clinical:

- The red notice follows the latest result that reads (V1d leaves an unread coded result out), whatever its date; the due date it names is given only when one can be worked out.
- The "Latest" tag in the history marks the latest result by V5, an unread coded one included.
- When the site's reason list is empty the discontinue form has no reason field; a reason is optional when the list is not.

## What production would need

Nothing is mocked in this version: every value is read from the standard REST API (programme enrolments, observations, drug orders, appointments). What a real Kenyan site would add, as both implementers' panels have it, comes from a backend module of the implementer's own and is not in this version: regimen history, line, switches and reasons; CD4 percentage and history; other programmes; the printable summary; a clinic list of patients overdue for a viral load (it would need the due-date rules run in the backend for every patient). A real site also supplies its own dictionary for the settings, and its own ARV set (the test set-up's set is partial and adds dolutegravir).

## Checks set aside

Built against the checks at `d1763cc`, unedited. Run against the built module on the Docker backend: the pure tests 37 of 37, the browser scenarios 19 of 20.

- **Scenario 17 (Current ARVs): the check's own set-up fails on this backend, before it opens the page.** It places two active dolutegravir orders in one encounter (`4-history-arvs-appointments.scenario.ts`, the order dated 2026-12-18); the backend answers HTTP 500 "Order.cannot.have.more.than.one". The spec's trial found duplicate active orders accepted; on this run the same encounter is refused. The check cannot say whether the page lists dolutegravir once. The one-line-per-drug rule is covered by the pure tests (`regimen.test.mts`, and the module's own `hiv-care.test.ts`); the page was not run against duplicate active orders. Not a module fault as far as known; not reported as green.
- The checks fixed shapes the spec leaves open (results as `{ obsDatetime, value }`, orders as `{ uuid, concept, dateActivated }`, `currentArvs` giving `{ concept, since }`); the module's pure functions were changed to take them. No check was edited.
