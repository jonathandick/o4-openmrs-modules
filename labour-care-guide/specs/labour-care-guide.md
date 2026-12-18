# Spec: Labour care (the WHO Labour Care Guide)

Status: **approved by the project owner on 17 Dec 2026:** its 24 scenarios and its clinical rules table, as written, and the recommended way in each of its three questions. Written on 17 Dec 2026. Nothing is built. It is written for contract 1 of the O4 module contract.

**Amendment 1, approved by the project owner on 18 Dec 2026, is in [labour-care-guide-amendment-1.md](labour-care-guide-amendment-1.md):** a visit started while the page is open, several values in one cell, and how a record ends. Where it changes words of this file (its section "What this changes in the approved spec"), the amendment stands. Read the two together.

## Purpose

A woman in active labour is watched for hours by a midwife who records the same observations again and again: the baby's heart rate, contractions, the woman's pulse and blood pressure, how far the cervix has opened. Since 2020 the WHO's paper tool for this is the Labour Care Guide. It replaced the partograph. For each observation it gives one "Alert" value, and it asks the midwife to circle any observation that meets it, alert a senior midwife or doctor, and write down the assessment and what was decided with the woman.

This module is that sheet inside the patient's chart: the same sections, the same rows, the same alert values, filled in over the hours of one labour.

Two implementers of OpenMRS have each built labour monitoring for themselves (published as `@ampath/esm-labour-care-app` and `@liberiaemr/esm-liberia-epartograph-app`). Both were read for what their users get; nothing was copied. Both put it on the patient's chart, both take their concepts from site settings, and one shows a "due" notice when an assessment is late. This spec follows those three choices.

## The clinical source

Every clinical value here was read on 17 Dec 2026 from **WHO labour care guide: user's manual. Geneva: World Health Organization; 2020. ISBN 978-92-4-001756-6** (WHO's document library, handle 10665/337693). "Fig. 1" is the Guide itself as printed there; "Table 3" to "Table 8" are the manual's guidance for completing sections 2 to 7. Nothing was written from memory. What the manual does not say is listed under "Not verified".

Published papers were also searched (PubMed). They describe the first draft of the Guide, whose alert values differ from the final one in two rows (amniotic fluid and fetal position), so they are not used as a source for any value.

## Three questions for the project owner: answered

**Answered on 17 Dec 2026: the recommended way in each.** The missing concepts and a "Labour care" encounter type are added to the test backend as dictionary entries, through its ordinary API, as test data. A value that meets an alert is saved at once, and the missing plan stays visible. A quiet "due" mark is shown. Each question is kept below with its reasons. The scenarios and the clinical rules table were approved the same day.

### 1. The test backend has no words for most of what the Guide records. May they be added to its dictionary?

The Docker test backend's dictionary (4,390 concepts) was searched by name. It has: pulse, systolic and diastolic blood pressure, temperature, urine protein (dipstick), urine ketone test, spontaneous rupture of membranes. It has nothing found for: fetal heart rate, decelerations, state of the amniotic fluid, fetal position, caput, moulding, contractions and their duration, cervical dilatation, descent, companion, pain relief, oral fluid, posture, parity, labour onset. It has no encounter type for labour.

- **A. Add them as dictionary entries, through the backend's ordinary API, as part of the test data** (recommended). The module names each concept in its settings, and a site points those settings at its own dictionary, as both implementers do. For the test backend a set-up script adds the missing concepts and one encounter type. No backend code or module changes.
- **B. Treat any addition as "changing the backend", and build only what the dictionary already has.** That is the woman's pulse, blood pressure, temperature and urine: section 4 of seven. It would not be the Labour Care Guide.

A is what every OpenMRS site does when it takes on a new form: the dictionary is a site's content, not the backend's code. What A gives up: the test backend stops being exactly the published reference data, and the entries added are this project's own, not the community dictionary's (CIEL). Whether CIEL already has a matching concept for each row was not checked; a real site would map to CIEL where it does. This touches the rule "do not change the OpenMRS backend", so it is the project owner's to decide.

### 2. When a value meets the alert, must the midwife write an assessment and plan before she can go on?

The Guide's instruction is: circle it, alert the senior midwife or doctor, and record the assessment and action taken.

