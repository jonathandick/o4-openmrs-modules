# Labour care: amendment 1 to the spec

Status: **draft, waiting for the project owner's approval.** Nothing in this file is approved, except the one line marked "already answered" under "Several values in one cell". Nothing in it is built, and no check is written from it. The approved spec is [labour-care-guide.md](labour-care-guide.md); its text is not changed by this file. Where this draft would replace approved words, the section "What this would change in the approved spec" lists each one. Written on 18 Dec 2026.

## Why

The project owner ran the thinnest slice by hand on 18 Dec 2026, on a build with no checks yet run on it. It worked, and he found three things:

1. **A page that did not notice a visit.** With no visit, he opened "Labour care", then started a visit from the chart. The visit started, and the page went on saying that a visit was needed until it was reloaded. The approved scenario 2 covers a page opened with no visit. No scenario covers a visit started while the page is open, so no check written from the spec could have caught it.
2. **A cell he could not read.** Two baseline FHR values recorded in one half hour showed as "130" and "170" side by side, and two contraction counts as "5 5". The approved spec says only that an observation is shown "in the column of the half hour it was observed in". It says nothing about two in one cell, so the slice's author chose, and no scenario could have caught it.
3. **No way to end a record.** The approved spec has "Birth recorded", which holds only a time. It has no caesarean birth, no transfer, and no way out of a record started by mistake.

Numbering carries on from the approved spec: scenarios from 25, planted faults from 17.

## The clinical source for this amendment

