# Labour care: amendment 3

**Status: approved by the project owner on 18 Dec 2026:** scenarios 61 to 72, the proposals marked P, and the three questions at the end, each as recommended. Its planted faults are 62 to 81. Nothing here is built yet. No check has been written or edited for it yet, and the test set-up is unchanged; the approved spec's table (rows 15 and 16) is edited by the checks session, with the checks that read it.

## Why

The module's test dictionary was written without looking for existing concepts. The project's rule is: an existing concept before a new one; CIEL (the community dictionary) first, then another standard dictionary, then a new concept. `docs/concepts.md` matched all 43 concept settings, and the project owner decided the twelve near fits on 18 Dec 2026 ("Decided by the project owner" there). This amendment turns that into what the module saves.

Two things follow that a change of settings alone cannot do:

1. **Twelve rows of the Guide are saved today as the Guide's letter code in a text observation** ("Y", "M++", "trace", "3/5"). An existing concept for those rows is coded, or a number. So the module must save a coded answer or a number, and a site must say which concept each answer is.
2. **"How the record ended" is one question with four answers today.** The existing "Method of delivery" lists ways of giving birth, and a transfer is not one. So a birth and a transfer are saved under different concepts.

Almost nothing changes on screen (see "What changes on screen").

## The concept for every setting

"CIEL n" is the community dictionary's concept number n. Its id in an OpenMRS dictionary is the number followed by "A"s to 36 characters, except where an id is written out. "Own" is a concept the site makes, of the datatype shown; where a standard code is named, the site's concept is mapped to it. Every CIEL number below was read on Open Concept Lab in the session that wrote this, or is in `docs/concepts.md`; the SNOMED CT and LOINC codes are those of `docs/concepts.md`.

**P** marks a proposal: a row the twelve decisions did not cover, proposed here by the owner's order. The project owner approves or changes each with this amendment.