- **A. Saved at once; the missing plan stays visible** (recommended). The value is saved, shown red and circled, and listed at the top of the record with "No assessment and plan has been recorded since 10:30" until one is written (mockups 4 and 6).
- **B. The entry cannot be saved until an assessment and plan is written.**

B makes the record complete by force. But the moment a baby's heart rate is 104 is the moment the midwife should be turning the woman on her side and calling for help, not typing; and a value that cannot be saved may never be recorded. A gives up the guarantee: a record can end with an alert that has no written plan. A clinic would see that plainly on the record.

### 3. Does the record show when an observation is late?

The Guide says how often each observation is made (fetal heart rate every 30 minutes in the first stage, every 5 in the second). It has no "late" mark; paper cannot have one.

- **A. A quiet "due" in the next empty cell** (recommended), blue, when the Guide's interval since the last recording has passed (mockups 3 and 4). No sound, no pop-up, nothing on other screens.
- **B. Nothing.** The record shows only what was entered and the Guide's alerts.

A adds something the Guide does not define, which is why it is a question. It is the one thing a screen can do that paper cannot, and one of the two implementers built it. What it risks: on a busy ward, where one midwife has four women, a screen full of "due" marks teaches staff to ignore the blue. B keeps the module to exactly the Guide.

## Words

- **The Guide:** the WHO Labour Care Guide, 2020.
- **Labour record:** one woman's record for one labour, from the diagnosis of active labour to the birth.
- **Observation:** one recorded value for one row of the Guide, with the time it was observed and who recorded it.
- **Alert:** an observation that meets the Guide's "Alert" column. Nothing else is called an alert.
- **Assessment and plan:** section 7 of the Guide: what the midwife or doctor found and what was decided with the woman.

## Who uses it and when

Midwives, nurses and doctors on a labour ward, on a tablet or a ward computer, for every woman in active labour. It is opened from the woman's chart, many times over several hours, often by more than one person as shifts change. It is not for the latent phase: the manual says the Guide "should not be initiated in the latent phase of labour".

## Where it lives

- **An entry in the left menu of the patient chart, "Labour care",** which opens the record in the chart's main area. It is a piece added to O3's patient chart, the way the contract allows; O3's chart is not edited.
- **It is offered only for a patient recorded as female with an active visit.** With no active visit it says so and offers nothing to start.
- **Beside O3's vitals:** pulse, blood pressure and temperature are saved under the same concepts O3's "Vitals & Biometrics" uses, so a value recorded here is seen there. Values recorded there are not copied into the labour record (see "What I do not know").
- **Beside O3's ward module:** nothing is added to the ward screens in this version. A list of women in labour with their alerts is the obvious next step and is left out.

## What the user sees

1. **No record yet** (mockup 1): one sentence on when the Guide is started, and "Start labour care record".
2. **Starting** (mockup 2): date and time active labour was diagnosed, cervical dilatation at diagnosis, parity, labour onset (spontaneous or induced), ruptured membranes (no, yes with date and time, unknown), risk factors as text. With dilatation under 5 cm the record cannot be started, and the form says why.
3. **The record** (mockups 3 and 4): the Guide's header, then a grid. Rows are the Guide's rows in the Guide's order, grouped in its sections, with its "Alert" column printed beside each. Columns are half hours from the diagnosis of active labour. An observation is shown in the column of the half hour it was observed in.
4. **An alert** is shown three ways at once: the value red and circled in the grid; a list at the top of the record naming each observation, its time and the alert value it met; and the Guide's own instruction, "Alert the senior midwife or doctor and record the assessment and action taken". The list says whether an assessment and plan has been recorded since.
5. **Making an entry** (mockup 5): "Record observations" opens a side panel. The time of observation is set to now and can be changed. The midwife fills in only what she observed; empty fields save nothing. A value that meets the alert is marked as it is typed, with the alert value, before saving.
6. **Assessment and plan** (mockup 6): two text boxes and the alerts it answers. The app records what was decided. It never proposes a plan.
7. **A wrong entry** (mockup 7) is marked "entered in error" with a reason. It stays on the record, struck through. The right value is a new observation.
8. **The second stage:** recording "pushing began" with its time marks the start of the second stage on the grid; from then columns are 15 minutes, as on the Guide.
9. **The end:** "Birth recorded" with its time closes the record. It can then be read and corrected, not added to.