The same manual as the approved spec (**WHO labour care guide: user's manual, 2020, ISBN 978-92-4-001756-6**), read again on 18 Dec 2026 as text taken from WHO's own file. Nothing here is from memory.

**What the manual says that this amendment uses:**

- Table 4, on baseline FHR: "For the second stage, record the most clinically significant value within the 15 minute timeframe." On paper, then, a second-stage cell holds one FHR value that the midwife has chosen.
- "Time axis": "If at 12:30 the woman reaches full cervical dilatation, recording of time in the cells under the second stage should continue."
- Table 6: the second-stage alert is "birth is not completed by 3 hours from the start of the active second stage in nulliparous and 2 hours in multiparous women" (rule C6 of the approved spec).
- Table 8 gives, as examples of a plan to write in section 7: "assisted birth with vacuum or forceps" and "caesarean section".
- On adapting the Guide: "The LCG should not replace a medical record."

**What the manual does not say.** Its text was searched for caesarean, mode, outcome, transfer, referral, vacuum and forceps. It has **no place on the Guide for how the labour ended**: no mode of birth, no outcome, no transfer, and no instruction for closing the sheet. Caesarean section and assisted birth appear only as examples of a plan; referral appears only as something a lower-level facility may need. **So everything under "Ending a record" below is the module's own.** A mode of birth is a record of what happened. It is not a threshold, it raises no alert, and the module proposes none.

## 1. The page follows the visit

**Rule V1 (the module's own).** While the Labour care page is open, it shows what is true of the woman's visit now. When a visit is started for her in the same browser, the page stops saying a visit is needed and offers "Start labour care record" within 5 seconds, without being reloaded and without the user leaving the page.

### Scenario

25. **A visit started while the page is open.** For a female patient with no active visit, the Labour care page says a visit is needed and offers no start (scenario 2). Without leaving the page, the user starts a visit with the chart's own "Start visit". Within 5 seconds, with no reload, the page reads "No labour care record for this visit" and offers "Start labour care record". Choosing it opens the start form, and a record started there is saved in the new visit.

### Planted fault

17. The page reads the visit once, when it is opened. (25)

## 2. Several values in one cell

A column is half an hour in the first stage and 15 minutes in the second. The Guide asks for FHR every 5 minutes in the second stage, and a value is often taken again at once when it is worrying. A cell will often hold more than one value.

**Already answered by the project owner (17 Dec 2026):** every reading is shown, stacked: one per line, in time order, each circled on its own if it meets the alert, with its time shown on pointing. The rules below write that out, add tapping (a tablet has no pointer), and are still his to approve as worded.

### Rules (the module's own, except where the Guide is named)

- **M1. Every value is shown.** Each observation of a row whose time falls in a column is shown in that cell. None is dropped, merged, averaged, or replaced by a count such as "+2".
- **M2. One per line, earliest on top,** by the time of observation, not the time of saving.
- **M3. The red and the circle belong to the value, not the cell.** A value that meets the alert is red and circled on its own line. A value in the same cell that does not is plain. A plain value never looks like an alert, and an alert is never hidden behind, beside or under a plain value.
- **M4. The row grows; nothing is cut off.** A row is as tall as its fullest cell. No cell scrolls, and no value is clipped.
- **M5. Each value gives its time.** Pointing at a value or tapping it shows its time of observation and the initials of who recorded it. Two equal values in one cell ("5" and "5") are two lines, each with its own time.
- **M6. A value entered in error keeps its line,** struck through, in its place in time order. It is not red and not in the list of alerts (as scenario 18).
- **M7. The same in the second stage, and the module chooses nothing.** On paper the Guide asks the midwife to write, for FHR in the second stage, "the most clinically significant value within the 15 minute timeframe" (Table 4). The module shows every value she recorded in the 15 minutes and does not pick one: picking the "most significant" would be a clinical judgement, and the module makes none. This differs from the paper and is the module's own choice.
- **M8. Urine** stays one line for each time of observation (protein and acetone together, as approved).
- **M9. The list of alerts at the top** names each alerting value with its own time, as approved; a cell with two alerting values gives two lines in the list.

### Scenarios

26. **Two values, one an alert.** Baseline FHR 130 observed at 21:32 and 170 at 21:50. The 21:30 cell of the FHR row holds two lines: 130 above 170. The 170 is red and circled; the 130 is not. The list at the top names "Baseline FHR 170 at 21:50" and does not name 130.
27. **Time observed decides the order.** FHR 170 with time of observation 21:50 is saved first; then FHR 130 is saved with its time of observation set to 21:32. The cell still reads 130 above 170.
28. **An alert is never hidden, whatever comes after it.** FHR 104 at 10:31, then 140, 138, 142 and 136 at 10:36, 10:41, 10:46 and 10:51. The 10:30 cell shows all five, each on its own line and each fully visible; 104 is red and circled, the other four are plain; no count or "more" stands in for any of them.
29. **Equal values are two values.** Contractions 5 at 21:35 and 5 at 21:55: the cell holds two lines, each reading 5. Pointing at or tapping the first shows 21:35 and the recorder's initials; the second shows 21:55.
30. **Two alerts in one cell.** FHR 104 at 10:31 and 100 at 10:40: both are red and circled, and the list at the top has a line for each, with its own time.
31. **The second stage.** After "pushing began" at 12:00, FHR 140 at 12:01, 96 at 12:06 and 138 at 12:11. The 12:00 column, which is 15 minutes wide, holds all three in that order; 96 is red and circled; 140 and 138 are plain. No value is left out or chosen.
32. **Entered in error, in a cell with others.** With FHR 104 at 10:31 and 140 at 10:40 in one cell, 104 is marked entered in error and a new FHR 140 is recorded at 10:31. The cell holds three lines in time order: 104 struck through and not red, the new 140, and the 140 of 10:40. Nothing in the cell is red, and the list of alerts does not name FHR.

### Planted faults

18. A cell shows only its latest value. (26, 28)
19. A cell with an alert shows only the alerting value. (26)
20. The values of a cell are printed on one line, run together, as the slice did. (26)
21. A cell is ordered by time of saving. (27)
22. Every value in a cell that holds an alert is red and circled. (26)
23. A cell shows at most three values and "+2 more". (28)
24. Two equal values in a cell are shown once. (29)
25. In the second stage a cell shows one value, the one furthest from normal. (31)

## 3. Ending a record

All of this section is the module's own; the Guide has no place for it (see "The clinical source for this amendment").

### What the user sees

- **"End the record"** is offered on an open record, beside "Record observations" (mockup 9). It opens a panel with five reasons, none chosen beforehand:

| Reason                                     | What is asked                                                    |
| ------------------------------------------ | ---------------------------------------------------------------- |
| Spontaneous vaginal birth                  | date and time of birth                                           |
| Assisted vaginal birth (vacuum or forceps) | date and time of birth                                           |
| Caesarean birth                            | date and time of birth                                           |
| Transferred to another facility            | date and time she left; where to (text, may be left empty)       |
| Started in error                           | the reason, typed, required                                      |

- **A birth or a transfer closes the record** (mockup 10). Its header then reads how it ended, when, and who recorded that, for example "Record ended: caesarean birth, 18 Dec 2026, 14:20. Recorded by GP at 14:45." "Record observations", "Assessment and plan" and "End the record" are no longer offered. The grid stops at the column of the ending. Every value stays as it was: alerts stay red and circled, and the list of alerts stays at the top, still saying whether a plan was recorded. No "due" mark is shown on a closed record. An entry can still be marked entered in error (as scenario 21).
- **A wrong ending is corrected like any wrong entry.** The ending is marked entered in error with a reason. The record is open again, and its header keeps the wrong ending, struck through. It can then be ended again.
- **"Started in error"** is for a record that should not exist: the wrong woman, or a woman not in active labour (mockups 11 and 12). The panel says what will happen before it is chosen. Afterwards the page again reads "No labour care record for this visit" and offers "Start labour care record", with one line below: "A record started at 06:00 was marked started in error by GP at 06:40: <reason>. Show it." Showing it gives the whole record, read only, every value struck through, nothing red, no list of alerts, nothing to add or correct.

### Rules (the module's own)

- **E1. A reason is needed.** A record cannot be ended without one of the five reasons and what that reason asks.
- **E2. Times.** A time of birth or of leaving is refused if it is in the future or before active labour was diagnosed. Nothing else about it is refused.
- **E3. A mode of birth is recorded, never proposed.** No reason is chosen beforehand, none is suggested from the observations, and none raises an alert.
- **E4. Pushing is not required.** A birth can be recorded with no "pushing began" (a caesarean in the first stage; a fast birth).
- **E5. The second-stage clock stops at the ending.** After a birth, rule C6 shows no alert at any later time (as scenario 16). After a transfer the same, from the time she left: nothing after that is known to this record. A second-stage alert already raised before the ending stays on the record.
- **E6. Started in error voids the whole record.** Every observation and encounter of the record is voided in the backend with the reason typed. None of them counts as an alert anywhere, and the pulse, blood pressure and temperature recorded in it no longer show on the chart's "Vitals & Biometrics" page. They are kept, as every voided observation is, and can be read from the line on the Labour care page.
- **E7. One open record for a visit.** A new record can be started in the same visit only after one was marked started in error. After a birth or a transfer, no new record is offered in that visit.
- **E8. A closed record is read by everyone the same.** Another user opening the chart sees how and when it ended.

### What is saved

- **Ending with a birth or a transfer** is one "Labour care" encounter holding: "how the labour record ended" (one coded answer of four: spontaneous vaginal birth, assisted vaginal birth, caesarean birth, transferred); for a birth, the approved "Birth recorded" observation with the date and time of birth; for a transfer, a date and time she left and, if typed, where to. A transfer saves no time of birth.
- **Started in error** voids, with the reason typed; it adds nothing else.
- **Correcting an ending** voids the ending's observations with the reason typed.
- **Dictionary.** This needs four more entries in the test backend's dictionary: the coded question with its four answers, the time she left, and where to. They are added the way the project owner approved for question 1 of the spec (as test data, through the ordinary API; no backend code changed), and are settings a site points at its own dictionary.
- **A failed save** leaves the panel open with everything in it, says the record was not ended, and leaves the record open (as scenario 8).

### Scenarios

33. **Ending needs a reason.** On an open record "End the record" opens a panel with the five reasons and none chosen. "Save" is off until a reason is chosen and what it asks is filled in. A time of birth in the future, or before active labour was diagnosed, stops the save and says why.
34. **A birth closes the record, and says which.** Ended as a caesarean birth at 14:20: the header reads "Record ended: caesarean birth" with 14:20 and who recorded it; "Record observations", "Assessment and plan" and "End the record" are not offered; the backend holds the coded answer "caesarean birth" and "Birth recorded" at 14:20. The same for a spontaneous vaginal birth and for an assisted vaginal birth, each with its own words and its own coded answer.
35. **A caesarean in the first stage.** With no "pushing began" on the record, ending it as a caesarean birth is accepted; the grid shows no second stage.
36. **A closed record keeps its alerts.** A record with FHR 104 at 10:31 and no assessment and plan, ended as a caesarean birth at 11:15: the 104 is still red and circled, and the list at the top still names it and still says no assessment and plan was recorded. With FHR last recorded at 10:31 and the clock at 13:00, no cell reads "due".
37. **A transfer.** Ended as transferred at 11:10 to "District hospital (made up)": the header reads "Record ended: transferred to District hospital (made up)" with 11:10; "Record observations" is not offered; the backend holds the coded answer "transferred", the time she left and the place, and no "Birth recorded".
38. **The second-stage clock stops at a transfer.** With parity 0 and pushing begun at 09:00, transferred at 11:10: the clock at 12:30 shows no second-stage alert. With the same woman transferred at 12:10, the second-stage alert raised at 12:00 is still shown.
39. **A failed save ends nothing.** With the backend made to refuse, "Save" in the ending panel leaves the panel open with its values and says the record was not ended; the record is still open and "Record observations" is still offered.
40. **A wrong ending is corrected.** A record ended as a spontaneous vaginal birth at 13:30 by mistake: marking the ending entered in error needs a reason. After it, the record is open, "Record observations" is offered, the header shows the wrong ending struck through, and the backend holds the ending's observations as voided with that reason. The record can then be ended as a caesarean birth.
41. **Started in error.** A record holding FHR 104 (an alert) and pulse 96 is ended as started in error. Without a typed reason it cannot be done. After it: the page reads "No labour care record for this visit", offers "Start labour care record", and has the line naming the earlier record, who marked it, when and why. Showing it gives every value struck through, none red, and no list of alerts. The backend holds every observation of that record as voided with the reason. The pulse of 96 is no longer on the chart's "Vitals & Biometrics" page.
42. **A new record after one started in error.** After scenario 41, a record is started at 5 cm in the same visit. Its grid and its header hold only its own observations; the FHR 104 of the earlier record is in no cell and in no list of alerts.
43. **Another user sees the ending.** A second user opening the same chart after scenario 34 sees the closed record with the same header, and is not offered "Record observations".

### Planted faults

26. Ending saves the time and no reason. (34)
27. A caesarean birth is saved as a vaginal birth. (34)
28. A transfer saves its time as a time of birth. (37)
29. A record closed by a transfer still offers "Record observations". (37)
30. A closed record no longer shows its list of alerts. (36)
31. A closed record shows "due". (36)
32. The second-stage alert goes on being raised after a transfer. (38)
33. A time of birth in the future is accepted. (33)
34. An ending marked entered in error leaves the record closed. (40)
35. Started in error removes the record from the screen and leaves its observations unvoided in the backend. (41)
36. The observations of a record started in error appear in the grid of the next record. (42)
37. A record started in error still counts its values as alerts. (41)
38. A reason is chosen beforehand from the observations (pushing began gives "spontaneous vaginal birth"). (33)

## Mockups

Drawn before anything is built. Synthetic data only: the woman, the staff and every value are made up, and each picture says so. Drawn at twice the pixel density, in the style of mockups 1 to 7.

| Screen                                                                      | Picture                                                          |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 8. Several values in one cell, first and second stage, with alerts          | [mockups/8-several-values.png](mockups/8-several-values.png)     |
| 8a. The same cells close up, with the time of one value showing             | [mockups/8a-cell-close-up.png](mockups/8a-cell-close-up.png)     |
| 9. Ending the record (a caesarean birth)                                    | [mockups/9-end-record.png](mockups/9-end-record.png)             |
| 10. The closed record                                                       | [mockups/10-closed.png](mockups/10-closed.png)                   |
| 11. Ending as "started in error": what the panel says before it is done     | [mockups/11-started-in-error.png](mockups/11-started-in-error.png) |
| 12. After "started in error": a new record can be started                   | [mockups/12-after-error.png](mockups/12-after-error.png)         |
| 13. A visit started while the page is open: before, and within 5 seconds    | [mockups/13-visit-started.png](mockups/13-visit-started.png)     |

The page they were drawn from is [mockups/mockups-amendment-1.html](mockups/mockups-amendment-1.html).

## Check plan: one line for each addition

| Scenarios           | Kind                                                                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 25                  | A browser scenario on the built site against the Docker backend: the page is opened with no visit, a visit is started with the chart's own "Start visit", and the page is read again with no reload. |
| 26 to 32            | Tests of the pure function that builds the grid from observations (which values a cell holds, their order, which are alerts, which are struck through). No browser, no backend. |
| 26, 28, 29, 31      | Also browser scenarios, for what only a screen shows: one value to a line, each fully visible, red and circle on the alerting value only, the time on pointing and on tapping. |
| 38                  | A test of the pure second-stage rule, with the clock set.                                                                                      |
| 33 to 37, 39 to 43  | Browser scenarios on the built site against the Docker backend that also read the backend afterwards, to see what was saved and what was voided. |
| Fault 17            | Caught by the browser scenario for 25.                                                                                                         |
| Faults 18, 19, 21, 24, 25 | Caught by the tests of the grid function.                                                                                                |
| Faults 20, 22, 23   | Caught by the browser scenarios for 26 and 28.                                                                                                 |
| Fault 32            | Caught by the test of the second-stage rule.                                                                                                   |
| Faults 26 to 31, 33 to 38 | Caught by the browser scenarios for 33 to 42.                                                                                            |

As in the approved spec: nothing is compared with O3 or with either implementer's module, and the checks are written from this text by a session that does not read the module's code.

## What this would change in the approved spec

Only if approved. Until then the approved text stands as it is.

- **"What the user sees", item 3:** add "A cell can hold several values; see amendment 1, rules M1 to M9."
- **"What the user sees", item 9** ("'Birth recorded' with its time closes the record") becomes: "'End the record', with one of five reasons, closes the record."
- **"What is saved":** "'Pushing began' and 'Birth recorded' are each an observation holding a date and time" stays true; the ending's coded answer, the time she left and the place are added.
- **"Where it lives":** "With no active visit it says so and offers nothing to start" gains "and it notices a visit started while it is open".
- **Scenario 16** ("After 'Birth recorded' at 13:30, none at any time") and **scenario 21** ("After 'Birth recorded'") read "after the record is ended with a birth". Their meaning is unchanged.
- **Scenario 18's** last sentence, "A new FHR 140 at the same time shows beside it", becomes "shows in the same cell, on its own line". A check already written from the approved words would have to be looked at again by a checks session; this draft edits no check.
- **"Words":** "Labour record: … from the diagnosis of active labour to the birth" becomes "to its ending: a birth or a transfer".
- **Notes for the backend-friction list:** ending as started in error voids a whole record, which the REST API does one encounter or one observation at a time; if it stops half way the record is half voided, and the page must say so and offer to finish.

### "Not in this version"

- The line "**Birth outcome** beyond the time of birth, and anything about the newborn or the third stage" becomes: "**Birth outcome beyond the time and the mode of birth:** anything about the baby (alive or not, weight, condition), the third stage, blood loss, and why a caesarean or an assisted birth was done (that is written in the assessment and plan)."
- Added: "**Twins and more.** One time of birth is recorded."
- Added: "**A record of who attended the birth,** and anything about the woman after the record is closed."
- Added: "**Reopening a closed record to add observations,** other than by correcting a wrong ending."
- Added: "**A visit started or ended on another device while the page is open.** Rule V1 covers the same browser only."

## Not verified

1. **The printed Guide (Fig. 1) was read as text, not as a picture.** The text shows no field for a mode of birth, an outcome or a transfer. A small printed box that did not come through as text would have been missed.
2. **Whether the manual's sentence on "the most clinically significant value" applies to rows other than baseline FHR.** It is printed under baseline FHR only. Rule M7 treats every row the same way.
3. **The five reasons and their wording** are from no source. "Assisted vaginal birth (vacuum or forceps)" uses the manual's own words for the plan (Table 8), not a classification of births.
4. **Whether voiding an encounter in OpenMRS voids its observations in one call.** Not checked against the backend. Rule E6 says what must be true whichever it is.
5. **Whether O3's vitals page stops showing a voided observation at once.** Expected, not tried.
6. **The 5 seconds of rule V1** is from no source; it is "soon enough that the user does not reload".
7. **Whether the Guide is meant for twin and breech labours.** Not looked for in the manual.

## What I do not know

- **A visit ended while the page is open,** and a record whose visit has since ended: the approved spec does not say whether that record can still be read from the chart. Not settled here.
- **Observations timed after the ending.** A time of birth of 14:20 typed at 14:45 may leave an FHR recorded at 14:25 on the record. This draft keeps it and says nothing; whether the panel should point it out is open.
- **How tall a row gets in a long second stage.** FHR every 5 minutes is three lines a cell; a worrying spell could be six or more. Rule M4 lets the row grow. Whether that stays readable on a small tablet has not been tried.
- **Whether midwives will end the record at all,** or leave it open after the birth. An open record goes on showing "due" marks; nothing here closes a record by itself.
- **A woman who dies, or who leaves against advice.** Neither is among the five reasons.

## Three questions for the project owner

### 1. Is one "vaginal birth" enough, or are spontaneous and assisted kept apart?

- **A. Three kinds of birth: spontaneous vaginal, assisted vaginal (vacuum or forceps), caesarean** (recommended, and what this draft has). A ward's birth register keeps them apart, and the manual names both an assisted birth and a caesarean as plans a midwife or doctor writes down. It costs one more choice on a panel used once per labour.
- **B. Two: vaginal birth, caesarean birth.** Shorter, and closer to what was first suggested. Whether vacuum or forceps were used is then only in the free text of the assessment and plan, where nothing can count it.

### 2. When a record was started in error, what happens to the readings in it?

- **A. All of them are voided, always** (recommended, and what this draft has). The record may be on the wrong woman's chart, and then a blood pressure of 150/95 left in her vitals is dangerous. Everything stays readable, struck through, from the Labour care page. What it gives up: when the record was only started too early, on the right woman in the latent phase, true readings of her pulse and blood pressure leave her vitals page, and would have to be entered again there.
- **B. The panel asks which mistake it was.** "Wrong woman" voids everything; "not in active labour" closes the record and keeps the readings in her chart. Nothing true is lost. It asks a tired midwife one more question, and the wrong answer leaves another woman's readings in a chart.

### 3. For a caesarean, when does the record end?

- **A. At the birth, as for every birth** (recommended, and what this draft has). One rule: a birth ends the record, with the time of birth. The baby's heart rate can be recorded until then, in theatre if someone does. What it gives up: the ward midwife may not know the time of birth, and the record stays open, with "due" marks, until someone finds it out and comes back.
- **B. When the woman leaves for theatre.** The midwife closes the record as she hands over: "Caesarean: left for theatre at 13:55". The time of birth is then not in this record at all, and belongs to theatre's notes. It matches how a paper sheet is used, and loses the one fact a reader of a labour record most expects to find.
