# Spec: Oncology status

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 19 Dec 2026 for contract 1 with amendment 1. Nothing is built. A builder builds from it without waiting for approval; the project owner judges the running app afterwards.

## Purpose

A clinician seeing a patient in an oncology programme needs, on one page, where the patient stands: the cancer diagnosis and its stage, whether the treatment aims to cure or to palliate, the current treatment plan and how far through it the patient is (cycle n of N, the date of the last cycle, when the next is due and whether it is late), the latest performance status, and whether the patient is on treatment, in follow-up, in palliative care, lost to follow-up or has died. A nurse booking the next cycle, and a programme officer looking for patients who have stopped coming, need the same page.

This module is one page in the patient chart, "Oncology status", for a patient enrolled in the site's oncology programme. Four actions, each in the chart's side panel: set the diagnosis; set the treatment plan; record a cycle as given or deferred (with a reason); change the status. The cycle count, the due date, overdue and lost to follow-up are worked out by stated rules; nothing is typed in for them.

## What it is modelled on

Two packages, read on 19 Dec 2026 for what they give the user; nothing was copied.

- **PIH's oncology patient status app** for OpenMRS 3: `packages/esm-oncology-patient-status-app` in the public repository `PIH/openmrs-esm-pihemr`, the same code as `@pih/esm-oncology-patient-status-app` 1.1.0 on the npm registry.
  - It is one read-only card, "Patient status", in the patient chart, with four tiles: **Diagnosis**, **Stage**, **Treatment plan** and **Next visit date**.
  - The diagnosis is the patient's current state in the "diagnosis" workflow of the enrolment in the programme named "Oncology Program". The stage and the plan are the latest observation of one concept each. The next visit date is chosen from several date concepts read through FHIR.
  - It records nothing and works nothing out but the choice of the next visit date. A tile with nothing shows "—".
  - PIH's own dictionary (on Open Concept Lab) has a programme "Oncology program" (PIH 11580) with two workflows: "Oncology program status" (Confirmed, Active therapy, Waiting for test results, Active surveillance) and "Oncology treatment status" (Curative treatment, Palliative treatment).
- **KenyaEMR's oncology app**, `@kenyaemr/esm-oncology-app` 5.4.11 on the npm registry (the only `@kenyaemr` package found with "oncology" in its name).
  - A patient chart dashboard, "Oncology", with tabs: clinical history and examination (each with an ECOG grade shown as a tag), diagnosis and staging (with T, N and M categories and stage groups), tests and procedures, treatment plan, care team, management plan, pre-authorisations, and "Submit to HIE".
  - The treatment plan is a regimen from a library of treatment courses: a treatment type (surgery, chemotherapy, radiotherapy, hormonal and others), an intent (curative or palliative), the number of cycles, the interval between cycles in days, the first and final cycle dates and each drug with its dose by body surface area. Each cycle is started from a modal and its doses recorded in a side panel. A regimen can be paused, resumed, completed or revoked.
  - It reads and writes FHIR episodes of care, care plans and request groups through a national cancer programme's mediator and health information exchange (`/ws/rest/v1/oncology/...`), a backend the Docker test backend does not have.

What O4's module keeps: PIH's single page of where the patient stands, with the programme enrolment as the way in; KenyaEMR's intent (curative or palliative), number of cycles and interval in days, and the ECOG grade. What it adds: the cycle count, the last and next cycle, overdue and lost to follow-up worked out by stated rules; a status (on treatment, in follow-up, in palliative care, lost to follow-up, died) kept as the programme's own workflow state; and the four side-panel forms. What it leaves out is under "What it leaves out": no regimen library, no drugs or doses, no TNM.

## Where it lives

- **An entry "Oncology status" in the patient chart's left menu,** opening the page in the chart's main area: a piece in `patient-chart-dashboard-slot` made with `createDashboard`, path `oncology-status`, shown for every patient. The Labour Care Guide's pattern.
- **Each form opens in the chart's own side panel** (O3's workspace), as the medication administration record and the mental health follow-up do: a half-filled form survives moving around the chart, and the chart warns before it is thrown away.

## What the user sees and does

Mockups 1 to 11, drawn from [mockups/mockups.html](mockups/mockups.html). Every person, plan, date and note is made up and belongs to no one; "today" in them is Friday 18 Dec 2026.

| Screen or state | Picture |
| --- | --- |
| 1. On treatment, mid-course | [mockups/1-on-treatment.png](mockups/1-on-treatment.png) |
| 2. A cycle overdue | [mockups/2-cycle-overdue.png](mockups/2-cycle-overdue.png) |
| 3. Lost to follow-up, worked out | [mockups/3-lost-worked-out.png](mockups/3-lost-worked-out.png) |
| 4. Setting the diagnosis | [mockups/4-diagnosis-form.png](mockups/4-diagnosis-form.png) |
| 5. Setting a new plan | [mockups/5-plan-form.png](mockups/5-plan-form.png) |
| 6. Recording a cycle given | [mockups/6-cycle-given.png](mockups/6-cycle-given.png) |
| 7. Recording a cycle deferred: two answers refused | [mockups/7-cycle-deferred-refused.png](mockups/7-cycle-deferred-refused.png) |
| 8. Changing the status to Died | [mockups/8-status-died.png](mockups/8-status-died.png) |
| 9. Died: the programme completed | [mockups/9-died-completed.png](mockups/9-died-completed.png) |
| 10. Not in the oncology programme | [mockups/10-not-in-programme.png](mockups/10-not-in-programme.png) |
| 11. A setting is missing | [mockups/11-settings-missing.png](mockups/11-settings-missing.png) |

1. **Not in the programme** (mockup 10): "This patient is not in the oncology programme. Enrol them from the chart's Programmes to use this page." Nothing else is shown or offered (rule E1).
2. **The page** (mockup 1) has four cards. Dates are shown as "1 Oct 2026"; a due date with its weekday.
   - **Status**: the status in large type (rules S1 to S5) and "since <date>"; under it "Oncology programme, enrolled <date>". A status worked out (lost to follow-up by L1 or L2) is red, tagged "Worked out, not recorded", with the reason ("Cycle 3 was due 5 Nov 2026, 43 days ago (more than 28)." or "No visit since 10 Jun 2026, 191 days ago (more than 180).") and the recorded status under it ("Recorded: On treatment since 1 Oct 2026", or "Recorded: none"). With no status: "Status not recorded". Action: **Change status**.
   - **Diagnosis**: the diagnosis's name, "Stage I" to "Stage IV" or "Stage not recorded", "diagnosed <date>" or "date of diagnosis not recorded", and the stage note in quotes when there is one (rules D1 to D3). With none: "Diagnosis not recorded". Action: **Set diagnosis**.
   - **Treatment**: the plan, "<name> · Curative|Palliative · <N> cycles, every <L> days · from <date>"; then "Cycle n of N" and "last cycle <date>" (rules T1 to T5); then the next cycle (T6 to T8): "Cycle n+1 due <weekday date>" tagged "Not yet due · in <d> days", "Due", or, red, "Overdue · <d> days"; "Cycle 1 not yet given" when no cycle is given and none deferred; "All N cycles given" when the plan is complete. A deferral after the last cycle given adds "Deferred on <date>: <reason>". Under it, a table of the plan's cycle records, oldest first: cycle number (a dash for a deferral), date, Given or Deferred, the reason, new date and note, the ECOG grade recorded with it, and who recorded it. With no plan: "No treatment plan". Actions: **Record a cycle** and **Set plan**.
   - **Performance status**: "ECOG <grade>", its date and "<d> days ago", and the grade's words (rule P1). With none: "Performance status not recorded".