## Mockups

Drawn before anything is built. The woman, the staff and every value are made up. The chart around the record is a rough stand-in for O3's.

| Screen                                                | Picture                                                |
| ----------------------------------------------------- | ------------------------------------------------------ |
| 1. The chart of a woman with no labour record         | [mockups/1-not-started.png](mockups/1-not-started.png) |
| 2. Starting the record (shown refusing 4 cm)          | [mockups/2-start.png](mockups/2-start.png)             |
| 3. The record at admission: first observations only   | [mockups/3-admission.png](mockups/3-admission.png)     |
| 4. Several hours in, with alerts showing              | [mockups/4-alert.png](mockups/4-alert.png)             |
| 5. Making an entry                                    | [mockups/5-entry.png](mockups/5-entry.png)             |
| 6. Recording the assessment and plan for an alert     | [mockups/6-plan.png](mockups/6-plan.png)               |
| 7. Correcting a wrong entry                           | [mockups/7-error.png](mockups/7-error.png)             |

The page they were drawn from is [mockups/mockups.html](mockups/mockups.html).

## The clinical rules

Approved as written on 17 Dec 2026. "How often" is what the manual says for an observation that is within its normal range. Where the manual gives one interval and does not name the stage, the second-stage cell says "not stated".

### Starting and ending

| #   | Rule                                                                                                                                                         | Source                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| S1  | The record is started when the woman is in the active phase of the first stage: cervical dilatation of 5 cm or more, whatever her parity or membranes.       | Manual, "When should the LCG be initiated?"                                    |
| S2  | It is for all women in labour. High-risk women may need more monitoring than it shows.                                                                       | Manual, "Summary of key points on starting to use the LCG"                     |
| S3  | The second stage is from full cervical dilatation to the birth of the baby. On the Guide, "P" marks when pushing begins.                                     | Manual, annex of recommendations, no. 33; Fig. 1, text beside "Cervix"         |
| S4  | The paper Guide holds 12 hours of first stage; a longer labour continues on a new sheet. On screen the grid simply continues. This is the module's choice.   | Manual, "Time axis"; Fig. 1 instructions                                       |

### Observations and alerts

| #   | Observation              | Recorded as                                                              | How often, first stage                      | How often, second stage              | Alert when                                                              | Source           |
| --- | ------------------------ | ------------------------------------------------------------------------ | ------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------- | ---------------- |
| 1   | Companion                | Y, N, D (woman declines)                                                 | every hour                                  | not stated                           | N                                                                       | Table 3; Fig. 1  |
| 2   | Pain relief              | Y, N, D                                                                  | every hour                                  | not stated                           | N                                                                       | Table 3; Fig. 1  |
| 3   | Oral fluid               | Y, N, D                                                                  | every hour                                  | not stated                           | N                                                                       | Table 3; Fig. 1  |
| 4   | Posture                  | SP (supine), MO (mobile)                                                 | every hour                                  | not stated                           | SP                                                                      | Table 3; Fig. 1  |
| 5   | Baseline FHR             | beats per minute                                                         | every 30 minutes                            | every 5 minutes                      | under 110, or 160 and over                                              | Table 4; Fig. 1  |
| 6   | FHR deceleration         | N (none), E (early), L (late), V (variable)                              | every 30 minutes                            | every 5 minutes                      | L                                                                       | Table 4; Fig. 1  |
| 7   | Amniotic fluid           | I (intact), C (clear), M+, M++, M+++ (meconium), B (blood-stained)       | at each vaginal examination, every 4 hours  | not stated                           | M+++, or B                                                              | Table 4; Fig. 1  |
| 8   | Fetal position           | A (occiput anterior), P (posterior), T (transverse)                      | at each vaginal examination, every 4 hours  | not stated                           | P, or T                                                                 | Table 4; Fig. 1  |
| 9   | Caput                    | 0, +, ++, +++                                                            | at each vaginal examination, every 4 hours  | not stated                           | +++                                                                     | Table 4; Fig. 1  |
| 10  | Moulding                 | 0, +, ++, +++                                                            | at each vaginal examination, every 4 hours  | not stated                           | +++                                                                     | Table 4; Fig. 1  |
| 11  | Pulse                    | beats per minute                                                         | every 4 hours                               | not stated                           | under 60, or 120 and over                                               | Table 5; Fig. 1  |
| 12  | Systolic blood pressure  | mmHg                                                                     | every 4 hours                               | not stated                           | under 80, or 140 and over                                               | Table 5; Fig. 1  |
| 13  | Diastolic blood pressure | mmHg                                                                     | every 4 hours                               | not stated                           | 90 and over                                                             | Table 5; Fig. 1  |
| 14  | Temperature              | °C, one decimal                                                          | every 4 hours                               | not stated                           | under 35.0, or 37.5 and over                                            | Table 5; Fig. 1  |
| 15  | Urine protein            | negative, trace, +, ++, +++ and over                                     | every 4 hours, or each time the woman voids | not stated                           | ++ or more                                                              | Table 5; Fig. 1  |
| 16  | Urine acetone            | negative, +, ++, +++ and over                                            | every 4 hours, or each time the woman voids | not stated                           | ++ or more                                                              | Table 5; Fig. 1  |
| 17  | Contractions per 10 min  | a whole number                                                           | every 30 minutes                            | at least every 15 minutes            | 2 or fewer, or more than 5                                              | Table 6; Fig. 1  |
| 18  | Duration of contractions | seconds                                                                  | every 30 minutes                            | at least every 15 minutes            | under 20, or over 60                                                    | Table 6; Fig. 1  |
| 19  | Cervix                   | whole centimetres, 5 to 10                                               | every 4 hours unless otherwise indicated    | not recorded                         | see rules C1 to C6                                                      | Table 6; Fig. 1  |
| 20  | Descent                  | fifths of the head above the pelvic brim: 5/5 to 0/5                     | every 4 hours, before vaginal examination   | left to judgement                    | **never**: "There are no reference thresholds for this observation"     | Table 6          |