| # | Setting | Saved under, after this amendment | Datatype | Answers, or limits |
|---|---|---|---|---|
| 1 | `activeLabourDiagnosed` | Own, mapped NARROWER-THAN CIEL 163444 "Labor start date and time" (decision 3) | Datetime | |
| 2 | `parity` | CIEL 1053 "Parity" | Numeric | whole numbers, 0 and over |
| 3 | `labourOnset` | **New.** Nothing exists (decision 12) | Coded | rows 4, 5 |
| 4 | `labourOnsetSpontaneous` | Own, SAME-AS SNOMED CT 84457005 "Spontaneous onset of labor" | answer | |
| 5 | `labourOnsetInduced` | Own, SAME-AS SNOMED CT 112070001 "Onset of labor induced"; CIEL 151750 "Induction of labor" kept as a related mapping | answer | |
| 6 | `rupturedMembranes` | CIEL 164900 "Status of fetal membranes" (decision 4) | Coded | rows 7, 8, 9 |
| 7 | `membranesNotRuptured` | CIEL 164899 "Intact fetal membranes" | answer | |
| 8 | `membranesRuptured` | CIEL 127244 "Ruptured membranes" | answer | |
| 9 | `membranesUnknown` | CIEL 1067 "Unknown" (not on CIEL's own answer list for 164900; a site adds it) | answer | |
| 10 | `rupturedMembranesAt` | CIEL 160710 "Antepartum rupture of membranes date/time" | Datetime | |
| 11 | `riskFactors` | **P.** Own, free text as today, with a related mapping to CIEL 160079 "Risk factors for current pregnancy". CIEL 160079 itself is coded and lists no answers; CIEL has no text concept for risk factors in pregnancy (searched again in this session: the only "risk factors (text)" is for drug overdose, CIEL 169160). See question 3. | Text | |
| 12 | `baselineFhr` | CIEL 1440 "Fetal heart rate" | Numeric | beats/min, whole numbers, **40 to 250** (see question 1) |
| 13 | `contractionsPer10Min` | CIEL 166529 "Frequency of uterine contractions within 10 minute period" | Numeric | whole numbers, 0 to 10 |
| 14 | `cervicalDilatation` | CIEL 162261 "Amount of cervical dilation" | Numeric | cm, whole numbers, 0 to 10 |
| 15 | `companion` | **New**, "Labour companion present" (decision 9) | Coded | Y `answerYes`, N `answerNo`, D `answerDeclined` |
| 16 | `painRelief` | Own, related mapping to SNOMED CT 397955000 "Analgesia in labor" (decision 8) | Coded | the same three |
| 17 | `oralFluid` | Own, related mapping to SNOMED CT 225579004 "Taking oral fluids" (decision 8) | Coded | the same three |
| 18 | `posture` | Own (decision 6) | Coded | SP `postureSupine`, MO `postureMobile` |
| 19 | `fhrDeceleration` | **P.** Own, SAME-AS SNOMED CT 364364001 "Characteristic of fetal heart deceleration". CIEL has no question. | Coded | N `decelerationNone`, E `decelerationEarly`, L `decelerationLate`, V `decelerationVariable` |
| 20 | `amnioticFluid` | CIEL 163446 "Visual inspection of amniotic fluid" (the table's near fit; decision 2 for the grades) | Coded | I, C, M+, M++, M+++, B: the six `amnioticFluid…` settings below |
| 21 | `fetalPosition` | Own, SAME-AS LOINC 11874-5 "Fetal position palpation" (decision 11) | Coded | A, P, T: the three `fetalPosition…` settings below |
| 22 | `caput` | Own, "Caput grade", NARROWER-THAN SNOMED CT 82729001 "Caput succedaneum" (decision 10) | Coded | 0 `gradeNone`, + `gradeOnePlus`, ++ `gradeTwoPlus`, +++ `gradeThreePlus` |
| 23 | `moulding` | **P.** CIEL 166527 "Fetal moulding score". Its four answers are the Guide's four values exactly. | Coded | the same four as caput |
| 24 | `pulse` | CIEL 5087 "Pulse" (as today) | Numeric | as the site's dictionary has it |
| 25 | `systolicBp` | CIEL 5085 (as today) | Numeric | as the site's dictionary has it |
| 26 | `diastolicBp` | CIEL 5086 (as today) | Numeric | as the site's dictionary has it |
| 27 | `temperature` | CIEL 5088 (as today) | Numeric | as the site's dictionary has it |
| 28 | `urineProtein` | CIEL 1875 "Urine protein (dipstick)" (decision 7) | Coded | negative `urineNegative`, trace `urineTrace`, + `gradeOnePlus`, ++ `gradeTwoPlus`, +++ `gradeThreePlus`, ++++ `gradeFourPlus`. CIEL's seventh answer, "Positive", is not offered. |
| 29 | `urineAcetone` | CIEL 161442 "Urine ketone test" (decision 7) | Coded | the same six |
| 30 | `contractionDuration` | **P.** Own, SAME-AS SNOMED CT 364274001 "Duration of uterine contraction". CIEL has none. | Numeric | seconds, whole numbers, 0 to 300 |
| 31 | `descent` | CIEL 166528 "Descent of fetal head in relation to ischial spines" (decision 1) | Numeric | whole numbers 0 to 5: the number of fifths palpable |
| 32 | `assessment` | CIEL 170029 "Assessment narrative", id `77a95a19-8eb0-4b93-8be2-a42f5754771d` | Text | |
| 33 | `plan` | CIEL 163104 "Treatment plan (text)" | Text | |
| 34 | `pushingBegan` | **P.** Own, SAME-AS SNOMED CT 249163006 "Onset of pushing (in labor)". CIEL has none. | Datetime | |
| 35 | `labourRecordEnded` | CIEL 5630 "Method of delivery" (decision 5). Births only from now on. | Coded | rows 36, 37, 38 |
| 36 | `recordEndedSpontaneousVaginalBirth` | CIEL 1170 "Spontaneous vaginal delivery" | answer | |
| 37 | `recordEndedAssistedVaginalBirth` | CIEL 118159 "Forceps or Vacuum Extractor Delivery" | answer | |
| 38 | `recordEndedCaesareanBirth` | CIEL 1171 "Cesarean section" | answer | |
| 39 | `recordEndedTransferred` | CIEL 159492 "Transferred out" (decision 5). From now on the answer to `disposition`, below, not to row 35. | answer | |
| 40 | `birthRecorded` | CIEL 5599 "Date of confinement" | Datetime | |
| 41 | `transferredAt` | CIEL 160649 "Date transferred out". It keeps the date only (tried, below); the time she left is the observation's own time. | Date | |
| 42 | `transferredTo` | CIEL 159495 "Transferred out to" | Text | |
| 43 | `voidedObservation` | **New**: the module's own bookkeeping. Nothing exists. | Text | |

### What a site must now set: 26 more settings

One for each answer, and one for the question a transfer is saved under. Like every concept setting, none has a default, and a site that has not set one sees it named and is not offered the record.

| Setting | Guide code | Concept |
|---|---|---|
| `answerYes`, `answerNo`, `answerDeclined` | Y, N, D (rows 1 to 3 of the Guide) | CIEL 1065 "Yes", CIEL 1066 "No", CIEL 167156 "Refused" (also named "Declined") |
| `postureSupine`, `postureMobile` | SP, MO | Own, SAME-AS SNOMED CT 40199007 "Supine body position"; own, SAME-AS SNOMED CT 160680006 "Fully mobile" |
| `decelerationNone`, `decelerationEarly`, `decelerationLate`, `decelerationVariable` | N, E, L, V | **P.** CIEL 1107 "None"; own, SAME-AS SNOMED CT 251674005; CIEL 167151 "Late fetal heart rate deceleration"; own, SAME-AS SNOMED CT 789258006 |
| `amnioticFluidIntact` | I | CIEL 164899 "Intact fetal membranes" (an answer of CIEL 163446) |
| `amnioticFluidClear` | C | **P.** CIEL 1115 "Normal" (an answer of CIEL 163446). See question 2. |
| `amnioticFluidMeconium1`, `…2`, `…3` | M+, M++, M+++ | CIEL 168727, 168728, 168729 "Meconium stained liquor, grade I, II, III" (decision 2); ids `4d97b5e9-c5d5-47f3-9a0c-a80d349c2e4a`, `373cd129-d4e0-41d9-9a96-c46999a4d200`, `dde32d78-e897-4838-90df-15e8d3b9872c` |
| `amnioticFluidBloodStained` | B | CIEL 155311 "Bloodstained amniotic fluid" (an answer of CIEL 163446) |
| `fetalPositionAnterior`, `fetalPositionPosterior`, `fetalPositionTransverse` | A, P, T | CIEL 164148 "Occiput anterior position"; own, SAME-AS SNOMED CT 37235006 "Occipitoposterior position"; **new** (found nowhere) |
| `gradeNone`, `gradeOnePlus`, `gradeTwoPlus`, `gradeThreePlus` | 0, +, ++, +++ (caput, moulding); +, ++, +++ (urine) | CIEL 1107 "None", CIEL 1362, 1363, 1364 "One plus", "Two plus", "Three plus" |
| `gradeFourPlus`, `urineNegative`, `urineTrace` | ++++, negative, trace | CIEL 1365 "Four plus", CIEL 664 "Negative", CIEL 1874 "Trace" |
| `disposition` | (a transfer) | **P.** CIEL 159488 "Disposition", a coded question whose CIEL answers include CIEL 159492 "Transferred out". Needed because "Transferred out" is an answer and the backend will not save an answer on its own (tried, below). Found on Open Concept Lab in this session. |

That makes 69 concept settings. Decided here, as an inside matter the project owner can overturn: answers with one meaning share one setting (`answerYes` serves three rows; `gradeOnePlus` serves caput, moulding and both urine rows), and "none" for decelerations has its own setting, apart from "none" for a grade, because a site may want different words for them.

One thing a site with CIEL should know: CIEL 166357 "Occiput posterior presentation" carries the same SNOMED CT code as decision 11's answer for P. A site may point `fetalPositionPosterior` at it. The test set-up follows the decision and makes its own.

## What changes in what is saved

- **Coded where it was the Guide's code as text (11 rows):** companion, pain relief, oral fluid, posture, FHR deceleration, amniotic fluid, fetal position, caput, moulding, urine protein, urine acetone. Each saves one coded observation: the row's concept, with the concept of the answer's setting as its value.
- **A number where it was text (1 row):** descent. "3/5" is saved as the number 3; "0/5" as 0; "5/5" as 5.
- **Unchanged in kind:** every number row, every date and time, the texts, labour onset and ruptured membranes (already coded with answer settings). Only the concepts they point at change, by settings.
- **The ending is split.**
  - A birth is one "Labour care" encounter holding method of delivery (`labourRecordEnded`, with one of the three birth answers) and the time of birth (`birthRecorded`). As today.
  - A transfer is one "Labour care" encounter holding `disposition` with the answer `recordEndedTransferred`; `transferredAt`, holding the date she left; and `transferredTo` if typed. Each of the three has the time she left as its time of observation. It holds no method of delivery and no time of birth.
  - **The time she left is read from the time of observation** of the `disposition` observation, because the existing concept for the date keeps no time. The date sent for `transferredAt` is the date on the clinic's clock.
  - A record is ended when its visit's "Labour care" encounters hold a live method of delivery or a live `disposition` whose answer is `recordEndedTransferred`.
  - Correcting an ending voids all of that ending's observations, as today.
- **Limits come from the dictionary too.** An existing number concept brings limits of its own, and the backend refuses a value outside them with no word of which value (tried, below). So when a form opens, the data folder reads the lowest and highest value each number concept accepts, and a value outside them is refused as it is typed, with the reason (rule D3). The module's own wide limits of plausibility stay; the narrower of the two applies.

### Rules (the module's own)

- **D1. One code, one answer.** Every code of a coded row has exactly one answer setting, and every answer setting of a row stands for exactly one code. Reading a record turns each answer back into its code through the same table. The table is in `src/clinical/`.
- **D2. Nothing is guessed.** An observation under a row's concept whose answer is none of that row's answer settings is shown in its cell by the dictionary's own name for it, marked as not one of the row's values. It is never hidden, never shown as one of the Guide's codes, and never counted as an alert, and the page says it was not checked against the Guide's alert (mockup 20).
- **D3. A value the site's dictionary would refuse is refused as typed, with the dictionary's limits in the reason,** and nothing is saved while it stands (mockup 21). A value inside both the dictionary's limits and the module's own is never refused, however alarming.
- **D4. The alert rules are unchanged** and still work on the Guide's codes. For the two urine rows the codes are now negative, trace, +, ++, +++, ++++, and the alert is still two plus or more: ++, +++ and ++++ alert; negative, trace and + do not.
- **D5. A missing answer setting stops the record,** exactly as a missing concept setting does today.
- **D6. The backend does not police answers** (tried, below: it accepts any concept as the answer to any coded question). So D1, D2 and D5 are the only guard against a wrong answer, and they are checked.

## What changes on screen

- **Urine protein and urine acetone** each offer six values: negative, trace, +, ++, +++, ++++. Today protein offers negative, trace, +, ++, "+++ and over", and acetone has no trace. The entry form says beside +++ and ++++ that both are the Guide's "+++ and over". The grid shows what was recorded. The "Alert" column still reads P++ and A++. (Mockups 19 and 20.)
- **A number the site's dictionary does not accept** is refused as it is typed, with the limits, for example "This site's dictionary accepts 40 to 250 for this row. 35 cannot be saved here." Today such a value passes the form and the save fails without a reason. (Mockup 21.)
- **An answer that is not one of a row's values** (rule D2) is a new state of a cell. It cannot come from the module's own forms. (Mockup 20.)
- **The page that names missing settings** can name 26 more. Its look is unchanged.
- **Nothing else changes for the user.** The supportive care, baby and labour progress rows offer and show the same codes. Descent still reads 5/5 to 0/5. The ending panel is the same one form with the same five reasons, the closed record's header reads the same, and a transfer still shows the time typed.

### Mockups

| Screen | Picture |
|---|---|
| 19. The entry form: urine offers trace and four plus | [mockups/19-urine-entry.png](mockups/19-urine-entry.png) |
| 20. The record: the urine rows, and an answer that is not one of the row's values | [mockups/20-urine-grid.png](mockups/20-urine-grid.png) |
| 21. A number the site's dictionary does not accept | [mockups/21-outside-dictionary-limits.png](mockups/21-outside-dictionary-limits.png) |

Drawn from [mockups/mockups-amendment-3.html](mockups/mockups-amendment-3.html), before anything is built. Every value is made up.

## Records already saved the old way

There is no real site, so **old test records are not converted, and the module does not read them.** A record saved before this amendment sits under the made-up concepts, which the new settings no longer name; on a test backend that still holds one, the page reads "No labour care record for this visit". Test backends are reset. No reason was found that they must be converted. If the module were ever in use at a real site before a change like this, a conversion would be needed; that is not this case.

## The test set-up

Not changed by this amendment's author. When the amendment is approved, the test set-up (the module's `test-backend/` files) is changed to this:

- **27 CIEL concepts are added**, each under its CIEL id, with its CIEL name, datatype, class, limits and answers, and a SAME-AS mapping to its CIEL number: 1053, 1440, 5599, 5630 (answers 1170, 118159, 1171), 1170, 1171, 118159, 127244, 159488 (answer 159492), 159492, 159495, 160649, 160710, 162261, 163104, 163446 (answers 164899, 1115, 168727, 168728, 168729, 155311), 164148, 164899, 164900 (answers 127244, 164899, 1067), 166527 (answers 1107, 1362, 1363, 1364), 166528, 166529, 167151, 168727, 168728, 168729, 170029. Ids are the number padded with "A"s, except 168727 to 168729 and 170029, written out above. The answer lists are the module's, which for 5630 and 163446 is shorter than CIEL's and for 164900 and 163446 adds answers CIEL's list lacks.
- **Used as the test backend already has them (15):** CIEL 1065, 1066, 1067, 167156, 1107, 1362, 1363, 1364, 1365, 664, 1874, 1115, 155311, 1875, 161442; and the four vital signs, as today.
- **21 concepts of the module's own**, each with a fixed id of its own:
  - **with no standard code at all (5):** `labourOnset`, `companion`, `voidedObservation` (the three `docs/concepts.md` found nothing for), and `posture` (the question) and `fetalPositionTransverse`, which the decisions make new;
  - **mapped to a standard code (16):** `activeLabourDiagnosed` (NARROWER-THAN CIEL 163444); `labourOnsetSpontaneous`, `labourOnsetInduced`, `postureSupine`, `postureMobile`, `fhrDeceleration`, `decelerationEarly`, `decelerationVariable`, `fetalPositionPosterior`, `contractionDuration`, `pushingBegan` (each SAME-AS the SNOMED CT code in the tables above); `fetalPosition` (SAME-AS LOINC 11874-5); `caput` (NARROWER-THAN SNOMED CT 82729001); `painRelief`, `oralFluid`, `riskFactors` (a related mapping each).
- **The 39 made-up entries go.** The two encounter types stay; encounter types are not in CIEL.
- **"Related mapping" on the test backend** is the map type "Associated with": the backend has SAME-AS, NARROWER-THAN and BROADER-THAN, and no "RELATED-TO" (read in this session). An inside matter, decided here.
- The test site's settings file names all 69 concept settings.

**Datatypes not stated above, read from CIEL on Open Concept Lab on 18 Dec 2026** (the project owner agreed they be added and checked): CIEL 164148, 167151, 168727, 168728 and 168729 are each datatype N/A, class Finding. Each is used here only as an answer, which N/A fits. CIEL 1170 is datatype Coded, class Finding, as CIEL has it. The set-up makes them so, and scenario 72's check looks.

## Tried against the Docker test backend

On 18 Dec 2026, on `openmrs/openmrs-reference-application-3-backend:3.8.0`, through its REST API, with short scripts. The observations and encounters made were voided afterwards; the concepts made stay on that one backend.

| Assumption | Result |
|---|---|
| A concept can be made through the REST API under a chosen id, with a SAME-AS mapping to its CIEL number. | **Tried and true.** CIEL 1440 was made as `1440AAAA…` with limits 40 to 250, units and two mappings (CIEL, SNOMED CT); read back whole; found again by `?source=CIEL&code=1440`. The reference term is made first, then the concept. 15 CIEL concepts and 2 of the module's own (one NARROWER-THAN a CIEL term, one SAME-AS a SNOMED CT term) were made this way. |
| Making the same concept twice is harmless. | **Tried and false.** A second `POST` with the same id answers HTTP 500, "Duplicate entry". The set-up must look first, as it does today. |
| A coded question can be made with its answers, including a concept CIEL types as "Boolean" (One plus to Four plus). | **Tried and true.** CIEL 166527 was made with None, One plus, Two plus, Three plus; an observation with "Three plus" saved and read back. |
| An answer can be added to a coded question that already exists (a site adding "Unknown" to CIEL 164900). | **Tried and false**, through REST: `POST /concept/<id>` with a longer `answers` list answers HTTP 400 (a cast error inside the backend). So the set-up gives a question its whole answer list when it makes it. A site would use the dictionary's own screens; not tried. |
| The backend refuses a coded observation whose answer is not on the question's answer list. | **Tried and false: it accepts it.** "Unknown" saved under CIEL 164900 when the list held only two others, and "Intact fetal membranes" saved as an answer to urine protein. Hence rules D1, D2, D5 and D6. |
| A date and time saved to CIEL 160649, a Date concept, is kept. | **Tried: the time is cut, without an error.** `2026-12-18T11:10:00.000+0000` reads back as `2026-12-18`. The date kept is the date as written in what was sent: `…T23:30:00.000-0500` and `…T00:30:00.000+0300` both read back as the 18th, though the first is the 19th and the second the 17th on the backend's own clock (UTC). The observation's own time keeps the minute. A plain `2026-12-18` is accepted too. |
| A Datetime concept (CIEL 5599) keeps the time. | **Tried and true.** |
| A number outside a concept's absolute limits is refused, and the message says which. | **Refused: tried and true. The message: false.** HTTP 400, "Invalid Submission", with `fieldErrors.valueNumeric` holding only the code `error.value.outOfRange.low` or `.high`: no words, no limits, and not which observation. Seen for FHR 30, 0 and 251 under CIEL 1440, descent 6 under CIEL 166528, pulse 240 and diastolic 160 on the test backend's own copies. A decimal to a whole-number concept is refused with words. |
| One refused value refuses the whole save. | **Tried and true.** An encounter with FHR 30 and descent 3 was refused, and the descent was not saved. |
| The limits can be read beforehand. | **Tried and true.** `GET /concept/<id>` returns `lowAbsolute`, `hiAbsolute`, `allowDecimal` and `units`. |
| Two concepts in one encounter for the ending. | **Tried and true.** One encounter with method of delivery = caesarean section and date of confinement; another with disposition = transferred out, date transferred out and transferred out to. Both saved and read back with each coded answer's id. |
| "Transferred out" (an answer, datatype N/A) can be saved by itself as an observation. | **Tried and false.** HTTP 400, `error.noValue`. Hence the `disposition` question. |
| Descent as a number 0 to 5 under CIEL 166528. | **Tried and true** for 3 and 0; 6 refused. |
| O3's own pages that read the dictionary's urine tests (the chart's results pages) show what the module saves. | **Not tried.** It is not something the module does, and no scenario leans on it. Worth a look when the module is built. |
| The whole 27 and 21 concepts through the real set-up script, and the site built with 69 settings. | **Not tried:** the set-up is not this session's to change. Scenario 72 is its check. |

## Scenarios

"The woman" is a made-up female patient with an active visit and an open labour record. "The backend holds" is read through the REST API afterwards, by the settings' names.

61. **A missing answer setting stops the record.** On a site with every setting but `answerDeclined`, the page names `concepts.answerDeclined` as not set and offers no record. The same for `disposition`.
62. **Supportive care is saved as coded answers.** Companion Y, pain relief N, oral fluid D and posture MO are recorded at 08:00. The backend holds four coded observations whose answers are the concepts of `answerYes`, `answerNo`, `answerDeclined` and `postureMobile`, and no text observation. The grid shows Y, N, D and MO; the N is an alert, as before.
63. **Every code comes back as itself.** For each of the eleven coded rows, every code the row offers is recorded, one after another. Each is in the backend as a coded observation with that code's own answer concept, no two codes of a row share one, and the grid shows each code as it was chosen. The alerts are those of the approved table: N, N, N, SP, L, M+++ and B, P and T, +++, +++, and the urine rows as scenario 64.
64. **Urine as the dipstick shows it.** Protein trace at 08:00, ++ at 09:00, ++++ at 10:00; acetone trace at 08:00, + at 09:00, +++ at 10:00. Both rows offer exactly negative, trace, +, ++, +++, ++++. The backend holds the answers of `urineTrace`, `gradeTwoPlus`, `gradeFourPlus`, `urineTrace`, `gradeOnePlus` and `gradeThreePlus`. The ++, ++++ and +++ are alerts; trace and + are not. The "Alert" column reads P++ and A++.
65. **Descent is saved as a number.** 3/5 at 08:00, 0/5 at 09:00, 5/5 at 10:00: the backend holds the numbers 3, 0 and 5 under `descent`, and no text. The grid shows 3/5, 0/5 and 5/5, and none is an alert.
66. **A birth is saved as a method of delivery.** Ended as a caesarean birth at 14:20: the backend holds `labourRecordEnded` with the answer of `recordEndedCaesareanBirth`, and `birthRecorded` at 14:20; it holds no `disposition`. The header reads as scenario 34.
67. **A transfer is saved apart.** Ended as transferred at 11:10 to "District hospital (made up)": the backend holds `disposition` with the answer of `recordEndedTransferred`, its time of observation 11:10; `transferredAt` holding that day's date; `transferredTo` holding the place. It holds no `labourRecordEnded` and no `birthRecorded`. The header reads "Record ended: transferred to District hospital (made up)" with 11:10, for the user who ended it and for a second user, and "Record observations" is not offered.
68. **A transfer just after midnight keeps its day.** With the clock at 00:40 on 19 Dec, ended as transferred at 00:20: the header reads 19 Dec, 00:20, and the backend's `transferredAt` reads 19 Dec.
69. **A wrong transfer is corrected.** After scenario 67 the ending is marked entered in error with a reason: the backend holds `disposition`, `transferredAt` and `transferredTo` as voided with that reason; the record is open; it can be ended as a spontaneous vaginal birth, and the backend then holds one live method of delivery and no live `disposition`.
70. **A number the dictionary does not accept is refused with the reason, and no other.** On the test backend, whose fetal heart rate concept accepts 40 to 250: 35 typed as FHR is refused as typed, the reason names 40 and 250, "Save" saves nothing and the form stays. 40 is accepted, saved, and is an alert. 250 is accepted and is an alert. Pulse 240, where the test backend's pulse accepts up to 230, is refused naming 230. After the backend's limit for one concept is changed, the form's reason follows it without a new build.
71. **An answer that is not one of the row's values is shown, not guessed.** An observation is added through the backend to one of her "Labour care" encounters: urine protein, with the dictionary's "Positive" as its answer, at 11:00. Its cell shows the dictionary's name for it, marked as not one of the row's values; it is not an alert and not in the list of alerts; the row's other values and alerts are as they were.
72. **The test set-up uses existing concepts.** On a fresh test backend, after the set-up: each of the 27 CIEL concepts is there under its CIEL id, with its CIEL datatype and a SAME-AS mapping to its CIEL number, and can be found by that mapping; each of the 16 mapped concepts of the module's own holds its mapping; every one of the 69 concept settings in the test site's settings file names a concept that exists; none of the 39 made-up ids exists. Run a second time, the set-up adds nothing and fails nothing.

## Planted faults

62. A coded row is saved as the Guide's letter in a text observation. (62)
63. D (the woman declines) is saved as "No". (62)
64. M++ is saved with the answer for M+++. (63)
65. A code is saved with its own answer but read back as its neighbour (E shown as L). (63)
66. Four plus is not an alert. (64)
67. Trace is an alert. (64)
68. Urine acetone does not offer trace. (64)
69. Descent is saved as text. (65)
70. Descent is saved upside down (3/5 as 2). (65)
71. A transfer is saved under method of delivery. (67)
72. A birth also saves a disposition. (66)
73. The time of a transfer is read from the date, so it reads 00:00. (67)
74. The date of a transfer is sent on the backend's clock, so a transfer just after midnight is saved as the day before. (68)
75. Correcting a transfer leaves its disposition live, so the record stays closed. (69)
76. The form's limits are written into the module, so 35 passes the form and the save fails with no reason. (70)
77. A value inside the dictionary's limits is refused (FHR 40). (70)
78. An answer that is not one of the row's values is left out of the grid. (71)
79. It is shown as the nearest of the Guide's codes, or as an alert. (71)
80. A missing answer setting is not named, and the record is offered. (61)

Fault for scenario 72, to be planted in the set-up and not in the module: a CIEL concept is made under an id of its own, or with no mapping. It is numbered 81.

## Check plan

| Scenarios | Kind |
|---|---|
| D1's table; the urine rows of the alert table; descent to a number and back | Pure tests in `src/clinical/`: every code of every coded row has one answer setting and no two share one; the round trip; ++, +++, ++++ alert and negative, trace, + do not, for both urine rows; 5/5 to 0/5 give 5 to 0 and back. |
| 61 | A browser scenario on a site given a settings file with one setting left out, the way scenarios 47 and 48 are given theirs. |
| 62 to 65 | Browser scenarios on the built site against the Docker backend that read the backend afterwards, by the settings' names. 63 records every code; it may be several tests. |
| 66 to 69 | Browser scenarios that read the backend afterwards; 67 with a second logged-in user; 68 with the clock set by the check. |
| 70 | A browser scenario that reads the concept's limits from the backend for what it expects, and one that changes a limit through the backend between two openings of the form, and puts it back. |
| 71 | A browser scenario that adds one observation through the backend. |
| 72 | A script-level check of the set-up against a fresh test backend, with no browser. |
| Faults 62 to 81 | Each caught by the scenario named beside it. |

Nothing is compared with O3. The checks session writes these from this amendment and the interface below, without reading the builder's code.

## What this changes in the approved spec, its amendments and the checks

Each change stands only when this amendment is approved. The checks session changes the checks named here at the project owner's word, and no others.

**The approved spec**

- **The observations table, rows 15 and 16, "Recorded as":** row 15 becomes "negative, trace, +, ++, +++, ++++"; row 16 becomes "negative, trace, +, ++, +++, ++++". "Alert when" stays "++ or more" for both. The table in the approved spec's file is edited at approval, because the module's alert table and a check are copied from it cell for cell.
- **"What is saved":** "values outside these wide limits" gains rule D3. "Settings" gains the answer settings.
- **Rule 5** (the Guide's letter codes are kept on screen in every language) is unchanged.
- **Amendment 1, "What is saved", first line** (one coded answer of four) is replaced by "The ending is split" above. Its "Dictionary" line is replaced by "The test set-up" above.

**Scenarios**

- **Scenario 37** (amendment 1): "the backend holds the coded answer 'transferred', the time she left and the place" becomes what scenario 67 says. Its on-screen half is unchanged.
- **Scenario 40**: unchanged; scenario 69 adds the same for a transfer.
- **Scenarios 7, 9, 10, 11, 34 and every other:** unchanged in what they ask. The values the existing checks type (FHR 60, for one) are inside the test backend's limits.

**Interface names**

- **Settings:** the 43 names are kept. Three keep their name and change their meaning: `labourRecordEnded` (births only), `recordEndedTransferred` (an answer to `disposition`), `transferredAt` (a date). 26 are new, named in "What a site must now set".
- **`src/clinical/alert-table.ts`:** for `urineProtein` and `urineAcetone`, `recordedAs` follows the table, and `rule` is `{ kind: 'coded', values: ['negative', 'trace', '+', '++', '+++', '++++'], alertValues: ['++', '+++', '++++'] }`. `printed` stays `P++` and `A++`. Every other line is unchanged, descent's `values` (`'5/5'` to `'0/5'`) included. `isAlert(key, value)` still takes the Guide's code.
- **New in `src/clinical/`, file `answers.ts`:** `ANSWER_SETTINGS`, for each of the eleven coded row keys an object from each code to its setting's name (`{ companion: { Y: 'answerYes', N: 'answerNo', D: 'answerDeclined' }, … }`, as the tables above); `descentNumber(code)` and `descentCode(number)`; `outsideDictionary(value, { low, high })`, true when the value is outside limits that are set.
- **On the page:** the fields, their names and their option values are unchanged (the Guide's codes), except that the two urine fields offer `negative`, `trace`, `+`, `++`, `+++`, `++++`. A value refused by rule D3 uses the existing `[data-labour-care-field-error="<name>"]`, with `data-reason="dictionary"`, `data-low` and `data-high`. An answer shown by rule D2 is a `span[data-labour-care-value]` with `data-unknown="true"`, `data-alert="false"` and the dictionary's name as its `data-value`. `[data-labour-care-missing-setting]` takes the new names (`concepts.answerYes`).
- **The test set-up's printed last line** counts the new entries; its words are unchanged.

**Existing checks that change, and only these**

- `checks/clinical/alerts.test.mts`, the two lines for rows 15 and 16: the value `'+++ and over'` goes; `'+++'` and `'++++'` are alerts; `'trace'` is a plain value for row 16 too.
- `checks/clinical/table.test.mts`: no edit; it reads the approved spec's table, which changes.
- `checks/browser/7-ending-a-record.scenario.ts`, scenario 37's read of the backend: the coded answer is looked for under `disposition`, `labourRecordEnded` is expected empty, and `transferredAt` is compared as a date. Where scenarios 33 and 39 expect that nothing was saved, `disposition` is expected empty too.
- `checks/browser/support.ts`: the table of endings names `disposition` as the question for a transfer; planted fault 26 (an ending saved with no reason) also strips `disposition`.
- `checks/README.md`, the line on the ending's settings.
- `checks/faults/plant.mjs`: no edit expected; fault 5 there names descent `'5/5'`, which stays the pure layer's value.

## What it gives up

1. **69 settings where there were 43.** A site has more to set before the record is offered, and a wrong answer setting is a wrong record. The backend will not catch it (rule D6); the page naming what is missing, and scenario 63, are the guard.
2. **A fetal heart rate under 40 or over 250 cannot be saved as a number** under the community dictionary's concept. Question 1.
3. **The date of a transfer is in the existing concept; its time is only on the observation.** Another tool reading "Date transferred out" sees the day and not the minute.
4. **Urine acetone gains "trace", which the paper Guide does not have,** and both rows gain "++++". The grid no longer reads "+++ and over".
5. **"Method of delivery" no longer says how every record ended.** A report of endings must read two concepts.
6. **Descent's concept is named for the ischial spines** and holds fifths palpable (decision 1). Sites are told.
7. **Old test records are not read.**
8. **21 concepts are still a site's own,** 16 of them tied to a standard code by a mapping. A mapping helps a person or a report find them; it does not make two sites' data the same.

## What I do not know

- **Whether a site may use the SNOMED CT codes** named here without a licence. `docs/concepts.md` took them from the openly published Global Patient Set and did not check.
- **How a site with a full CIEL dictionary gets the concepts** (an import, a subscription): the test set-up makes them one by one, which is not how a site would.
- **Whether CIEL will accept the additions this needs** (Unknown as an answer of 164900; the meconium grades as answers of 163446; an occiput transverse concept; a labour onset question; a companion question). Nobody has asked.
- **What O3's results pages do with urine observations saved by the module.** Not tried.
- **Reading limits costs calls** each time a form opens (one for each number concept, unless the backend can be asked for several at once). Not measured; it goes in `docs/backend-friction.md` when built.
- **Limits a site changes while a form is open** are not seen until the form opens again.
- **Whether every backend version cuts a date the same way.** Tried on one.
- **Whether "Associated with" is the right map type for a related mapping.** It is what the test backend offers.

## Three questions for the project owner

**All three answered by the project owner on 18 Dec 2026, each as recommended:**

1. Fetal heart rate stays under CIEL 1440, with its limits of 40 to 250.
2. "Clear" amniotic fluid is CIEL 1115 "Normal".
3. Risk factors stay free text, under a concept of the module's own with a related mapping to CIEL 160079.

The scenarios and the proposals marked P were approved the same day. The questions as they were put are kept below.

### 1. A fetal heart rate under 40 cannot be saved under the community dictionary's concept. Keep that concept?

CIEL 1440 "Fetal heart rate" accepts 40 to 250, and the backend refuses anything else. The approved spec lets the form take 0 to 300 and says the module never refuses a value because it is alarming.

- **Keep CIEL 1440 as it is (recommended).** It is the existing concept, it is what every other form at a site saves a fetal heart rate under, and the vital signs were decided the same way. The midwife is told as she types that 35 cannot be saved here and why (mockup 21); she can record what she heard in the assessment. Given up: a baseline under 40, or no heart heard, cannot be put in the grid as a number.
- **A concept of the module's own, accepting 0 to 300, mapped NARROWER-THAN CIEL 1440.** Every value can be recorded. Given up: the labour record's fetal heart rates are no longer under the concept other tools and reports read.

### 2. Is "clear" amniotic fluid the dictionary's "Normal"?

CIEL's amniotic fluid question lists "Normal" among its answers, and nothing named "clear". SNOMED CT has "Amniotic fluid clear" exactly.

- **CIEL 1115 "Normal" (recommended),** by the owner's order: it is CIEL's own answer for this question, and CIEL's partograph set uses it. Given up: the dictionary's word is "Normal" where the Guide's is "clear"; the screen still shows C.
- **A concept of the module's own, SAME-AS SNOMED CT 168090003 "Amniotic fluid clear".** The exact meaning, at the cost of one more concept that is not CIEL's, as was chosen for labour onset.

### 3. Risk factors: stay free text?

CIEL 160079 "Risk factors for current pregnancy" is coded and lists no answers. CIEL has no text concept for it.

- **Free text, as today, under a concept of the module's own with a related mapping to CIEL 160079 (recommended).** Nothing changes on screen. The Guide's own box for risk factors is free text. Given up: the risk factors cannot be counted or searched by kind.
- **A tick list under CIEL 160079.** A site would choose the list (previous caesarean, hypertension, and so on), and the start form would show ticks in place of the box. Countable, and the existing concept; but the list is a clinical decision nobody has made, and it would need its own mockup and scenarios.