3. **Under the cards** the sentence: "A cycle is due on its due date and overdue more than 3 days after it. A patient on treatment counts as lost to follow-up when a cycle is more than 28 days overdue; any patient, when there has been no visit of any kind for more than 180 days. The stage is the overall stage only." The numbers come from the tables of T7, L1 and L2.
4. **A completed programme** (mockup 9): everything is shown, with "Oncology programme completed on <date>. Nothing can be recorded on this page." No action is offered (rule F1).
5. **Set diagnosis** (mockup 4): *Diagnosis* (required, from the site's list), *Date of diagnosis* (required), *Stage* (optional: I, II, III, IV), *Stage note* (optional). It saves a new diagnosis record; the old one stays in the record but is no longer shown (D1).
6. **Set plan** (mockup 5): *Plan name* (required), *Treatment intent* (required: Curative or Palliative), *Number of cycles* (required), *Cycle length in days* (required), *Start date* (required, starts as today). With a plan already current, the panel first says "This replaces <name> (<n> of <N> cycles given). Cycles are counted again from 1 under the new plan." It says plainly that no drug or dose is recorded.
7. **Record a cycle** (mockups 6 and 7) first repeats "Cycle n+1 of N · <plan>" and the due date and its state. Then *Outcome* (required: Given or Deferred), *Date* (required, starts as today), *ECOG performance status* (optional, grades 0 to 4 with their words). For Deferred: *Reason* (required, from the site's list) and *New date for the cycle* (required). *Note*: required when the reason is "Other", optional otherwise.
8. **Change status** (mockup 8) first repeats the recorded status and its date. *New status* (required; the four statuses that are not the recorded one), *Date* (required, starts as today; labelled "Date of death" for Died). For Died the panel says: "Died completes the patient's oncology programme. It does not mark the patient deceased in the record: use 'Mark patient deceased' in the patient banner's actions for that."
9. **In every form**, Save is off while an answer is missing or refused, and the panel names which and why (F3 to F6). Save closes the panel and the page reads everything again. The three forms that save an encounter show "Recorded by <the logged-in user's name>"; when the user has no provider record they say "Your user has no provider record, so nothing can be recorded." and Save is off. Change status does not need a provider (a programme state has none).
10. **A setting missing** (mockup 11): the Labour Care Guide's missing-settings page, reused. It names each missing setting; nothing is read and nothing offered.
11. **A failed read or save** says so in one line, keeps a half-filled form as it was, and shows nothing it has not read back from the backend.

**Nothing on any screen is mocked.** Everything is read from and saved in the standard backend: the programme, its enrolment and workflow states, encounters with observations, the person's death. The page carries no mocked-data band. The test backend has no oncology programme or oncology concepts; the test set-up adds them as any site would (below).

## The clinical rules

**Not verified by the project owner.** See "Clinical choices made for the demonstration" for the sources and what was chosen where they leave room.

Days are `YYYY-MM-DD` and times `YYYY-MM-DDTHH:MM`, on the clinic's clock. "Today" (and "now", where a time is needed) is handed in; nothing inside reads the clock. "Days between" two days counts calendar days: from 5 Nov to 18 Dec is 43.

### The enrolment (`src/clinical/enrolment.ts`)

| # | Rule |
| --- | --- |
| E1 | The patient's enrolments in the programme `programUuid` are handed in (the backend lists no voided enrolment: tried). With none, the page says the patient is not in the oncology programme and shows and offers nothing else. |
| E2 | The enrolment used is the one with the latest date enrolled; on the same date, the later in the list. The others are not shown. (The backend accepts a second enrolment in the same programme while one is open: tried.) |
| E3 | It is **active** when it has no date completed, or a date completed after today. Otherwise it is **completed** on that date: everything is shown, with "Oncology programme completed on <date>", and nothing is offered (F1). |
| E4 | The diagnosis, plan, cycle and ECOG records are the patient's own, read whatever their dates; they are not limited to the enrolment's dates. |

### The status (`src/clinical/status.ts`)

| # | Rule |
| --- | --- |
| S1 | Each state of the enrolment is one of five statuses by its state id: `states.onTreatment` **On treatment**, `states.followUp` **In follow-up**, `states.palliativeCare` **Palliative care**, `states.lostToFollowUp` **Lost to follow-up**, `states.died` **Died**. A state that is none of them is counted as no state. |
| S2 | The **recorded status** is the state with the latest start date that is not after today; on the same start date, the one with no end date, then the one with the later end date, then the later in the list. A state starting after today is not counted (the backend accepts one: tried). With none: no recorded status. |
| S3 | **Died** when the person is marked dead in the record, since the person's death date (with none, the recorded Died state's start, else no date); or when the recorded status is Died, since its start. |
| S4 | Otherwise **Lost to follow-up, worked out**, when the recorded status is On treatment, In follow-up, Palliative care or none, and L1 or L2 holds (L1 first). It is shown with the rule's reason and the recorded status. It is never saved by the page; Change status records it. |
| S5 | Otherwise the recorded status, since its start date; with none, **Status not recorded**. |

### Lost to follow-up (`LOST_TO_FOLLOW_UP` in `src/clinical/status.ts`)

| # | Days | Rule |
| --- | --- | --- |
| L1 | 28 | The recorded status is On treatment or none, the next cycle has a due date (T6), and today is more than 28 days after it: lost on the 29th day. |
| L2 | 180 | Today is more than 180 days after the **last contact**: the latest encounter of any type the patient has (read with R4); with none, the enrolment's date enrolled. |

### The diagnosis (`src/clinical/treatment.ts`)

| # | Rule |
| --- | --- |
| D1 | A **diagnosis record** is an encounter of `encounterTypeUuid` with an observation of `concepts.diagnosis`. The current diagnosis is the record with the latest time; at the same time, the later in the list. Older ones are not shown. |
| D2 | It shows the answer's name, whether or not it is on the site's list `diagnoses`; the date of diagnosis (`concepts.diagnosisDate`) or "date of diagnosis not recorded"; the stage, when the record's `concepts.stage` answer is `concepts.stageI`, `stageII`, `stageIII` or `stageIV`, else "Stage not recorded"; the stage note (`concepts.note`) when present. |
| D3 | With no diagnosis record: "Diagnosis not recorded". |

### The plan and its cycles (`src/clinical/treatment.ts`)

| # | Rule |
| --- | --- |
| T1 | A **plan record** is an encounter of `encounterTypeUuid` with an observation of `concepts.planName`. It is **complete** when it also has an intent (`concepts.intent` answered `concepts.curative` or `concepts.palliative`), a number of cycles (`concepts.plannedCycles`, a whole number, 1 or more) and a cycle length (`concepts.cycleLength`, a whole number of days, 1 or more). An incomplete plan record is ignored. The **current plan** is the complete one with the latest time; at the same time, the later in the list. Its **day** is the day of its time. With none: "No treatment plan", and no cycle is shown. |
| T2 | A **cycle record** is an encounter of `encounterTypeUuid` with an observation of `concepts.cycleGiven`: answered `concepts.yes` it is a cycle **given**, `concepts.no` a cycle **deferred**. Any other answer: the record is ignored. Its day is the day of its time. |
| T3 | The cycles of the current plan are the cycle records on or after its day. Earlier ones belong to earlier plans and are not shown or counted. |
| T4 | The given cycles are numbered 1, 2, … in order of time (at the same time, list order). **n** is their number and **N** the plan's number of cycles: "Cycle n of N". When n is more than N: "Cycle n of N (more than planned)". With n = 0: "No cycle given yet". |
| T5 | The **last cycle** is the day of the last given cycle; none when n = 0. |
| T6 | While n < N there is a **next cycle**, number n + 1. Its due date: the new date (`concepts.newDate`) of the latest deferral later than the last given cycle (or of the latest deferral, when n = 0), shown with "Deferred on <day>: <reason>"; otherwise, when n ≥ 1, the last cycle's day plus the cycle length in days; otherwise none ("Cycle 1 not yet given"). A deferral with no new date counts as no deferral for the due date and is still listed. When n ≥ N: "All N cycles given" and no next cycle. |
| T7 | The state of a due date, by `GRACE_DAYS` (3): **not yet due** when today is before it; **due** from it to 3 days after it, both included; **overdue** when today is more than 3 days after it, with the days late (today minus the due date). |
| T8 | The next cycle and its state are shown only while the recorded status is On treatment or none and the status shown (S3 to S5) is not Died. |

### Performance status (`src/clinical/performance.ts`)

| # | Rule |
| --- | --- |
| P1 | `ECOG_GRADES`, the grade's words: **0** Fully active, able to carry on all pre-disease performance without restriction. **1** Restricted in physically strenuous activity but ambulatory and able to carry out work of a light or sedentary nature. **2** Ambulatory and capable of all self-care but unable to carry out any work activities; up and about more than 50% of waking hours. **3** Capable of only limited self-care; confined to bed or chair more than 50% of waking hours. **4** Completely disabled; cannot carry on any self-care; totally confined to bed or chair. **5** Dead. |
| P2 | The **latest performance status** is the patient's observation of `concepts.ecog`, from any encounter of any type, with the latest observation time (at the same time, the later in the list) among those whose value is a whole number from 0 to 5. Any other value is ignored. With none: "Performance status not recorded". |
| P3 | It is shown with its day and the days since it. No age makes it "out of date". |

### The forms (`src/clinical/forms.ts`)

| # | Rule |
| --- | --- |
| F1 | **What is offered.** Nothing when the enrolment is completed (E3) or there is none (E1). Otherwise **Change status** always; **Set diagnosis** and **Set plan** unless the status shown is Died; **Record a cycle** when, besides, there is a current plan, n < N, and the recorded status is On treatment or none. |
| F2 | **The time saved.** A form's date that is today is saved as now, to the minute; a day before today as 12:00 on that day. Set diagnosis has no such date and is saved at now. |
| F3 | **Set diagnosis**, refused (field, reason): diagnosis missing (`diagnosis`, `required`); date of diagnosis missing (`diagnosed`, `required`) or after today (`diagnosed`, `future`); stage note longer than 255 characters (`note`, `tooLong`). Stage and note are optional. |
| F4 | **Set plan**, refused: name missing or blank after trimming (`name`, `required`), longer than 100 characters (`name`, `tooLong`); intent missing (`intent`, `required`); number of cycles missing (`cycles`, `required`) or not a whole number from 1 to 30 (`cycles`, `range`); cycle length missing (`length`, `required`) or not a whole number from 7 to 90 (`length`, `range`); start date missing (`date`, `required`), after today (`date`, `future`), or before the current plan's day (`date`, `beforeCurrent`). |
| F5 | **Record a cycle**, refused: outcome missing (`outcome`, `required`); date missing (`date`, `required`), after today (`date`, `future`), before the plan's day (`date`, `beforePlan`); for Given, on or before the last cycle's day, and for Deferred, before it (`date`, `beforeLast`). For Deferred: reason missing (`reason`, `required`); new date missing (`newDate`, `required`) or not after the record's date (`newDate`, `notAfter`). Note missing when the reason is `concepts.otherReason` (`note`, `required`); longer than 255 characters (`note`, `tooLong`). ECOG is optional and offered only as the grades 0 to 4. |
| F6 | **Change status**, refused: status missing (`status`, `required`); date missing (`date`, `required`), after today (`date`, `future`), or before the recorded status's start date (`date`, `beforeCurrent`; the backend refuses it too: tried). The recorded status is not offered (the backend refuses a change to the same state: tried). The same day as the recorded status's start is accepted (tried). |

## Clinical choices made for the demonstration

Made by the spec's author so the builder need not stop for them. **Each is not verified by the project owner.** They were read from the publications' abstracts and summaries and the packages as published; not checked line by line against the full texts. That is the first thing an oncologist should check.

Sources:
- **[Oken-1982]** Oken MM, Creech RH, Tormey DC, et al. Toxicity and response criteria of the Eastern Cooperative Oncology Group. Am J Clin Oncol. 1982;5(6):649–655.
- **[AJCC-8]** Amin MB, Edge SB, Greene FL, et al., eds. AJCC Cancer Staging Manual. 8th ed. Springer; 2017.
- **[SIOP-PODC-2011]** Mostert S, Arora RS, Arreola M, et al. Abandonment of treatment for childhood cancer: position statement of a SIOP PODC Working Group. Lancet Oncol. 2011;12(8):719–720.
- **[PIH]**, **[KenyaEMR]** The two packages, as read above.

| # | Choice | Source |
| --- | --- | --- |
| C1 | **The stage is the overall stage group only: I, II, III or IV, optional, with a free-text note** (D2). No T, N or M, no sub-groups (IIB, IIIA…), no stage 0, no staging system named; the note holds anything finer. | AJCC-8's stage groups, cut to their four main numbers. KenyaEMR records T, N and M and a stage group; PIH shows one stage value. Cutting to I to IV is the module's own, for the smallest core. A haematological cancer staged otherwise (or not at all) is "Stage not recorded" with a note. |
| C2 | **The performance scale is ECOG** (P1), grades 0 to 5, with Oken-1982's words; recorded with a cycle, grades 0 to 4 only (5 is death). Karnofsky and Lansky are not offered. | Oken-1982. KenyaEMR records ECOG at each examination. Lansky (for children under 16) is left out: see "What I do not know". |
| C3 | **The treatment intent is Curative or Palliative**, set with the plan. | KenyaEMR offers exactly these two; PIH's dictionary has them as the "Oncology treatment status" workflow. CIEL's "Radical treatment intent" (160847) is the curative answer, as PIH maps its "Curative treatment" to it. |
| C4 | **The next cycle is due one cycle length after the last cycle given** (T6), counted from the day it was given, not from the day it was planned; a deferral sets its own new date. Before cycle 1, no due date is worked out. | The module's own. KenyaEMR's plans hold the interval in days and the first and final cycle dates; counting from the cycle actually given is the usual way a delay carries forward. Not working out a date for cycle 1 avoids guessing when treatment will start. |
| C5 | **A cycle is overdue more than 3 days after its due date** (T7). | The module's own. Treatment protocols commonly allow a few days either side of the planned day 1 of a cycle; 3 was not taken from a source. |
| C6 | **"Lost to follow-up" in days** (L1, L2): a patient on treatment whose next cycle is more than **28 days** overdue; any patient (on treatment, in follow-up, in palliative care, or with no status) with no encounter of any kind for more than **180 days**. | L1 follows SIOP-PODC-2011's definition of abandonment of treatment: failure to start or complete curative treatment, with an interruption of 4 weeks or more; it is applied here to adults and to palliative treatment too, which the source does not cover. L2 is the module's own: follow-up visits after cancer treatment are often every 3 to 6 months, so 180 days without any visit means at least one missed. |
| C7 | **The status is one of five: On treatment, In follow-up, Palliative care, Lost to follow-up, Died,** kept as the state of a workflow of the programme enrolment, so that O3's programme pages see it. Died completes the enrolment. "Lost to follow-up" is also worked out (S4) without being saved. | The five named in the request for this spec; PIH keeps oncology status as workflow states. In follow-up uses CIEL's "Treatment complete" (160035); Palliative care (meaning no anti-cancer treatment, care for symptoms) has no CIEL state and is a new concept. |
| C8 | **The reasons for deferring a cycle** offered on the test backend: Neutropaenia, Thrombocytopaenia, Medications unavailable, Refusal of treatment by patient, Other. | A short list in CIEL's words, the module's own. KenyaEMR has no deferral; it pauses a whole regimen. |
| C9 | **No regimen library, drugs or doses.** A plan is a name, an intent, a number of cycles (1 to 30) and a cycle length (7 to 90 days). A new plan replaces the old one and the count starts again at 1. | The request for this spec. The ranges are the module's own: weekly to three-monthly cycles. |
| C10 | **The diagnosis is one answer from the site's list**, with a date; a site lists its cancers. The test backend's list: cervix, breast, Kaposi sarcoma of skin, Burkitt's lymphoma, prostate, Hodgkin's disease. | The module's own; the cancers are common in the settings PIH's and KenyaEMR's apps serve. No ICD-O morphology or topography. |

## What is read and what is saved

All through the OpenMRS REST API, by files in `src/data/` only.

**Read,** when the page opens and after each save. Each request below is the exact one tried (see "Backend assumptions, tried"):

- **R1** `GET /programenrollment?patient=<id>&v=custom:(uuid,program:(uuid),dateEnrolled,dateCompleted,voided,states:(uuid,startDate,endDate,voided,state:(uuid,concept:(uuid))))`. The data folder keeps the enrolments in `programUuid` and their states that are not voided.
- **R2** `GET /encounter?patient=<id>&encounterType=<encounterTypeUuid>&v=custom:(uuid,encounterDatetime,encounterProviders:(provider:(person:(personName:(display)))),obs:(uuid,concept:(uuid),value,voided))`, page after page. **Not `preferredName`:** for a provider whose person is also a patient, `person:(preferredName:(display))` fails with HTTP 400, and `person:(display)` starts with the patient's identifier (tried).
- **R3** `GET /obs?patient=<id>&concept=<concepts.ecog>&v=custom:(uuid,obsDatetime,value)`, page after page.
- **R4** `GET /encounter?patient=<id>&order=desc&limit=1&v=custom:(uuid,encounterDatetime)`: the last contact (L2).
- **R5** `GET /patient/<id>?v=custom:(uuid,person:(dead,deathDate))`.
- **R6** `GET /concept/<id>?v=custom:(uuid,display)` for each id in `diagnoses` and `deferralReasons`, for the names in the lists.
- The logged-in user's name and provider, and the session's location, from the framework's session.

The data folder hands the clinical functions plain values (see the interface): each enrolment with its states turned into statuses (S1); each encounter of R2 turned into a diagnosis record, a plan record or a cycle record by the observation it holds (D1, T1, T2), answers turned into the module's own words by the settings (a coded value is read as `value.uuid`); each ECOG observation of R3; the last contact's day; whether the person is dead and the death day. An encounter with observations of more than one kind is handed in as each kind. Voided observations are not listed inside an encounter (tried).

**Saved,** by Save in the side panel:

- **Set diagnosis, Set plan, Record a cycle:** one encounter of `encounterTypeUuid` each (W1). Its `encounterDatetime` is the time of F2; its location the session's location; the logged-in user's provider under `encounterRoleUuid`. No visit and no form. Its observations, each with `obsDatetime` equal to the encounter's:
  - diagnosis: `concepts.diagnosis` (the chosen answer), `concepts.diagnosisDate` (a date), `concepts.stage` (the stage's concept, when chosen), `concepts.note` (when written);
  - plan: `concepts.planName` (text, trimmed), `concepts.intent` (`concepts.curative` or `concepts.palliative`), `concepts.plannedCycles` and `concepts.cycleLength` (numbers);
  - cycle: `concepts.cycleGiven` (`concepts.yes` for Given, `concepts.no` for Deferred), `concepts.deferralReason` and `concepts.newDate` (a date) for Deferred, `concepts.ecog` (a number) when chosen, `concepts.note` when written.
- **Change status:** `POST /programenrollment/<enrolment id>` with `{ "states": [{ "state": "<the status's state id>", "startDate": "YYYY-MM-DD" }] }` (W2). The backend ends the previous state on that date and, for Died, completes the enrolment on it (tried).

Nothing else is written: no change to the person (Died does not mark the person dead), no order, no visit, no condition. An observation is never changed or voided; a new record replaces an old one by being later (D1, T1).

### Settings

O3's settings system, under `@o4-modules/oncology-status`. Labour Care's shape. A site that has not set one marked "required" sees the missing-settings page with its name.

| Setting | What | Default |
| --- | --- | --- |
| `programUuid` | The oncology programme | none; required |
| `states.onTreatment`, `states.followUp`, `states.palliativeCare`, `states.lostToFollowUp`, `states.died` | The ids of the programme workflow's states for the five statuses | none; required |
| `encounterTypeUuid` | The encounter type of a diagnosis, plan or cycle record | none; required |
| `encounterRoleUuid` | The role of the person recording | `a0b03050-c99b-11e0-9572-0800200c9a66`, the role "Unknown" every OpenMRS ships with |
| `diagnoses` | The answers offered as diagnoses, a list of concept ids | none; required, at least one |
| `deferralReasons` | The answers offered as reasons for deferring a cycle, a list of concept ids | none; required, at least one |
| `concepts.<name>` | One for each concept below | none; required |

### The concept for every setting

Searched on 19 Dec 2026 in this order: the Docker test backend (by CIEL mapping, `GET /concept?source=CIEL&code=<n>`, and by name); CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, candidates read with their answers and mappings); Open Concept Lab across every source (`GET /concepts/?q=<words>`) for what CIEL lacks. "CIEL n": its id in an OpenMRS dictionary is n padded with "A"s to 36 characters. "No" in the test backend means not found by id or by CIEL mapping.

| Setting | Uses | In the test backend? | Searched with; turned down |
| --- | --- | --- | --- |
| `programUuid` | A new programme "Oncology programme", id `74982b69-eb10-4bc0-9904-47710cb0cba5`, whose concept is a new concept "Oncology programme" (N/A, Program), id `4fe5dab8-edcf-4052-980d-f2c76b0866e4` | **No**: the set-up adds both | CIEL: "oncology program", "cancer program": none (only other programmes: HIV, PrEP, MDR-TB…). Across Open Concept Lab: PIH 11580 "Oncology program", in PIH's own dictionary, not a standard one; not mapped |
| The workflow | Its concept CIEL 163105 "General treatment status" (Coded, Finding), id `c9560635-c4d7-44b5-a56d-7002de3bcc92` for the workflow | **No**: the set-up adds the concept and the workflow | CIEL: "treatment status", "patient outcome". 163105's own answers include Lost to followup and Deceased. CIEL 160433 "Patient outcome status" turned down: its answers are discharge outcomes. PIH 11585 and MSF 8147 "Oncology treatment status" hold the intent, not the status |
| `states.onTreatment` | State id `ab8a0c17-b027-439a-9799-4b38891d320f`, concept CIEL 160037 "Still on treatment" (State); initial | **No**: the set-up adds them | "on treatment", "treatment ongoing", "receiving treatment". CIEL 1662 "On treatment for disease" turned down: a Boolean finding. PIH 11582 "Active therapy": not standard |
| `states.followUp` | State id `8fe5b552-5855-4647-b208-084db9b5b747`, concept CIEL 160035 "Treatment complete" (State) | **No** | "follow-up", "follow-up status", "remission". CIEL 167274 "Follow-up required" and 160523 "Follow-up visit, regular" turned down: a finding and a visit. 163051 "In remission" turned down: a disease state, not a care status |
| `states.palliativeCare` | State id `f1852036-5b7a-4b8e-957a-a654f4aa1c17`, a new concept "Palliative care only" (N/A, State), id `c211572f-e4d7-4a3b-9cff-dbc0ac9004be` | **No** | "palliative care", "best supportive care", "comfort care". CIEL 160849 "Palliative treatment intent" is the intent (C3), not a status; 164955 "Consultation for palliative care" is a procedure; 166938 "Patient referred to palliative care" a question |
| `states.lostToFollowUp` | State id `5ebcdb32-9751-4a5a-8ed4-d217c940594c`, concept CIEL 5240 "Lost to followup" | **No** (the PMTCT programme's state "Lost to follow-up" uses a concept of its own, mapped to "SNOMED MVP: LTFU") | "lost to follow-up". 5240 is a Boolean question in CIEL, used as an answer by CIEL's own 163105 and 160433 |
| `states.died` | State id `2c9c24e4-87e4-48c0-b9a2-819d729cddd3`, concept CIEL 160034 "Died" (State); terminal | **No** | CIEL 159 "Deceased" (in the backend) turned down: a diagnosis, where 160034 is a State |
| `encounterTypeUuid` | "Oncology", `50b86211-6e66-4911-934b-438af7b3ab03`, made up for this module | **No**: the set-up adds it | `GET /encountertype`: none fits. Encounter types are a site's metadata; CIEL has none |
| `concepts.diagnosis` | CIEL 6042 "Problem added" (Coded) | Yes | "cancer diagnosis", "cancer type", "primary cancer". CIEL 1284 "Problem list" turned down: the test backend names it "org.openmrs.module.emrapi:Coded Diagnosis", EMR API's diagnosis inside its own group. CIEL 116030 "Neoplasm/cancer" turned down: its answers are Yes, No, Unknown |
| `diagnoses` | CIEL 116023 "Malignant neoplasm of cervix uteri", 116026 "Malignant neoplasm of breast", 507 "Kaposi's sarcoma of skin", 146825 "Burkitt's lymphoma", 146221 "Carcinoma of prostate", 117501 "Hodgkin's disease" | Yes, each, but **116026 no**: the set-up adds it | "breast cancer", "cervical cancer", "Kaposi sarcoma", "Burkitt lymphoma", "prostate cancer", "Hodgkin lymphoma" |
| `concepts.diagnosisDate` | CIEL 159948 "Diagnosis date" (Date) | Yes | "diagnosis date" |
| `concepts.stage` | CIEL 160786 "Overall cancer stage group" (Coded) | **No**: the set-up adds it | "cancer stage", "stage". CIEL 170416 to 170419 "American Joint Committee on Cancer stage I" to "IV" turned down: 160786's own answers are the plain stages |
| `concepts.stageI` … `stageIV` | CIEL 160771 "Stage I", 160774 "Stage II", 160778 "Stage III", 160782 "Stage IV" | **No**: the set-up adds them | answers of 160786, which also has 0, IA to IVC (C1 leaves them out) |
| `concepts.planName` | A new concept "Oncology treatment plan name" (Text, Question), id `65dc2ebb-40f2-4e18-adc9-3b1aac163505` | **No**: the set-up adds it | CIEL: "chemotherapy regimen", "regimen name", "treatment plan". CIEL 163073 "Chemotherapy regimen" turned down: Coded, a regimen library (C9). CIEL 163059 "Chemotherapy treatment plan" turned down: its answers are continue or interrupt. Across Open Concept Lab: LOINC 104952-7 "Care plan name" (a care plan, not a treatment course), MSF 1309 "Treatment plan" (text, not standard); not mapped |
| `concepts.intent` | CIEL 160846 "Indication/intent of therapy" (Coded) | **No**: the set-up adds it | "treatment intent", "intent", "curative" |
| `concepts.curative`, `concepts.palliative` | CIEL 160847 "Radical treatment intent", 160849 "Palliative treatment intent" | **No**: the set-up adds them | answers of 160846, which also has 160848 "Boost" and 5622 "Other" (left out, C3) |
| `concepts.plannedCycles` | CIEL 167875 "Total number of planned chemotherapy cycles" (Numeric) | **No**: the set-up adds it | "number of cycles", "chemotherapy cycle" |
| `concepts.cycleLength` | A new concept "Chemotherapy cycle length in days" (Numeric, Question, units "days", whole numbers), id `d881ada1-9ccd-468b-ab39-b26781ddfc8f` | **No**: the set-up adds it | CIEL: "cycle length", "chemotherapy cycle interval": none. Across Open Concept Lab: MSF 8088 "Cycle length" turned down (no description, no units, not standard) |
| `concepts.cycleGiven`, `concepts.yes`, `concepts.no` | CIEL 166665 "Treatment given" (Coded), answers CIEL 1065 "Yes", 1066 "No" | 166665 **no**: the set-up adds it; 1065, 1066 yes | "cycle status", "chemotherapy cycle". CIEL 165172 "Single cycle status" turned down: its answers (Treatment complete, Cancelled, Treatment interrupted/stopped) have no "deferred". CIEL 167874 "Chemotherapy cycle number" not used: the number is worked out (T4) |
| `concepts.deferralReason` | A new concept "Reason chemotherapy cycle deferred" (Coded, Question), id `a665877a-4512-4485-b68b-cece5bbd3655`; answers below | **No**: the set-up adds it | CIEL: "chemotherapy delayed", "reason chemotherapy", "deferred", "postponed", "reason for delay": none. Across Open Concept Lab: SNOMED CT 373788008 and 373789000 "Treatment delay – clinical reason / logistic reason" are findings, not a question |
| `deferralReasons` | CIEL 133069 "Neutropaenia", 112406 "Thrombocytopaenia", 1754 "Medications unavailable", 127750 "Refusal of treatment by patient", 5622 "Other" | Yes, each, but **133069 no**: the set-up adds it | "neutropenia", "thrombocytopenia" |
| `concepts.newDate` | CIEL 5096 "Return visit date" (Date) | Yes | "deferred until": nothing closer |
| `concepts.ecog` | CIEL 160379 "ECOG Performance Status" (Numeric, 0 to 5, whole numbers), mapped SAME-AS LOINC 89247-1 | **No**: the set-up adds it | "ECOG performance", "performance status". CIEL 5283 "Karnofsky performance score" (in the backend) and 160387 "Lansky performance index" turned down (C2) |
| `concepts.otherReason` | CIEL 5622 "Other" | Yes | |
| `concepts.note` | CIEL 161011 "Free text comment" (Text) | Yes | "staging comment": none |

**Also found, not used:** CIEL 167874 "Chemotherapy cycle number"; 163050 "Cancer disease status" (in remission, improving, worsening, recurrent…), a response to treatment, not a care status; 162966 "Currently receiving oncology treatment"; 166920 "Palliative chemotherapy"; 160817 "TNM cancer classification".

**Not found:** an oncology programme, a palliative-care state, a plan name as text, a cycle length, and a reason a cycle was deferred, in CIEL. The five new concepts above are made only for these.

## Backend assumptions, tried

On 19 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0), with short scripts through the REST API, as the test backend's admin, on made-up patients only ("Madeup Oncprobe…", "Madeup Oncprobetwo…", "Madeup Oncprobethree…", "Madeup Oncprobenone…"). **Every person involved was also a patient:** each record was made by a made-up provider whose person is a made-up patient ("Madeup Oncclinician…"), because an earlier spec's read failed only in that case. A made-up programme ("Madeup oncology probe programme") with a made-up workflow and three made-up states, a made-up encounter type and made-up concepts stood in for the oncology metadata; the exact requests of R1 to R5 and W1 and W2 were also tried on the backend's own HIV programme and "Visit Note" encounter type with the real CIEL concepts 6042, 116023, 159948, 161011 and 5096.

Afterwards every patient, encounter, enrolment and provider made was voided or retired, and a search for "Madeup Onc" finds no patient. **Not removed:** the backend refused to purge (HTTP 500, constraint violations; HTTP 400 "does not support" for workflow states) the made-up programme, its workflow and three states, the made-up encounter type "Madeup oncology probe …", seven made-up concepts ("Madeup oncology probe …", "Madeup probe stage …", "Madeup probe ECOG …"), six voided patients with their voided encounters, one voided enrolment, and two retired providers. The programme, the encounter type and the concepts were retired. They stay, retired or voided, on that one backend; `harness/reset.sh` removes them.

| Assumption | Result |
| --- | --- |
| A programme can be made through REST. | **Tried and true** (`POST /program` with a name, a description and a concept). **Tried and false** with its workflows in the same call: HTTP 400 "Some properties are not allowed to be set: allWorkflows". |
| A programme's workflow and its states can be made through REST, a state with a fixed id. | **Tried and true:** `POST /workflow` with `program` and `concept`; `POST /workflow/<id>/state` with `concept`, `initial`, `terminal`, and `uuid` kept as given. A workflow with a fixed id: not tried; expected the same. `/program/<id>/workflow` does not exist (HTTP 404). |
| A patient can be enrolled with a first state in the same call. | **Tried and true** (`POST /programenrollment` with `states`). Without one, the enrolment has no state (S2: no recorded status). |
| R1 lists the enrolments with their states, start and end dates. | **Tried and true** (exact request). States are not in date order; S2 orders them. |
| A voided enrolment is not listed. | **Tried and true.** |
| A second enrolment in the same programme is refused while one is open. | **Tried and false:** it is accepted, both open. E2 takes the later one. |
| W2 changes the state, ending the previous one on that date. | **Tried and true** (exact request, HTTP 200). |
| A state dated before the current one began is refused. | **Tried and true:** HTTP 400 "You can't change out of a state before that state started". F6 refuses it first. |
| A change to the state the patient is already in is refused. | **Tried and true:** HTTP 400. F6 does not offer it. |
| A new state on the same day the current one began is accepted. | **Tried and true;** the previous state then starts and ends on that day. S2's ordering picks the open one. |
| A state dated in the future is refused. | **Tried and false: it is accepted,** and afterwards an earlier-dated change is refused ("You can't change out of a state that has an end date already"). F6 refuses a future date; S2 ignores a future state. |
| A terminal state completes the enrolment. | **Tried and true:** Died (terminal) sets the enrolment's date completed to its date; its own end date is set to the same day. No state can follow it (HTTP 400). A new enrolment can then be made. |
| A terminal Died state marks the person dead. | **Tried and false:** the person stays alive. S3 reads both. |
| R5 reads whether the person is dead and when. | **Tried and true** (exact request), before and after marking a made-up person dead through `POST /person/<id>` with `dead`, `deathDate` and a cause (as O3's own form does; the module never does this). |
| An encounter dated 12:00 on a past day, with coded, date, numeric and text observations, by a provider whose person is a patient, is accepted (W1). | **Tried and true.** |
| R2 reads each record's time, its observations and the provider's name. | **Tried and true** with `person:(personName:(display))` (exact request): the name alone. **Tried and false** with `person:(preferredName:(display))`: HTTP 400 when the provider's person is a patient (it works for the admin's person, who is not). `person:(display)` reads "<identifier> - <name>" for a patient. |
| A voided observation is not listed inside its encounter. | **Tried and true.** |
| A coded value reads back as an object with its id. | **Tried and true** (`value.uuid`); a date reads back as `YYYY-MM-DD`, a number as a number. |
| A numeric observation outside the concept's absolute range, or with a decimal where none is allowed, is refused. | **Tried and true:** 6 above a range of 0 to 5, and 1.5, each HTTP 400. |
| A coded answer not on the question's list is refused. | **Tried and false: it is accepted.** The module offers only the lists; D2 and T2 deal with other answers. |
| An encounter dated in the future is refused. | **Tried and true** (HTTP 400). |
| R3 finds a concept's observations across encounters of any type. | **Tried and true** (exact request); newest first, but P2 orders them itself. |
| R4 gives the latest encounter of any type. | **Tried and true** (exact request): `order=desc&limit=1` gave the latest (a Vitals encounter), where the default order is oldest first. For a patient with none, an empty list. |
| The oncology concepts (160786 and its answers, 160846 and its answers, 167875, 166665, 160379, 163105, 160037, 160035, 5240, 160034, 133069, 116026) are in the test backend. | **Tried and false:** none found by id or by CIEL mapping. The set-up adds them. |
| A concept can be made through REST with a fixed id and a SAME-AS mapping. | **Not tried here;** tried and true for the medication administration record. |
| The logged-in user has a provider. | **Not tried here;** tried and true for the admin by the medication administration record. |
| The chart's side panel and left-menu entry work for this module. | **Not tried here;** tried for the Labour Care Guide and the mental health follow-up the same way. |
| O3's programmes page in the chart can enrol a patient in the new programme. | **Not tried:** the module does not enrol; the checks enrol through REST. |

## Rules (the module's own)

1. Clinical logic is pure functions in `src/clinical/`: rules E1 to E4, S1 to S5, L1 and L2, D1 to D3, T1 to T8, P1 to P3 and F1 to F6. `LOST_TO_FOLLOW_UP`, `GRACE_DAYS` and `ECOG_GRADES` are tables in the code, each line naming its rule.
2. Only `src/data/` calls the backend.
3. No executed strings. Every text through translations. Synthetic data only: no check, mockup or test writes anything that reads as a real person's record.
4. The module never changes the person, never changes or voids an observation, never saves a worked-out status (S4), never records what F1 does not offer, and never hides an overdue cycle while T8 shows the next cycle.

## Scenarios

"The patient" is a made-up patient each check makes, female, born 14 Mar 1968. "Today" is Friday 18 Dec 2026 and "now" 10:00 unless the scenario says otherwise: the check fixes the browser's clock. Unless the scenario says otherwise, the patient is enrolled in the Oncology programme on 1 Oct 2026 with the state On treatment from 1 Oct 2026, through the REST API. Records are made through the REST API when the scenario says "a record", by a made-up provider whose person is also a made-up patient; otherwise through the page, as the admin.

1. **The entry is there.** On any patient's chart the left menu holds "Oncology status"; choosing it opens the page at `.../chart/oncology-status`.
2. **Not in the programme.** For a patient with no enrolment, the page says the patient is not in the oncology programme and shows no card and no action. Enrol the patient, then void the enrolment: the page says so again.
3. **Nothing recorded yet.** Enrolled with no state: the cards read "Status not recorded", "Diagnosis not recorded", "No treatment plan", "Performance status not recorded". Change status, Set diagnosis and Set plan are offered; Record a cycle is not.
4. **Set diagnosis.** Choose "Malignant neoplasm of cervix uteri", 2 Sep 2026, Stage II, note "Made-up: IIB on examination"; Save.
   - The backend holds a new encounter of the type, dated 18 Dec 2026 10:00, with the admin's provider, and exactly these observations: 6042 = 116023, 159948 = 2026-09-02, 160786 = 160774, 161011 = the note.
   - The card reads the diagnosis, "Stage II", "diagnosed 2 Sep 2026" and the note.
   - A date of diagnosis of 19 Dec 2026 is refused as in the future. A second diagnosis, Burkitt's lymphoma with no stage, then replaces the first on the card, which reads "Stage not recorded".
5. **Set plan; cycle 1 not yet given.** "Made-up plan A", Curative, 6 cycles, 21 days, start date today: the backend holds the encounter with the name, 160846 = 160847, 167875 = 6 and the cycle length 21. The card reads "No cycle given yet" and "Cycle 1 not yet given", with no due date; Record a cycle is offered. A cycle count of 0 or 31, and a length of 6 or 91, are each refused as out of range.
6. **Record a cycle given.** With scenario 5's plan, record cycle 1 as Given today with ECOG 1:
   - The backend holds an encounter dated 18 Dec 2026 10:00 with 166665 = 1065 and 160379 = 1.
   - The card reads "Cycle 1 of 6", "last cycle 18 Dec 2026", "Cycle 2 due Friday 8 Jan 2027", not yet due; the performance card reads "ECOG 1" with grade 1's words.
7. **Mid-course** (mockup 1). A plan record dated 1 Oct 2026 (6 cycles, 21 days); cycle records: given 1 Oct, 22 Oct and 12 Nov; deferred 3 Dec (reason 133069, new date 10 Dec); given 10 Dec with ECOG 1:
   - "Cycle 4 of 6", last cycle 10 Dec 2026, cycle 5 due Thursday 31 Dec 2026, not yet due, in 13 days;
   - the table lists the five records in order, numbered 1, 2, 3, –, 4, each "Recorded by" the made-up clinician's name alone (not starting with an identifier);
   - a record of another type (Vitals) dated 15 Dec 2026 with ECOG 2: the performance card reads ECOG 2, 15 Dec 2026.
8. **Due and overdue.** A plan record dated 1 Oct (6 cycles, 21 days), cycles given 1 Oct, 22 Oct and 23 Nov: cycle 4 is due 14 Dec and reads overdue, 4 days. With the last given on 24 Nov instead: due 15 Dec, and it reads due. (The edges, by the pure tests: due on its date and 3 days after; overdue on the 4th day.)
9. **A deferral sets the due date.** Scenario 8's first case with, besides, a deferral record dated 15 Dec (reason 1754, new date 21 Dec): cycle 4 is due Monday 21 Dec 2026, not yet due, with "Deferred on 15 Dec 2026: Medications unavailable".
10. **Recording a cycle: answers refused** (mockup 7). With scenario 8's first case, in Record a cycle:
    - Deferred, reason Other, new date 15 Dec, no note: Save is off; the new date is refused as not after the date and the note as required.
    - With new date 22 Dec and a note "Made-up: patient travelling": Save. The backend holds 166665 = 1066, the reason 5622, 5096 = 2026-12-22 and 161011 = the note. The card reads cycle 4 due 22 Dec 2026.
    - A date of 19 Dec is refused as in the future; 30 Sep as before the plan; Given on 23 Nov as not after the last cycle.
11. **All cycles given.** A plan of 3 cycles with three given: "Cycle 3 of 3", "All 3 cycles given", no due date, and Record a cycle is not offered.
12. **A new plan restarts the count.** With scenario 7's records, Set plan "Made-up plan B", Palliative, 4 cycles, 28 days, start today: the panel says it replaces Made-up plan A (4 of 6 cycles given). After Save: "No cycle given yet", "Cycle 1 not yet given", and the old cycles are not listed. A start date of 30 Sep is refused as before the current plan.
13. **Lost to follow-up by L1** (mockup 3). A plan record dated 1 Oct (6 cycles, 21 days), cycles given 1 Oct and 15 Oct: the status reads Lost to follow-up, worked out, "Cycle 3 was due 5 Nov 2026, 43 days ago", with "Recorded: On treatment since 1 Oct 2026"; cycle 3 reads overdue, 43 days. No new programme state is saved. (The edges, by the pure tests: 28 days after the due date not lost, 29 lost.)
14. **Lost to follow-up by L2.** Enrolled 1 Jan 2026 with the state In follow-up from 1 Jun 2026, and one Vitals encounter dated 20 Jun 2026 10:00 as the last contact: the status reads Lost to follow-up, worked out, "No visit since 20 Jun 2026, 181 days ago". With the Vitals encounter dated 21 Jun instead (180 days): In follow-up since 1 Jun 2026.
15. **Change status.** From On treatment, choose In follow-up dated today:
    - The backend's enrolment has a new state (`states.followUp`) from 2026-12-18, and the On treatment state ends on 2026-12-18.
    - The page reads In follow-up since 18 Dec 2026; with a plan, the next cycle is not shown and Record a cycle is not offered.
    - Opened again, the panel does not offer In follow-up. Choosing Palliative care, a date of 30 Nov 2026 is refused as before the current status, and 19 Dec as in the future.
16. **Died** (mockups 8 and 9). With scenario 7's records, Change status to Died, date 14 Dec 2026:
    - The backend's enrolment is completed on 2026-12-14; the person is not marked dead.
    - The page reads Died, 14 Dec 2026, "Oncology programme completed on 14 Dec 2026", the cards unchanged otherwise, and no action.
17. **The person marked dead elsewhere.** On treatment, and the person marked dead through the REST API on 12 Dec 2026: the page reads Died, 12 Dec 2026; Change status is offered; Set diagnosis, Set plan and Record a cycle are not.
18. **A setting is missing.** On a site without `states.palliativeCare`, on one with `deferralReasons` empty, and on one without `concepts.ecog`, the page names that setting and offers nothing.
19. **A failed save loses nothing; the panel keeps a half-filled form.** With the backend made to refuse the encounter, Save in Record a cycle leaves the panel open with its values and says the cycle was not saved; the page is unchanged. With Deferred and a reason chosen, "Vitals & Biometrics" opened and "Oncology status" opened again, the panel still holds them; Cancel raises O3's warning before they are thrown away.

### Check plan

| Scenarios | Kind |
| --- | --- |
| E1 to E4 (2; two open enrolments; one completed in the future), S1 to S5 (3; 13; 14; 15; 16; 17; a state not among the five; a state in the future; two states on one day), L1 and L2 (13's and 14's edges), D1 to D3 (4), T1 to T8 (5 to 13; an incomplete plan; a cycle record with another answer; a deferral with no new date; more given than planned), P1 to P3 (6, 7; a value of 6 or 2.5 ignored), F1 to F6 (3, 4, 5, 10, 11, 12, 15, 16, 17) | Tests of the pure functions of `src/clinical/`. No browser, no backend. |
| 1 to 19 | Browser scenarios against the Docker backend, with the browser's clock fixed, reading the backend afterwards where they say what is saved. |

## The interface a checks session needs

Fixed by this spec. A builder that must change a name says so in a section "Built: what the builder states" at the end of this file.

- **Module:** folder `oncology-status`, package `@o4-modules/oncology-status`, `"o4Contract": 1`, `"o4Check": { "setUp": "test-backend/set-up.mjs", "siteSettings": "test-backend/site-settings.json" }`.
- **Pieces** (`src/routes.json`):
  - Under `extensions`:
    - `oncology-status-chart-entry`, in `patient-chart-dashboard-slot`, made with `createDashboard`, with link text "Oncology status" and `"meta": { "slot": "patient-chart-oncology-status-dashboard-slot", "path": "oncology-status" }`;
    - `oncology-status-page`, in `patient-chart-oncology-status-dashboard-slot`.
  - Four workspaces in the chart's group `patient-chart`, opened with the framework's public `launchWorkspace2`: `oncology-status-diagnosis`, `oncology-status-plan`, `oncology-status-cycle`, `oncology-status-status`. Each gets `{ patientUuid: string }` and whatever else the page has already read.
- **Address:** `/openmrs/spa/patient/<patient's id>/chart/oncology-status`.
- **Settings:** under `@o4-modules/oncology-status`:
  - `programUuid`, `states.onTreatment`, `states.followUp`, `states.palliativeCare`, `states.lostToFollowUp`, `states.died`, `encounterTypeUuid`, `encounterRoleUuid`, `diagnoses`, `deferralReasons`;
  - `concepts.diagnosis`, `concepts.diagnosisDate`, `concepts.stage`, `concepts.stageI`, `concepts.stageII`, `concepts.stageIII`, `concepts.stageIV`, `concepts.planName`, `concepts.intent`, `concepts.curative`, `concepts.palliative`, `concepts.plannedCycles`, `concepts.cycleLength`, `concepts.cycleGiven`, `concepts.yes`, `concepts.no`, `concepts.deferralReason`, `concepts.newDate`, `concepts.otherReason`, `concepts.note`, `concepts.ecog`.

  Missing means an empty `programUuid`, `states.*`, `encounterTypeUuid` or `concepts.*`, or an empty `diagnoses` or `deferralReasons`.
- **On the page.** Everything inside `[data-onc]`, whose `data-state` is `loading`, `settings-missing`, `failed`, `not-enrolled` or `ready`.
  - `settings-missing`: one `[data-onc-missing-setting="<name>"]` per missing setting, named as above.
  - `not-enrolled`: `[data-onc-not-enrolled]` and nothing below.
  - `ready`:
    - `[data-onc-completed]`, with `data-date` (`YYYY-MM-DD`), only when the enrolment is completed (E3).
    - `[data-onc-status]`, with `data-status` (`onTreatment`, `followUp`, `palliativeCare`, `lostToFollowUp`, `died`, `notRecorded`), `data-since` (a day, or empty), `data-worked-out` (`L1`, `L2`, or empty), `data-days` (L1's days late or L2's days since the last contact, or empty), `data-recorded` (the recorded status, or `none`) and `data-enrolled` (a day).
    - `[data-onc-diagnosis]`, with `data-diagnosis` (the answer's concept id, or empty), `data-diagnosed` (a day, or empty), `data-stage` (`I`, `II`, `III`, `IV`, or empty).
    - `[data-onc-plan]`, only with a current plan, with `data-name`, `data-intent` (`curative`, `palliative`), `data-cycles`, `data-length`, `data-day`.
    - `[data-onc-course]`, only with a current plan, with `data-given` (n), `data-planned` (N), `data-last` (a day, or empty), `data-complete` (`true`, `false`).
    - `[data-onc-next]`, only while T8 shows it, with `data-number`, `data-due` (a day, or empty), `data-due-state` (`notYetDue`, `due`, `overdue`, or empty), `data-days-late` (a number, or empty), `data-deferred` (the deferral's day, or empty).
    - `tr[data-onc-cycle]`, one per cycle record of the current plan, in T4's order, with `data-number` (empty for a deferral), `data-day`, `data-outcome` (`given`, `deferred`), `data-reason` (concept id, or empty), `data-new-date` (a day, or empty), `data-ecog` (a grade, or empty), `data-by`.
    - `[data-onc-ecog]`, with `data-grade` and `data-date` (both empty when none).
    - `[data-onc-action="<diagnosis|plan|cycle|status>"]`, each only when F1 offers it.
- **The side panel** (not inside `[data-onc]`):
  - `[data-onc-form="<diagnosis|plan|cycle|status>"]`.
  - Fields `[data-onc-field="<name>"]`: diagnosis `diagnosis` (concept ids), `diagnosed` (`YYYY-MM-DD`), `stage` (`I` to `IV`), `note`; plan `name`, `intent` (`curative`, `palliative`), `cycles`, `length`, `date`; cycle `outcome` (`given`, `deferred`), `date`, `ecog` (`0` to `4`), `reason` (concept ids), `newDate`, `note`; status `status` (the five statuses, without the recorded one), `date`.
  - `[data-onc-field-error="<name>"]` with `data-reason` `required`, `future`, `tooLong`, `range`, `beforeCurrent`, `beforePlan`, `beforeLast` or `notAfter`.
  - `[data-onc-replaces]` in the plan form when a plan is current; `[data-onc-cycle-number]` in the cycle form with the next cycle's number.
  - `[data-onc-recorded-by]` with the logged-in user's name, and `[data-onc-no-provider]` when the user has none (diagnosis, plan and cycle forms only).
  - `[data-onc-save]`, `[data-onc-cancel]`, and `[data-onc-save-failed]` when the backend refused.
- **The clinical folder.** Days `YYYY-MM-DD`, times `YYYY-MM-DDTHH:MM`, on the clinic's clock; nothing reads the clock inside. `src/clinical/types.ts` holds:
  - `Status` is `'onTreatment' | 'followUp' | 'palliativeCare' | 'lostToFollowUp' | 'died'`.
  - `ProgrammeState` is `{ status: Status | null; start: string; end: string | null }` (`status` null for a state not among the five).
  - `Enrolment` is `{ id: string; enrolled: string; completed: string | null; states: ProgrammeState[] }`.
  - `DiagnosisRecord` is `{ id: string; at: string; diagnosisId: string; diagnosisName: string; diagnosed: string | null; stage: 'I' | 'II' | 'III' | 'IV' | null; note: string | null; by: string | null }`.
  - `PlanRecord` is `{ id: string; at: string; name: string | null; intent: 'curative' | 'palliative' | null; cycles: number | null; lengthDays: number | null; by: string | null }`.
  - `CycleRecord` is `{ id: string; at: string; outcome: 'given' | 'deferred' | null; reasonId: string | null; reasonName: string | null; newDate: string | null; ecog: number | null; note: string | null; by: string | null }`.
  - `EcogRecord` is `{ at: string; value: number }`.
  - `Next` is `{ number: number; due: string | null; dueState: 'notYetDue' | 'due' | 'overdue' | null; daysLate: number | null; deferral: CycleRecord | null }` (`daysLate` only when overdue).
  - `Course` is `{ rows: Array<{ record: CycleRecord; day: string; number: number | null }>; given: number; planned: number; last: string | null; complete: boolean; moreThanPlanned: boolean; next: Next | null }`. With no plan: `{ rows: [], given: 0, planned: 0, last: null, complete: false, moreThanPlanned: false, next: null }`.
  - `Refusal` is `{ field: string; reason: 'required' | 'future' | 'tooLong' | 'range' | 'beforeCurrent' | 'beforePlan' | 'beforeLast' | 'notAfter' }`.
- `src/clinical/enrolment.ts` exports:
  - `currentEnrolment(enrolments: Enrolment[], today: string): { enrolment: Enrolment; active: boolean } | null` (E1 to E3);
  - `recordedState(states: ProgrammeState[], today: string): ProgrammeState | null` (S2; a state with `status` null counts as none).
- `src/clinical/treatment.ts` exports:
  - `GRACE_DAYS`, one line: `{ rule: 'T7', days: 3 }`;
  - `currentDiagnosis(records: DiagnosisRecord[]): DiagnosisRecord | null` (D1);
  - `currentPlan(records: PlanRecord[]): PlanRecord | null` (T1);
  - `course({ plan, cycles, today })`, with `plan: PlanRecord | null`, `cycles: CycleRecord[]` (all the patient's), `today: string`, returning `Course` (T2 to T7; T8 is the page's, by `showNext` below);
  - `dueState(due: string, today: string): { dueState: 'notYetDue' | 'due' | 'overdue'; daysLate: number | null }` (T7).
- `src/clinical/performance.ts` exports:
  - `ECOG_GRADES`, one line per grade: `{ rule: 'P1', grade: 0, words: 'Fully active, able to carry on all pre-disease performance without restriction.' }` and so on to 5;
  - `latestEcog(records: EcogRecord[]): EcogRecord | null` (P2).
- `src/clinical/status.ts` exports:
  - `LOST_TO_FOLLOW_UP`, two lines: `{ rule: 'L1', days: 28 }`, `{ rule: 'L2', days: 180 }`;
  - `patientStatus({ recorded, enrolled, dead, deathDate, next, lastContact, today })`, with `recorded: ProgrammeState | null`, `enrolled: string`, `dead: boolean`, `deathDate: string | null`, `next: Next | null`, `lastContact: string | null` (a day), `today: string`, returning `{ status: Status | 'notRecorded'; since: string | null; workedOut: null | { rule: 'L1' | 'L2'; from: string; days: number }; recorded: Status | null }` (S3 to S5, L1, L2; `from` is the due date for L1 and the last contact, or the enrolment date, for L2);
  - `showNext({ recorded, status }): boolean` (T8), with `recorded: Status | null` and `status: Status | 'notRecorded'`.
- `src/clinical/forms.ts` exports:
  - `offers({ active, status, recorded, plan, course })`, returning `{ diagnosis: boolean; plan: boolean; cycle: boolean; status: boolean }` (F1; `active` false when there is no enrolment);
  - `recordTime(day: string, now: string): string` (F2);
  - `diagnosisRefusals({ diagnosis, diagnosed, note, today })`, each `string | null`, returning `Refusal[]` (F3);
  - `planRefusals({ name, intent, cycles, length, date, current, today })`, with `cycles` and `length` the typed text (`string | null`) and `current: PlanRecord | null`, returning `Refusal[]` (F4);
  - `cycleRefusals({ outcome, date, reason, newDate, note, otherReason, plan, last, today })`, with `outcome: 'given' | 'deferred' | null`, `plan: PlanRecord`, `last: string | null` (T5), returning `Refusal[]` (F5);
  - `statusRefusals({ status, date, recorded, today })`, with `recorded: ProgrammeState | null`, returning `Refusal[]` (F6).

## Test set-up

The module's own `test-backend/` folder (amendment 1), named in `o4Check`: `set-up.mjs` and `site-settings.json`. The script reads `O4_BACKEND_URL`, `O4_BACKEND_USER` and `O4_BACKEND_PASSWORD`, works through the REST API, looks first (by id, and for a CIEL concept also by `GET /concept?source=CIEL&code=<n>`, using what it finds) and leaves alone what is there (a second `POST` of a concept fails with HTTP 500, found by the Labour Care Guide), and is safe to run twice:

- Adds under their CIEL ids, with CIEL's name, datatype and class and a SAME-AS mapping to the CIEL number: 160786 "Overall cancer stage group" (Coded, Finding) with answers 160771, 160774, 160778 and 160782 (N/A, Misc); 160846 "Indication/intent of therapy" (Coded, Question) with answers 160847 and 160849 (N/A, Misc); 167875 "Total number of planned chemotherapy cycles" (Numeric, Question); 166665 "Treatment given" (Coded, Question) with answers 1065, 1066 and 1067; 160379 "ECOG Performance Status" (Numeric, Question, absolute 0 to 5, whole numbers, mapped also SAME-AS LOINC 89247-1); 163105 "General treatment status" (Coded, Finding); 160037 "Still on treatment", 160035 "Treatment complete" and 160034 "Died" (N/A, State); 5240 "Lost to followup" (Boolean, Question); 133069 "Neutropaenia" and 116026 "Malignant neoplasm of breast" (N/A, Diagnosis).
- Adds the five new concepts with the ids, names, datatypes and classes above: "Oncology programme" (N/A, Program); "Palliative care only" (N/A, State); "Oncology treatment plan name" (Text, Question); "Chemotherapy cycle length in days" (Numeric, Question, units "days", whole numbers, absolute 1 to 365); "Reason chemotherapy cycle deferred" (Coded, Question) with answers 133069, 112406, 1754, 127750 and 5622.
- Adds the encounter type "Oncology" with the id above.
- Adds the programme "Oncology programme" (`POST /program`), then its workflow on CIEL 163105 (`POST /workflow`, with the id above), then its five states (`POST /workflow/<id>/state`, with the ids above): On treatment (initial), In follow-up, Palliative care, Lost to follow-up, and Died (terminal).
- Adds no patient, enrolment, encounter or observation.
- `site-settings.json` names every setting with those ids, `diagnoses` [116023, 116026, 507, 146825, 146221, 117501] and `deferralReasons` [133069, 112406, 1754, 127750, 5622].
- Checks make their own patients, enrolments (`POST /programenrollment` with a first state), records, and a made-up provider whose person is also a made-up patient for "a record", and void them afterwards: encounters, then enrolments, then patients, then the provider retired. Every free text a check writes is plainly made up ("Made-up: …").

## What production would need

**Nothing the Docker test backend lacks, so nothing is mocked.** The standard backend has programmes with workflows and states, encounters with observations, and a person's death; the module uses only these through the core REST API. What the test backend lacks are the programme, its states, an encounter type and dictionary entries, which the test set-up adds as any site would.

A real site would need:

- **Its own oncology programme and workflow,** or the module pointed at an existing one (a PIH site's "Oncology program" has different workflows: the states would need mapping, and the diagnosis is a workflow state there, not an observation).
- **The dictionary entries:** the five new concepts above (or a site's own), and the CIEL concepts the set-up adds (a site with a recent CIEL has them).
- **Who may record.** A site would show the actions only to clinical roles, with O3's display conditions and privileges on the encounter type and on programme editing. Not tried here.
- **A regimen library and the doses of each cycle,** as KenyaEMR does with its treatment courses and as CIEL's "Chemotherapy regimen" (163073) allows, linked to drug orders, if a site wants more than "a name, a number of cycles and a length". This is a different module.
- **Staging by the cancer's own system:** TNM for solid tumours, and others (Ann Arbor, Lugano, FIGO, Binet), as KenyaEMR records; and ICD-O for the diagnosis.
- **A programme list of patients overdue or lost to follow-up.** It needs every patient's records at once; a backend report would do it, not this page.
- **Marking the person dead** with the oncology status, in one step, if a site wants it: today they are two (this module's Died and O3's own "Mark patient deceased").
- **Lansky play-performance** for children under 16 in place of ECOG.

## Checks set aside

None. The checks' 207 pure tests and 24 browser scenarios were run against the built module; one browser scenario (8, the "due" case) first failed because the page ran the date and the word "Due" together; the page was changed, not the check.

## What it leaves out

- **Drugs, doses, body surface area, and a regimen library** (C9), and any link to drug orders or to the medication administration record.
- **TNM and every staging system but the overall stage I to IV** (C1).
- **Radiotherapy fractions and surgery** as plans with their own counts.
- **Editing or voiding a record** from the page. A wrong record is replaced by a later one (D1, T1); a wrong cycle stays in the table.
- **Enrolling in the programme** and completing it for any reason but Died (O3's own programmes page does that).
- **Toxicity grading, response to treatment** (CIEL 163050 "Cancer disease status"), and the reasons for a status change.
- **Lansky and Karnofsky** (C2).
- **Days before the plan's start date** for cycles; a cycle recorded on a day before the current plan is refused (F5).

## What I do not know

- **Whether 3 days to overdue and 28 and 180 days to lost to follow-up are right** (C5, C6). They are the module's own or borrowed from a definition for children's curative treatment. **An oncologist should look at C6 (lost to follow-up) first, then C4 and C5 (when the next cycle is due and late), then C7 (the five statuses and what "Palliative care" means here).**
- **Whether the next cycle should count from the cycle given or from the plan's schedule** (C4): a schedule that does not slip with delays would make "overdue" mean something else.
- **Whether a cycle deferred for a clinical reason should count towards L1:** a patient deferred twice for neutropaenia is not lost, but the page would say so after 28 days past a due date that a deferral did not move.
- **Whether CIEL's "Treatment complete" is the right concept for "In follow-up"** (C7), and whether CIEL would accept a palliative-care state.
- **Whether "Problem added" (CIEL 6042) is a good question for an oncology diagnosis,** or whether a site would rather use O3's conditions or encounter diagnoses. Neither was tried.
- **Time zones.** The test backend's server is on UTC and returns times with `+0000`. The data folder turns them into the clinic's clock, and a day runs midnight to midnight on that clock. A clinic far from the server's zone was not tried.
- **What O3's programmes page shows for the new workflow,** and whether it lets a user change the state there too (the module would then read a state it did not write; S1 and S2 cover it). Not tried.
- **A user with no provider record.** Not tried; the forms that save an encounter refuse to save.

## Notes for `docs/backend-friction.md`

- **`person:(preferredName:(display))` fails with HTTP 400 when the person is also a patient** (the backend converts the person to a patient, whose resource has no `preferredName`), and `person:(display)` then starts with the patient's identifier. The module reads `person:(personName:(display))`.
- **A programme's workflows cannot be made with the programme;** each workflow and each state is its own call (`POST /workflow`, `POST /workflow/<id>/state`). Once used, none of the programme, workflow, states, encounter type or concepts can be purged through REST, only retired.
- **The backend accepts a programme state dated in the future, and then refuses an earlier change** with "You can't change out of a state that has an end date already". The module refuses future dates and ignores future states.
- **The backend accepts a second open enrolment in the same programme.** The module reads the latest.
- **A terminal state completes the enrolment but does not mark the person dead,** and marking the person dead does not complete the enrolment. The module reads both.
- **Many calls for one page:** enrolments, the module's encounters page after page, ECOG observations page after page, the last encounter, the person, and one call per concept in two lists. Cycle counting, due dates, overdue and lost to follow-up are worked out in the browser for one patient at a time; a programme's list of patients overdue or lost would have to repeat it for every patient. This is logic the backend could own (a report).

## Built: what the builder states

Built on 19 Dec 2026 to the interface above; no name was changed. Choices the spec left open, each **not verified by the project owner**:

- **B1. Record a cycle needs the status shown not to be Died,** as well as a plan, n < N and a recorded status of On treatment or none (F1 says "besides" after the Died exception for the other two forms; scenario 17 needs it).
- **B2. A form's field errors of kind `required` appear only after the form has been touched;** every other refusal shows at once. Save is off throughout.
- **B3. A cycle record on the same day as the current plan counts for that plan (T3), even when it was given earlier that day than the plan was set.** A new plan set on the day a cycle was given therefore starts with that cycle counted.
- **B4. Programme dates and date observations are read as the calendar day the backend sends;** encounter and observation times are turned into the browser's clock.
- **B5. The number of cycles and the cycle length are typed text** in the form, so that "2.5" and "abc" are refused as out of range rather than silently rounded.
- Dates are saved to the programme as `YYYY-MM-DD`, as W2 says; the backend accepted it.