### Time at one dilatation

| #   | Rule                                                                                                      | Source          |
| --- | --------------------------------------------------------------------------------------------------------- | --------------- |
| C1  | Alert when dilatation remains at 5 cm for 6 or more hours.                                                | Table 6; Fig. 1 |
| C2  | Alert when dilatation remains at 6 cm for 5 or more hours.                                                | Table 6; Fig. 1 |
| C3  | Alert when dilatation remains at 7 cm for 3 or more hours.                                                | Table 6; Fig. 1 |
| C4  | Alert when dilatation remains at 8 cm for 2.5 or more hours.                                              | Table 6; Fig. 1 |
| C5  | Alert when dilatation remains at 9 cm for 2 or more hours.                                                | Table 6; Fig. 1 |
| C6  | Second stage: alert when birth is not completed 3 hours from its start in a nulliparous woman, 2 hours in a multiparous woman. | Table 6 |

How the module reads C1 to C5, which is its own reading, approved with the table: the clock for a dilatation starts at the first examination that found it. The alert is raised when a later examination finds the same dilatation at or after the limit. It is not raised by the clock alone between examinations, because the Guide's wording is "remains at", which only an examination can show. For C6 the clock starts at "pushing began", and the alert is raised by the clock, since the birth not having happened needs no examination. "Nulliparous" is parity 0 as entered at the start.

## What the module never does

- **It does not decide care.** It shows the Guide's alerts and the Guide's one instruction. It suggests no diagnosis, no drug, no referral and no plan.
- **It adds no alert of its own.** No combined scores, no trends, no "worsening". The "due" mark of question 3 is the only thing shown that the Guide does not define, and it is never called an alert.
- **It never hides or softens an alert.** An alert cannot be dismissed. It stops showing only when the observation is marked entered in error.
- **It never changes or deletes an observation.** A wrong one is struck through and kept.
- **It never refuses a value because it is alarming.** It refuses only what cannot be a measurement (see "What is saved").

## What is saved, when, and how a wrong entry is corrected

This is the first module that writes data.

- **Where.** Everything is saved through the OpenMRS REST API (`/ws/rest/v1/encounter`, `/ws/rest/v1/obs`), by the files of `src/data/` only, in the woman's active visit.
- **One save of the entry panel is one encounter** of the type "Labour care", with one observation for each field filled in. The time of observation is the time on each observation. Who recorded it is the encounter's provider, and the backend keeps who was logged in and when it was saved.
- **Starting the record** is the first such encounter: active labour diagnosed (a date and time), parity, labour onset, ruptured membranes, risk factors, and the dilatation at diagnosis as the first cervix observation.
- **"Pushing began" and "Birth recorded"** are each an observation holding a date and time.
- **An assessment and plan** is an encounter of the same type with two text observations.
- **When.** Only when "Save" or "Start record" is chosen. Nothing is saved while typing. If the save fails, the panel stays open with everything in it and says the entry was not saved. The grid shows only what the backend has confirmed.
- **What is refused before saving.** Impossible values only: a number that is not a number; a time of observation in the future or before active labour was diagnosed; values outside these wide limits, which are limits of plausibility and not from the Guide: FHR 0 to 300, pulse 0 to 300, blood pressures 0 to 300, temperature 25.0 to 45.0, contractions 0 to 10, duration 0 to 300 seconds, cervix 5 to 10.
- **Correcting.** "Entered in error" voids that one observation in the backend with the reason typed, which is required. OpenMRS keeps a voided observation, who voided it, when and why. The record shows it struck through. A corrected value is a new observation. Nothing is edited in place.
- **Reading.** The record is built from the visit's "Labour care" encounters, including voided observations. Alerts are worked out from the observations each time the record is shown; no alert is stored.
- **Settings.** The encounter type and every concept are settings a site points at its own dictionary. The module ships with no defaults for them: a site that has not set one sees which is missing, and the record is not offered, so nothing can be saved against the wrong concept.

## Rules

1. **All clinical logic is pure functions in `src/clinical/`,** with tests: one for each row of the observations table that says whether a value is an alert; the time-at-one-dilatation rule; the second-stage rule; which observations are due; which stage a time falls in; and the building of the grid from observations. They import nothing from React, the framework or the data folder.
2. **The alert values are one table in `src/clinical/`,** each line carrying the row number of this spec it comes from. Screens print the "Alert" column from that table and nowhere else.
3. **Only `src/data/` calls the backend.** No screen does.
4. **No executed strings.**
5. **Every text the user sees can be translated.** English is shipped. The Guide's letter codes (Y, N, D, SP, MO, N, E, L, V, I, C, M, B, A, P, T) are kept as they are in every language, as on the paper.
6. **Synthetic data only,** in tests, scenarios, mockups and examples.

## Scenarios

They run on a site built with this module, against the test backend with its made-up patients and the dictionary entries of question 1. "The woman" is a made-up female patient with an active visit. "The clock" is a time the checks set, so hours can pass in a test.

### Finding it and starting

1. **The entry is there.** On the woman's chart the left menu holds "Labour care". Choosing it shows "No labour care record for this visit" and "Start labour care record".
2. **No visit, nothing to start.** For a female patient with no active visit, the screen says a visit is needed and offers no start.
3. **Not before 5 cm.** With dilatation 4 entered, "Start record" is off and the form says the Guide starts at 5 cm or more. With 5, it is on.
4. **Starting saves the header.** Started at 06:00 with dilatation 5, parity 1, spontaneous onset, membranes not ruptured: the record shows those in its header, the grid's first column is 06:00, and the cervix row holds 5 in it. The backend holds one "Labour care" encounter for the visit with those observations.

### Recording

5. **Only what is filled in is saved.** An entry with FHR 140 and contractions 3 and every other field empty adds exactly two observations in the backend, and the grid shows 140 and 3 in the column of the time of observation and nothing else new.
6. **The time of observation places it.** An entry made at 08:10 with its time of observation set to 07:30 appears in the 07:30 column.
7. **Impossible values are refused, alarming ones are not.** FHR "abc", FHR 400, and a time of observation in the future each stop the save and say why. FHR 60 saves.
8. **A failed save loses nothing.** With the backend made to refuse, "Save" leaves the panel open with its values and says the entry was not saved; the grid is unchanged.
9. **It is seen in O3's vitals.** A pulse of 96, blood pressure 128/84 and temperature 36.9 recorded here appear on the chart's "Vitals & Biometrics" page.

### Alerts

10. **Each row of the table.** For every row 1 to 18, the value just inside the alert shows red and circled and is listed at the top, and the nearest value outside does not. For example: FHR 109 and 160 alert, 110 and 159 do not; temperature 37.5 alerts, 37.4 does not; contractions 2 and 6 alert, 3 and 5 do not; amniotic fluid M+++ and B alert, M++ does not; fetal position P and T alert, A does not.
11. **Descent never alerts.** Any value of descent is shown plain.
12. **Shown before saving.** Typing FHR 104 marks the field and shows "Alert: <110, ≥160" before "Save" is chosen.
13. **The instruction is the Guide's.** With an alert on the record, the list at the top reads "Alert the senior midwife or doctor and record the assessment and action taken", and says no assessment and plan has been recorded since the alert's time.
14. **A plan answers it; the alert stays.** After an assessment and plan is saved, the list says a plan is recorded, the grid's "Assessment and plan" row holds a mark in that column which opens the text, and the value is still red and circled.
15. **Time at one dilatation.** Cervix 7 at 10:00 and 7 again at 13:00 alerts; 7 again at 12:50 does not; 8 at 13:00 does not. With cervix 7 at 10:00 and no later examination, the clock at 14:00 shows no cervix alert. The same at each of 5, 6, 8 and 9 cm with its own limit.
16. **Second stage.** With parity 0 and pushing begun at 12:00, the clock at 14:59 shows no alert and at 15:00 shows the second-stage alert. With parity 1, at 13:59 none and at 14:00 the alert. After "Birth recorded" at 13:30, none at any time.
17. **The printed column is the table.** The "Alert" column on screen reads, row by row, what the observations table of this spec says.

### Correcting, and the end

18. **Entered in error.** With FHR 104 on the record, marking it entered in error needs a reason; without one it cannot be done. After it, the value is struck through, it is no longer in the list of alerts, and the backend holds the observation as voided with that reason. A new FHR 140 at the same time shows beside it.
19. **Nothing is edited.** No screen offers to change a saved observation's value or time.
20. **Second stage on the grid.** After "pushing began" at 12:00, the columns from 12:00 are 15 minutes wide and marked as second stage, and the cervix fields are no longer offered.
21. **Closing.** After "Birth recorded", "Record observations" is not offered; the record can be read, and an entry can still be marked entered in error.
22. **Another shift.** A second user opening the same chart sees the same record; an entry she makes carries her initials in its column.
23. **A setting is missing.** On a site where the concept for FHR is not set, the screen names that setting and does not offer to start a record.

### Due

24. **Due appears and goes.** FHR recorded at 06:00 in the first stage: the clock at 06:29 shows no mark; at 06:31 the next empty FHR cell reads "due"; recording FHR removes it. In the second stage the interval is 5 minutes for FHR and 15 for contractions. Rows whose second-stage interval is "not stated" show no "due" in the second stage.

## Planted faults

Each is a thin change to the built module and must turn the named scenario red.

1. FHR alerts at "under 110 or over 160" (160 itself missed). (10)
2. Temperature alerts at 38.0 and over. (10)
3. Contractions alert at "under 2" (2 itself missed). (10)
4. Fetal position T is not an alert, as in the Guide's first draft. (10)
5. Descent 5/5 is shown as an alert. (11)
6. The 7 cm limit is 4 hours. (15)
7. The cervix alert is raised by the clock with no second examination. (15)
8. The second-stage limit ignores parity and is 3 hours for everyone. (16)
9. The printed "Alert" column for pulse reads "<50, ≥120" while the rule is unchanged. (17)
10. An empty field is saved as an observation of 0. (5)
11. "Entered in error" deletes the observation from the screen and leaves it unvoided in the backend. (18)
12. An alert with a plan recorded is shown plain. (14)
13. A failed save is shown in the grid as if saved. (8)
14. The time of observation is ignored and the time of saving is used. (6)
15. A voided observation still counts as an alert. (18)
16. The module starts at 4 cm. (3)

## Check plan

| Scenarios                    | Kind                                                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 10, 11, 15, 16, 17, 24       | Tests of the pure functions of `src/clinical/`, at every boundary of the table. No browser, no backend.       |
| The table itself             | A test that reads the observations table of this spec and the module's alert table and fails if they differ. |
| 3, 5 to 8, 12 to 14, 18 to 23 | Browser scenarios on the built site against the Docker backend, with the clock set by the check.             |
| 1, 2, 4, 9                   | Browser scenarios that also read the backend afterwards, to see what was saved.                              |
| Faults 1 to 9                | Caught by the tests of the first two lines.                                                                  |
| Faults 10 to 16              | Caught by the browser scenarios.                                                                             |

Nothing is compared with O3 or with either implementer's module. The checks are written from this spec by a session that does not read the module's code.

## Notes for `docs/backend-friction.md`

- The test backend's dictionary lacks most intrapartum concepts and a labour encounter type (question 1).
- The REST API has no "this labour" to hang observations on. The record is "the 'Labour care' encounters of this visit", so two labours in one visit cannot be told apart, and a record started in the wrong visit cannot be moved.
- Reading one record is one call per page of encounters with their observations, voided ones included; a long labour is some hundreds of observations.
- Alerts are worked out in the browser on every reading. A second screen (a ward list) would have to repeat that for every woman; this is clinical logic the backend could own.
- Amniotic fluid needs one coded answer with six values (I, C, M+, M++, M+++, B); urine is two observations shown in one cell.

## Not in this version

- **Section 6, medication** (oxytocin, other medicine, IV fluids). It overlaps O3's medication orders, and how the two should sit together needs its own look. The Guide gives it no alert values.
- **Birth outcome** beyond the time of birth, and anything about the newborn or the third stage.
- **A ward list** of women in labour with their alerts.
- **A printed or exported Guide.**
- **The latent phase,** and women the record was not started for.
- **Sound, pop-ups or messages to other staff.**
- **Working with no connection.**
- **A site changing the alert values.** The manual allows adaptation; this version has the Guide's values only.
- **Coping,** which was in the Guide's first draft and is not in the 2020 Guide.

## Not verified

Items 1 to 4 are readings that are part of the clinical rules table, which was approved as written on 17 Dec 2026; they stay listed here because the manual does not settle them, and the project owner can overturn any of them. Items 5 to 7 are not clinical rules.

1. **How often the woman's observations and supportive care are recorded in the second stage.** The manual gives one interval for each (4 hours; 1 hour) and names no stage. The table says "not stated", and the module shows no "due" for them in the second stage.
2. **Urine.** The Guide prints "P++, A++". The manual's plan column says "If P++, A++ or more", read here as "++ or more" for both. The manual's list of normal values names protein only ("Negative, Trace or +"); the scale for acetone is assumed to be the dipstick's.
3. **The reading of "remains at" in rules C1 to C5** (an alert needs a second examination). It follows the manual's words but the manual gives no worked example of the clock running out between examinations.
4. **When the second-stage clock starts.** Table 6 says "from the start of the active second stage"; the Guide marks "P" when pushing begins. The module uses "pushing began". Full dilatation found earlier, with no pushing yet, starts no clock.
5. **Columns of half an hour.** On the paper each column is "1 clock hour" in the first stage, with observations made half-hourly written two to a column. The module's half-hour columns are a choice of layout.
6. **The plausibility limits** under "What is saved" are not from any source.
7. **Whether CIEL, the community dictionary, has a concept for each row.** Not checked.

## What I do not know

- **Whether a module's piece can be added to the patient chart's left menu under contract 1.** The contract's first slice proved a piece in the help menu. The chart's menu is another slot of the same kind, and both implementers' modules use it, but it has not been tried on an O4 build.
- **Whether values recorded in O3's vitals during labour should appear in the labour record.** This version does not show them, so a blood pressure taken through the vitals form is missing from the grid. Showing them would mean deciding which vitals belong to "this labour".
- **How O3's side panel behaves for a module's own form on an O4 build,** and whether an entry half typed survives the midwife leaving the chart and coming back.
- **How the record reads on a small tablet** when a labour is ten hours long: the mockups are drawn at a desktop's width.
- **Whether midwives want the grid at all,** or a list of the latest values with the grid as a second view. Neither implementer's users were asked; only their packages were read.
- **Clock differences between the tablet and the server.** A tablet whose clock is wrong would put observations in the wrong column and could refuse a true time as "in the future".
