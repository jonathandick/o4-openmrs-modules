# Labour care: existing concepts for each setting

Written on 18 Dec 2026. For every concept setting of the module, this lists the existing concept that fits: in the test backend's dictionary; in the whole of CIEL, the community dictionary, as published on Open Concept Lab; and, for the settings CIEL has nothing for, in the other standard dictionaries Open Concept Lab serves. Every id and uuid below was read from one of those in one session; nothing is from memory. The rule this serves, in the project owner's order: a CIEL concept first; where CIEL has nothing, a concept of another standard dictionary; only then a new concept.

## How the search was done

**The test backend.** The Docker test backend of the O4 foundation, `openmrs/openmrs-reference-application-3-backend:3.8.0` (pinned by digest in the foundation's harness), started fresh. The module's test set-up had **not** been run on it, so none of the 39 made-up entries of `test-backend/labour-care-guide/test-dictionary.json` were there. Two ways, through its REST API only:

1. Its concept search (`/ws/rest/v1/concept?q=...`), with several words for each setting: British and American spellings, abbreviations and synonyms (listed at the end).
2. The whole dictionary (4,393 concepts, retired ones included), read page by page with every name and synonym in every locale, and searched with patterns such as `labou?r`, `f(o)?et(al|us)`, `contraction`, `dilat`, `membran`, `amnio|liquor`, `meconium`, `parity|para|gravid`, `deliver`, `caesar|cesar`, `occiput|presentation`, `caput|mould|mold`, `descent|station|fifths`, `decelerat`, `ketone|acetone`, `push|second stage`, `transfer|referr`, `error|void`. This finds a word anywhere in a name, which the first way does not.

For each candidate, the full concept was read (`?v=full`): datatype, class, units and absolute limits, answers, and the mappings the backend holds.

**CIEL.** Open Concept Lab's API, `GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, with the same words, plus words for the answers and a few more (partograph, labour care guide, pushing, time of birth, fifths palpable, occiput transverse). That was 392 searches, and none was refused or limited. Retired concepts were left out. For each candidate the full concept was read with its mappings (`?includeMappings=true`): datatype, class, units and limits, its answers (the "Q-AND-A" mappings, each answer read by id), its members if it is a set, and its other mappings. The API was used only to search and read.

**What "id" and "uuid" mean below.** A CIEL concept is named by its number ("CIEL 1440"). Its uuid in an OpenMRS dictionary is the number followed by "A"s to 36 characters (`1440AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`), except where a different uuid is given; those were read from the concept's `external_id`. A test-backend concept is given by its uuid, as read from the backend.

**Other standard dictionaries, for the 11 settings CIEL has nothing for.** Open Concept Lab's source list (`GET /sources/?q=<name>`) was searched for LOINC, SNOMED, ICD, ICHI, WHO, ANC, labour, maternal and partograph. These standard sources were found, and each was checked for content (`num_found` of its concept list):

| Source on Open Concept Lab | Concepts served | Searched |
|---|---|---|
| LOINC, `/orgs/Regenstrief/sources/LOINC/` | 246,211 | Yes |
| SNOMED CT Global Patient Set, `/orgs/SNOMED-International/sources/SNOMED-GPS/` | 378,553 | Yes |
| ICD-11 MMS, `/orgs/WHO/sources/ICD-11-WHO/` | 41,280 | Yes |
| ICD-10, `/orgs/WHO/sources/ICD-10-WHO/` | 12,635 | Yes |
| SNOMED CT (full), `/orgs/IHTSDO/sources/SNOMED-CT/` | 0 | **Could not:** the source holds no concepts on Open Concept Lab; the full SNOMED CT is distributed under licence. The Global Patient Set above is the part of SNOMED CT that SNOMED International publishes openly; whether a site's use of it needs a licence was not checked. |
| WHO ANC DAK, `/orgs/WHO/sources/ANC-DAK/` (and the copy `/orgs/openmrs/sources/ANCDAK/`) | 0 | **Could not:** no concepts served. |
| WHO ICHI, `/orgs/WHO/sources/WHO-ICHI/` | 0 | **Could not:** no concepts served. |

No WHO labour care guide or partograph source was found. Sources kept by single implementers or users (country dictionaries, test copies) were not searched: they are not standard dictionaries. Each of the 11 settings, and the answers still missing, went to the four searchable sources with the same words and more (87 searches to LOINC, 119 to the SNOMED CT Global Patient Set, 70 each to ICD-11 and ICD-10; none refused or limited); each candidate was then read in full. ICD-11 and ICD-10 classify diagnoses; neither had a question or an answer that fits these rows. LOINC and SNOMED CT concepts carry no OpenMRS datatype: a site would make a concept of its own with the datatype the module needs and map it SAME-AS to the LOINC or SNOMED CT code.

**Most CIEL concepts below are not in the test backend.** That dictionary holds about 4,400 of CIEL's concepts. Where CIEL has a concept and the test backend does not, replacing a made-up entry means the test set-up adds the CIEL concept, with its CIEL uuid and its CIEL mapping, in place of the made-up one.

## How to read "Fit"

- **Exact:** same meaning, same datatype, and units or answers that match what the module saves.
- **Near:** same meaning, but something differs (datatype, class, units, the answer list, or a narrower or wider meaning). What differs is said.
- **None found:** nothing has the meaning. Candidates that were looked at and turned down are named, with why.

How the module saves each row today decides what a swap takes:

- **Number, date and time, or free text:** a swap is a change of setting only.
- **Coded with answer settings** (labour onset, ruptured membranes, how the record ended): the module saves the answer setting's concept, so the question and each answer can be swapped by settings alone.
- **The Guide's letter codes** (companion, pain relief, oral fluid, posture, decelerations, amniotic fluid, fetal position, caput, moulding, urine protein, urine acetone, descent): the module saves the Guide's code as **text** ("Y", "M++", "trace", "3/5"). A coded concept, or a number, for one of these rows cannot be used by settings alone: the module would have to save a coded answer, or a number, with a setting for each answer. That is a change to the module and its spec, not made here.

## Table 1: every concept setting (43)

Settings in the order of `src/settings.ts`. "Guide row" numbers are those of the spec's observations table.

| # | Setting | What it records; what it needs as saved today | Test backend | CIEL (Open Concept Lab) | Best existing, in the owner's order |
|---|---|---|---|---|---|
| 1 | `activeLabourDiagnosed` | Start: when active labour was diagnosed. Datetime. | **None found.** Looked at: "Onset Date" `81a50873-81c8-4c2e-8892-b2cd635b704c` (Date, Finding, no mapping): any onset, and no time. | **Near: CIEL 163444 "Labor start date and time"**, Datetime, Finding; SNOMED CT 249123005. Labour's start, which is not the same moment as the diagnosis of active labour (5 cm or more). Also seen: CIEL 162194 "Active labor" (N/A, Finding), a state with no time. | CIEL (near) |
| 2 | `parity` | Start: parity. Numeric. | **None found.** No parity, para or gravida question. | **Exact: CIEL 1053 "Parity"**, Numeric, Question, units "# children", whole numbers, lowest 0; LOINC 11977-6, SNOMED CT 364325004, AMPATH 1053, PIH Malawi 1053. | CIEL |
| 3 | `labourOnset` | Start: how labour began. Coded; answers rows 4 and 5. | **None found.** Only diagnoses mention onset of labour. | **None found.** CIEL has "Method of induction of labor" (CIEL 168751, Coded Question, uuid `17b47d52-eb47-4199-91f5-27dc78c95adf`; answers mechanical, oxytocin, misoprostol, unknown), which asks *how* labour was induced, not *whether*. | **None anywhere searched** (answers: SNOMED CT, row 4 and Table 1b) |
| 4 | `labourOnsetSpontaneous` | Answer: spontaneous onset. | **None found.** | **None found.** "Normal labor" (CIEL 162193, Finding) is not the same as spontaneous onset. | SNOMED CT (GPS) |
| 5 | `labourOnsetInduced` | Answer: induced. | **None found.** | **Near: CIEL 151750 "Induction of labor"**, N/A, class Procedure; SNOMED CT 31208007, PIH 15113. Means "induced", but as a procedure. | CIEL (near) |
| 6 | `rupturedMembranes` | Start: whether the membranes have ruptured. Coded; answers rows 7 to 9. | **Near: "Spontaneous rupture of membranes"** `126069AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, Coded, Diagnosis; answers Yes, No, Unknown; CIEL 126069, SNOMED CT 169734005, ICD-10 P01.1. Only *spontaneous* rupture; class Diagnosis. | **Near: CIEL 164900 "Status of fetal membranes"**, Coded, Question; answers CIEL 127244 "Ruptured membranes" and CIEL 164899 "Intact fetal membranes". Same meaning; its list has no "unknown". Also seen: CIEL 163445 "Artificial rupture of membranes" (Coded Procedure, Yes/No/Unknown), only artificial rupture. | CIEL (near) |
| 7 | `membranesNotRuptured` | Answer: not ruptured. | **Near: "No"** `1066AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` (CIEL 1066), means "not ruptured" only as the answer to row 6's concept. | **Exact: CIEL 164899 "Intact fetal membranes"**, N/A, Finding; SNOMED CT 46914009. An answer of CIEL 164900. | CIEL |
| 8 | `membranesRuptured` | Answer: ruptured. | **Near: "Yes"** `1065AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` (CIEL 1065), as row 7. | **Exact: CIEL 127244 "Ruptured membranes"**, N/A, class Diagnosis; PIH Malawi 7786. An answer of CIEL 164900. | CIEL |
| 9 | `membranesUnknown` | Answer: not known whether ruptured. | **Exact: "Unknown"** `1067AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` (CIEL 1067, SNOMED CT 261665006). | **Exact: CIEL 1067 "Unknown"**, N/A, Misc; SNOMED CT 261665006. Not in CIEL 164900's answer list; a site would add it there. | CIEL |
| 10 | `rupturedMembranesAt` | Start: when the membranes ruptured. Datetime. | **None found.** | **Near: CIEL 160710 "Antepartum rupture of membranes date/time"**, Datetime, Finding. "Antepartum" may be read as before labour began; the module records any rupture before the record starts. | CIEL (near) |
| 11 | `riskFactors` | Start: risk factors, free text. Text. | **None found.** Looked at: "History of obstetrical complication (text)" `166633AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` (past complications only) and "Free text comment" `161011AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` (any comment). | **Near: CIEL 160079 "Risk factors for current pregnancy"**, **Coded**, Finding; OCL lists no answers for it. The module saves free text, so a module change is needed. | CIEL (near) |
| 12 | `baselineFhr` | Guide row 5: baseline fetal heart rate. Numeric, beats/min. | **None found.** Only a diagnosis, "Nonreassuring fetal heart rate pattern" (CIEL 168595). | **Exact: CIEL 1440 "Fetal heart rate"**, Numeric, Finding, beats/min, whole numbers, absolute 40 to 250 (the module allows 0 to 300); LOINC 55283-6, SNOMED CT 249043002, AMPATH 1857, PIH Malawi 7979. A member of CIEL's "World Health Organization partograph" set (CIEL 166532). | CIEL |
| 13 | `contractionsPer10Min` | Guide row 17: contractions per 10 minutes. Numeric, whole number. | **None found.** No concept has "contraction" in any name. | **Exact: CIEL 166529 "Frequency of uterine contractions within 10 minute period"**, Numeric, Question, whole numbers, 0 to 10; SNOMED CT 364270005. In the WHO partograph set. | CIEL |
| 14 | `cervicalDilatation` | Guide row 19: cervical dilatation. Numeric, cm. | **None found.** | **Exact: CIEL 162261 "Amount of cervical dilation"**, Numeric, Finding, cm, whole numbers, 0 to 10; SNOMED CT 289825001. In the WHO partograph set. | CIEL |
| 15 | `companion` | Guide row 1: companion, Y/N/D. Text code. | **None found.** | **None found.** "Supportive care" (CIEL 165995, Coded Question, no answers listed) and "Family support" (CIEL 163316, Procedure) are not a companion in labour. | **None anywhere searched** |
| 16 | `painRelief` | Guide row 2: pain relief, Y/N/D. Text code. | **None found.** | **None found.** "Analgesic administration" (CIEL 163206, N/A, Procedure) is the act, not a yes/no/declined question; "Pain management plan" (CIEL 162688) is a plan. | SNOMED CT (GPS) (near) |
| 17 | `oralFluid` | Guide row 3: oral fluid, Y/N/D. Text code. | **None found.** | **None found.** "Oral fluid intake in last 24 hours (mL)" (CIEL 162658, Numeric, mL) is a volume over a day, not whether she is drinking now. | SNOMED CT (GPS) (near) |
| 18 | `posture` | Guide row 4: posture, SP (supine) or MO (mobile). Text code. | **None found.** | **Near: CIEL 159633 "Body position"**, Coded, Finding; SNOMED CT 397155001; answers Fowler's position, Sitting, Standing, Recumbent, Unknown, Other. Same kind of question, but no "supine" and no "mobile" (recumbent is not only supine; standing is not mobile). A module change too (coded, where it saves text). | CIEL (near) |
| 19 | `fhrDeceleration` | Guide row 6: FHR deceleration, N/E/L/V. Text code. | **None found.** | **None found** for the question. Only one of the answers exists (Table 2). | SNOMED CT (GPS) |
| 20 | `amnioticFluid` | Guide row 7: amniotic fluid, I/C/M+/M++/M+++/B. Text code. | **None found.** Only diagnoses (meconium staining, bloodstained amniotic fluid). | **Near: CIEL 163446 "Visual inspection of amniotic fluid"**, Coded, Finding; SNOMED CT 366334007; answers Normal, Meconium staining, Bloodstained amniotic fluid, Intact fetal membranes. No grades of meconium in its list; CIEL 168726 "Meconium stained amniotic fluid (MSAF) classification" (Coded Question, uuid `e69de00e-7f7d-4de0-a119-9b48a8179523`) holds grades I to III. A module change too. In the WHO partograph set. | CIEL (near) |
| 21 | `fetalPosition` | Guide row 8: fetal position, A/P/T. Text code. | **None found.** | **None found** for the question. "Fetal presentation" (CIEL 160090) asks about the presenting part, and of the occiput positions holds only "Occiput anterior position"; "Fetal lie" (CIEL 162089) is longitudinal, transverse or oblique lie. Two of the three answers exist (Table 2). | LOINC (answers SNOMED CT) |
| 22 | `caput` | Guide row 9: caput, 0/+/++/+++. Text code. | **None found.** | **None found.** No concept has "caput" in its name. | SNOMED CT (GPS) (near) |
| 23 | `moulding` | Guide row 10: moulding, 0/+/++/+++. Text code. | **None found.** | **Near: CIEL 166527 "Fetal moulding score"**, Coded, Question; SNOMED CT 249076003; answers None, One plus, Two plus, Three plus: **the Guide's four values exactly.** Near only because the module saves text. In the WHO partograph set. | CIEL (near) |
| 24 | `pulse` | Guide row 11: the woman's pulse. Numeric, beats/min. | **Exact: "Pulse"** `5087AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, Numeric, beats/min, absolute 0 to 230 (module allows 300); CIEL 5087. Already used. | **Exact: CIEL 5087 "Pulse"**, the same concept; CIEL today sets absolute 0 to 300. | CIEL |
| 25 | `systolicBp` | Guide row 12. Numeric, mmHg. | **Exact: "Systolic blood pressure"** `5085AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, mmHg, absolute 0 to 250; CIEL 5085. Already used. | **Exact: CIEL 5085**, the same; CIEL today sets 0 to 300; LOINC 8480-6. | CIEL |
| 26 | `diastolicBp` | Guide row 13. Numeric, mmHg. | **Exact: "Diastolic blood pressure"** `5086AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, mmHg, absolute 0 to 150; CIEL 5086. Already used. | **Exact: CIEL 5086**, the same; CIEL today sets 0 to 200; LOINC 8462-4. | CIEL |
| 27 | `temperature` | Guide row 14. Numeric, °C, one decimal. | **Exact: "Temperature (c)"** `5088AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, DEG C, decimals, absolute 25 to 43; CIEL 5088. Already used. | **Exact: CIEL 5088 "Temperature (C)"**, the same; CIEL today sets 25 to 47. | CIEL |
| 28 | `urineProtein` | Guide row 15: negative/trace/+/++/+++ and over. Text code. | **Near: "Urine protein (dipstick)"** `1875AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, Coded, Test; CIEL 1875. As in the CIEL column. | **Near: CIEL 1875 "Urine protein (dipstick)"**, Coded, Test; LOINC 50949-7, SNOMED CT 271346009; answers Negative, Trace, One plus, Two plus, Three plus, Four plus, Positive. Coded where the module saves text (module change). The Guide's "+++ and over" is two answers here, and "Positive" is extra. In the WHO partograph set. | CIEL (near) |
| 29 | `urineAcetone` | Guide row 16: negative/+/++/+++ and over. Text code. | **Near: "Urine ketone test"** `161442AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, Coded, Test; CIEL 161442. As in the CIEL column. | **Near: CIEL 161442 "Urine ketone test"**, Coded, Test; SNOMED CT 271347000; answers Negative, Trace, One plus, Two plus, Three plus, Four plus. Coded where the module saves text (module change); "Trace" is extra, and "+++ and over" is two answers. Acetone is a ketone; same dipstick. In the WHO partograph set. | CIEL (near) |
| 30 | `contractionDuration` | Guide row 18: duration of contractions. Numeric, seconds. | **None found.** | **None found.** "Uterine contraction" (CIEL 163750, Coded, present or absent) and the general duration concepts are not the length of a contraction in seconds. CIEL's WHO partograph set has no duration either. | SNOMED CT (GPS) |
| 31 | `descent` | Guide row 20: fifths of the head palpable, 5/5 to 0/5. Text code. | **None found.** | **Near: CIEL 166528 "Descent of fetal head in relation to ischial spines"**, Numeric, Question, whole numbers 0 to 5; SNOMED CT 364611006. In the WHO partograph set, whose descent is fifths palpable, and 0 to 5 fits fifths; but its name says ischial spines, which is station, measured another way. A number where the module saves text (module change). | CIEL (near) |
| 32 | `assessment` | The assessment written after an alert. Text. | **Exact: "Assessment"** `13f82aece2cd4e3bbb950140e6cbffce`, Text, Question, **no mapping held** (not a CIEL concept). | **Exact: CIEL 170029 "Assessment narrative"**, Text, Question, uuid `77a95a19-8eb0-4b93-8be2-a42f5754771d`; LOINC 51848-0. | CIEL |
| 33 | `plan` | The plan written after an alert. Text. | **Exact: "Plan"** `2ad20b043cf54dd48e698e1c8e231c99`, Text, Question, **no mapping held** (not a CIEL concept). | **Exact: CIEL 163104 "Treatment plan (text)"**, Text, Question; LOINC 18776-5. | CIEL |
| 34 | `pushingBegan` | When pushing began (second stage). Datetime. | **None found.** | **None found.** "Second stage of labor" (CIEL 163506) and "Stage of labor" (CIEL 163511) are states, with no time. | SNOMED CT (GPS) |
| 35 | `labourRecordEnded` | How the record ended. Coded; answers rows 36 to 39. | **None found.** | **Near: CIEL 5630 "Method of delivery"**, Coded, Question; AMPATH 5630, PIH Malawi 5630; answers Spontaneous vaginal delivery, Vacuum extractor delivery, Forceps delivery, Forceps or Vacuum Extractor Delivery, Breech delivery, Cesarean section, Emergency caesarean section, Other, Unknown. Has no "transferred", since a transfer is not a way of giving birth; it has more answers than the module's four. | CIEL (near) |
| 36 | `recordEndedSpontaneousVaginalBirth` | Answer: spontaneous vaginal birth. | **None found.** | **Exact: CIEL 1170 "Spontaneous vaginal delivery"**, Coded, Finding; SNOMED CT 48782003, AMPATH 1170. An answer of CIEL 5630. | CIEL |
| 37 | `recordEndedAssistedVaginalBirth` | Answer: assisted vaginal birth. | **None found.** | **Exact: CIEL 118159 "Forceps or Vacuum Extractor Delivery"**, N/A, Procedure. An answer of CIEL 5630. (CIEL 5630 also has vacuum and forceps apart: CIEL 159260 and 159901.) | CIEL |
| 38 | `recordEndedCaesareanBirth` | Answer: caesarean birth. | **Near: "Delivery by cesarean section"** `155884AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, N/A, Diagnosis; CIEL 155884; its ICD-10 mapping (Z98.8) reads as a past state. | **Exact: CIEL 1171 "Cesarean section"**, N/A, Procedure; SNOMED CT 11466000, AMPATH 1171. An answer of CIEL 5630. | CIEL |
| 39 | `recordEndedTransferred` | Answer: transferred to another facility. | **None found.** "Internal facility transfer/referral" `dc98ea48-66e9-4b2a-8533-3833f8200d06` is within the facility. | **Exact: CIEL 159492 "Transferred out"**, N/A, Misc; PIH 1744. Not an answer of CIEL 5630 (see row 35). | CIEL |
| 40 | `birthRecorded` | Date and time of birth. Datetime. | **None found.** "Estimated date of confinement" `5596AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` is the expected date. | **Exact: CIEL 5599 "Date of confinement"**, Datetime, Question; AMPATH 5599. "Confinement" here is the birth. | CIEL |
| 41 | `transferredAt` | Time she left for another facility. Datetime. | **None found.** | **Near: CIEL 160649 "Date transferred out"**, **Date**, Finding. A date with no time; the module saves a date and time. Whether the backend keeps or refuses the time was not tried. | CIEL (near) |
| 42 | `transferredTo` | Where she was transferred to. Text. | **None found.** "Internal transfer location (text/code)" `731318a6-9fa9-4f68-97a9-5bd4cbc707f7` is a place inside the facility. | **Exact: CIEL 159495 "Transferred out to"**, Text, Question; PIH 3003. | CIEL |
| 43 | `voidedObservation` | Bookkeeping: the id of an observation marked entered in error. Text. | **None found.** "Entered in error report status" `162983AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` is a status, not a question that holds an id. | **None found.** The same status concept (CIEL 162983) and "Data entry error, deleted" (CIEL 163133) are words, not a place for an id. This concept is the module's own workaround (`docs/backend-friction.md`). | **None anywhere searched** |

## Table 1b: the 11 settings CIEL has nothing for, in the other standard dictionaries

| # | Setting | Best match outside CIEL | Fit |
|---|---|---|---|
| 3 | `labourOnset` | No question found. LOINC 73774-2 "Onset of labor [US Standard Certificate of Live Birth]" (scale Nom) asks something else: its answers are premature rupture of membranes, precipitous labor, prolonged labor, none of the above. SNOMED CT has the answers (rows 4 and 5) but no question for them. | **None found anywhere searched** |
| 4 | `labourOnsetSpontaneous` | SNOMED CT 84457005 "Spontaneous onset of labor" (finding). (For row 5, SNOMED CT 112070001 "Onset of labor induced" (finding) fits exactly too, better than CIEL's near "Induction of labor"; by the owner's order CIEL's comes first.) | **Exact** |
| 15 | `companion` | Nothing about a companion in labour. SNOMED CT "Companion" (62071000) is an occupation; LOINC "Partner/Companion" (LA34538-1) is a relationship answer. | **None found anywhere searched** |
| 16 | `painRelief` | SNOMED CT 397955000 "Analgesia in labor" (procedure). The act of giving analgesia, not a yes/no/declined question. | **Near** |
| 17 | `oralFluid` | SNOMED CT 225579004 "Taking oral fluids" (finding), with 161845002 "Not taking fluids" and 789022006 "Refusing fluids" (findings). Findings, one for each answer, not a question with answers; "refusing" is close to the Guide's "declines". | **Near** |
| 19 | `fhrDeceleration` | SNOMED CT 364364001 "Characteristic of fetal heart deceleration" (observable entity), the question. Answers: 251674005 "Early fetal heart deceleration", 251675006 "Late fetal heart deceleration" (the same as CIEL 167151), 789258006 "Variable fetal heart decelerations" (findings); for "none", CIEL 1107 "None". | **Exact** |
| 21 | `fetalPosition` | LOINC 11874-5 "Fetal position palpation" (scale Nom; component fetal position, method palpation), the question; LOINC gives it no answer list. Answers: SNOMED CT 90381008 "Occipitoanterior position" (also CIEL 164148), 37235006 "Occipitoposterior position"; occipitotransverse: none found. | **Exact** for the question; one answer missing |
| 22 | `caput` | SNOMED CT 82729001 "Caput succedaneum" (disorder): present or not, with no grade (the Guide records 0, +, ++, +++). | **Near** |
| 30 | `contractionDuration` | SNOMED CT 364274001 "Duration of uterine contraction" (observable entity). No units in SNOMED CT; the site's concept sets seconds. | **Exact** |
| 34 | `pushingBegan` | SNOMED CT 249163006 "Onset of pushing (in labor)" (observable entity). (Also 249160009 "Onset of second stage of labor", which the Guide does not use; spec, "Not verified" 4.) | **Exact** |
| 43 | `voidedObservation` | SNOMED CT 723510000 "Entered in error" (qualifier value) is a word, not a place for an observation's id. | **None found anywhere searched** |

## Table 2: answers the Guide's coded rows would need

Not settings today: these rows save the Guide's code as text. If a later change saves them as coded answers, these are the existing concepts that would serve. Test backend and CIEL agree where both have the concept, since the test backend's copies carry CIEL's numbers.

| Code | Guide row(s) | Test backend | CIEL | Outside CIEL, where CIEL has none or a near one |
|---|---|---|---|---|
| Y | 1, 2, 3 | Exact: "Yes" `1065AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | Exact: CIEL 1065 "Yes" | |
| N | 1, 2, 3 | Exact: "No" `1066AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | Exact: CIEL 1066 "No" | |
| D (woman declines) | 1, 2, 3 | Exact: "Refused", also named "Declined", `167156AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | Exact: CIEL 167156 "Refused" (SNOMED CT 443390004) | |
| SP (supine) | 4 | None found | None found (CIEL 159633's "Recumbent" is wider) | Exact: SNOMED CT 40199007 "Supine body position" (finding); LOINC LA16254-7 "Supine" (answer) |
| MO (mobile) | 4 | None found | None found | Near: SNOMED CT 160680006 "Fully mobile" (finding); LOINC LA33035-9 "Mobile" (answer, no stated context) |
| N (no deceleration) | 6 | Exact: "None" `1107AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | Exact: CIEL 1107 "None" | |
| E (early) | 6 | None found ("Early" `5c3ce9c9-75bd-4730-8878-08c03ec02e9d` is a general word about timing, no mapping) | None found (CIEL 167971 "Early" is a general word) | Exact: SNOMED CT 251674005 "Early fetal heart deceleration" (finding) |
| L (late) | 6 | None found ("Late" `90af4b72-442a-4fcc-84c2-2bb1c0361737`, a general word, no mapping) | Exact: CIEL 167151 "Late fetal heart rate deceleration", Finding; SNOMED CT 251675006 | |
| V (variable) | 6 | None found | None found | Exact: SNOMED CT 789258006 "Variable fetal heart decelerations" (finding) |
| I (intact) | 7 | None found | Exact: CIEL 164899 "Intact fetal membranes" (also an answer of CIEL 163446) | |
| C (clear) | 7 | None found | Near: CIEL 1115 "Normal", as an answer of CIEL 163446; or CIEL 170330 "Clear appearance" (uuid `903e21bc-040f-454d-ac28-82e397e19cb0`), a general word | Exact: SNOMED CT 168090003 "Amniotic fluid clear" (finding) |
| M+, M++, M+++ | 7 | Near: "Meconium staining" `134488AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, no grades | Exact: CIEL 168727, 168728, 168729 "Meconium stained liquor, grade I / II / III" (uuids `4d97b5e9-c5d5-47f3-9a0c-a80d349c2e4a`, `373cd129-d4e0-41d9-9a96-c46999a4d200`, `dde32d78-e897-4838-90df-15e8d3b9872c`), whether the Guide's +, ++, +++ are grades I to III being a clinician's call | |
| B (blood-stained) | 7 | Exact: "Bloody", also named "Blood-stained", `1077AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`; or "Bloodstained amniotic fluid" `155311AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | Exact: CIEL 155311 "Bloodstained amniotic fluid" (an answer of CIEL 163446) | |
| A (occiput anterior) | 8 | None found | Exact: CIEL 164148 "Occiput anterior position", Finding | |
| P (occiput posterior) | 8 | None found | Near: CIEL 166357 "Occiput posterior presentation", Finding; SNOMED CT 37235006 ("presentation" in the name) | Exact: SNOMED CT 37235006 "Occipitoposterior position" (finding) |
| T (occiput transverse) | 8 | None found | None found | None found (SNOMED CT GPS and LOINC searched) |
| 0 | 9, 10 | Exact: "None" `1107AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` or "Absent" `163747AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | Exact: CIEL 1107 "None" (the answer CIEL 166527 uses) | |
| +, ++, +++ | 9, 10, 15, 16 | Exact: "One plus", "Two plus", "Three plus" `1362AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, `1363AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, `1364AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | Exact: CIEL 1362, 1363, 1364 | |
| +++ and over | 15, 16 | Near: Three plus and "Four plus" `1365AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, two answers for one code | Near: CIEL 1364 and 1365, the same | |
| negative | 15, 16 | Exact: "Negative" `664AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | Exact: CIEL 664 "Negative" | |
| trace | 15 | Exact: "Trace" `1874AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` | Exact: CIEL 1874 "Trace" | |
| 5/5 to 0/5 | 20 | None found | None found as answers; CIEL 166528 (row 31) takes a number | None found (SNOMED CT GPS and LOINC searched) |

## Summary

**Of the 43 concept settings:**

| | Test backend | CIEL | Best existing, in the owner's order (CIEL, then another standard dictionary) |
|---|---|---|---|
| Exact | 7 | 19 | 24 (19 CIEL, 4 SNOMED CT, 1 LOINC) |
| Near | 6 | 13 | 16 (13 CIEL, 3 SNOMED CT) |
| None found | 30 | 11 | 3 |

- **Exact in CIEL (19):** parity; intact membranes, ruptured membranes, unknown; fetal heart rate; contractions per 10 minutes; cervical dilatation; pulse, systolic, diastolic, temperature; assessment; plan; spontaneous vaginal delivery, forceps or vacuum delivery, caesarean section, transferred out; date of confinement (birth); transferred out to.
- **Near in CIEL (13):** labour start date and time (for active labour diagnosed); induction of labour; status of fetal membranes; antepartum rupture of membranes date/time; risk factors for current pregnancy (coded); body position (for posture); visual inspection of amniotic fluid; fetal moulding score; urine protein; urine ketone; descent of the fetal head; method of delivery (no "transferred"); date transferred out (no time).
- **CIEL has nothing; another standard dictionary has (8):** exact: spontaneous onset of labour (SNOMED CT 84457005), characteristic of fetal heart deceleration (SNOMED CT 364364001, with early, late and variable as answers), fetal position by palpation (LOINC 11874-5, with occipitoanterior and occipitoposterior from SNOMED CT), duration of uterine contraction (SNOMED CT 364274001), onset of pushing in labour (SNOMED CT 249163006); near: analgesia in labour (SNOMED CT 397955000, a procedure), taking oral fluids (SNOMED CT 225579004, findings), caput succedaneum (SNOMED CT 82729001, no grade).
- **None found anywhere searched (3):** `labourOnset` (the question; its answers exist in SNOMED CT), `companion`, `voidedObservation` (the module's own bookkeeping). These are the only settings for which a new concept is needed.

CIEL's own "World Health Organization partograph" set (CIEL 166532) has members for fetal heart rate, contractions per 10 minutes, cervical dilation, amniotic fluid, moulding, descent, urine protein and ketone, pulse and blood pressure; it has none for the Guide's supportive care rows, decelerations, fetal position, caput, contraction duration or pushing.

**Made-up entries in `test-dictionary.json` that an existing concept would replace: 36 of 39.**

- **From CIEL, exact, by a change of setting alone (15):** `parity`, `membranesNotRuptured`, `membranesRuptured`, `membranesUnknown`, `baselineFhr`, `contractionsPer10Min`, `cervicalDilatation`, `assessment`, `plan`, `recordEndedSpontaneousVaginalBirth`, `recordEndedAssistedVaginalBirth`, `recordEndedCaesareanBirth`, `recordEndedTransferred`, `birthRecorded`, `transferredTo`. The test set-up would add each CIEL concept; `membranesUnknown` needs nothing added, since the test backend already has CIEL 1067.
- **From CIEL, near, by a change of setting alone (6):** `activeLabourDiagnosed`, `labourOnsetInduced`, `rupturedMembranes`, `rupturedMembranesAt`, `labourRecordEnded`, and `transferredAt` (a date without a time; whether the backend takes the module's date and time for it was not tried).
- **From CIEL, near, only with a change to the module (7)**, because it saves text where the concept is coded or a number: `riskFactors`, `posture`, `amnioticFluid`, `moulding`, `urineProtein`, `urineAcetone`, `descent`.
- **From SNOMED CT or LOINC (8):** the site's own concept, of the datatype the module needs, mapped SAME-AS to the code: `labourOnsetSpontaneous`, `contractionDuration`, `pushingBegan` by a change of setting alone; `fhrDeceleration`, `fetalPosition`, `painRelief`, `oralFluid`, `caput`, which today hold the Guide's letter code as text, either as a text question mapped to the standard code, or, to use the standard answers, with a change to the module.
- **Still needing a new concept (3):** `labourOnset`, `companion`, `voidedObservation`.

**For a clinician to look at, because the fit is near and not exact:**

1. **Active labour diagnosed** (row 1): CIEL has "Labor start date and time". Is the moment the record starts (active labour, 5 cm or more) the same as "labour start" for a midwife, or a different time?
2. **Ruptured membranes** (rows 6 to 10): CIEL's "Status of fetal membranes" (ruptured or intact) fits better than the test backend's "Spontaneous rupture of membranes"; it has no "unknown". The time concept is "*Antepartum* rupture of membranes date/time": acceptable for a rupture during labour, before the record starts?
3. **Descent** (row 31): CIEL's partograph descent is a number 0 to 5, but named "in relation to ischial spines" (station), not fifths palpable above the brim. Which does it mean? No standard dictionary searched has the fifths as answers.
4. **Meconium grades** (Table 2): are the Guide's M+, M++, M+++ the same as grades I, II and III?
5. **Method of delivery** (rows 35 to 39): CIEL's question lists ways of giving birth, and a transfer is not one. Use CIEL 5630 for births and keep the transfer apart, or keep the module's own question with CIEL answers?
6. **Posture** (row 18): CIEL's "Body position" has no supine and no mobile; SNOMED CT has "Supine body position" and "Fully mobile". Is "fully mobile" what the Guide means by MO?
7. **Urine** (rows 28, 29): the dipstick concepts have Trace and Four plus; the Guide reads "+++ and over" as one value and has no trace for acetone.
8. **Supportive care rows** (rows 15 to 17): SNOMED CT has "Analgesia in labor" (a procedure) and "Taking oral fluids", "Not taking fluids", "Refusing fluids" (findings), but no question with yes, no and declined; nothing at all for a companion. Is "refusing fluids" the Guide's "declines"?
9. **Caput** (row 22): SNOMED CT's "Caput succedaneum" is present or absent; the Guide grades it 0 to +++. A site would keep the grade as its own answers.
10. **Fetal position** (row 21): occiput transverse was not found in any standard dictionary searched.
11. **Labour onset** (rows 3 to 5): SNOMED CT has "Spontaneous onset of labor" and "Onset of labor induced", exact, but no question that takes them; CIEL has only "Induction of labor", a procedure, for the second. The owner's order puts CIEL's first; the SNOMED CT pair reads better as answers.
12. **Vital signs** (rows 24 to 27): the test backend's copies have narrower absolute limits than CIEL has today (pulse 230 against 300, systolic 250 against 300, diastolic 150 against 200, temperature 43 against 47). The module's limits of plausibility are pulse and both pressures 300, temperature 45. So on the test backend, and for diastolic pressure on CIEL too, an extreme value the form accepts is refused by the backend. Not a reason to change concept; a reason to know where a refusal comes from.

**Not concepts, but seen:** the test backend has no encounter type for labour or delivery (it has "Transfer" and "Intra-Hospital Transfer", among others), so the two made-up encounter types "Labour care" and "Labour care corrections" have nothing to replace them. Encounter types are not in CIEL.

## Decided by the project owner, 18 Dec 2026

The twelve near fits above were put to the project owner, a physician, with a recommendation for each. All twelve recommendations were accepted. None is built yet: the swaps by a change of setting go into the test set-up, and the rows the module must save differently go into an amendment to the spec.

1. **Descent** (row 31): CIEL 166528, saving the number of fifths palpable (0 to 5). Its name says "ischial spines"; it is in CIEL's WHO partograph set, whose descent is fifths. Sites are told of the name.
2. **Meconium** (Table 2): the Guide's M+, M++, M+++ are saved as CIEL's grades I, II and III (CIEL 168727, 168728, 168729).
3. **Active labour diagnosed** (row 1): not CIEL 163444 "Labor start date and time". A concept of the module's own, mapped NARROWER-THAN to it: labour's start and the diagnosis of active labour are different moments, and the Guide's alert clocks run from the second.
4. **Ruptured membranes** (rows 6 to 10): CIEL 164900 "Status of fetal membranes", with CIEL 127244 (ruptured), CIEL 164899 (intact) and CIEL 1067 (unknown) as a third answer. The time: CIEL 160710 "Antepartum rupture of membranes date/time".
5. **How the record ended** (rows 35 to 39): split. A birth is saved under CIEL 5630 "Method of delivery" with CIEL 1170, 118159 or 1171; a transfer is saved apart, as CIEL 159492 "Transferred out". The screen may still show one form.
6. **Posture** (row 18): a concept of the module's own, with SNOMED CT 40199007 "Supine body position" and SNOMED CT 160680006 "Fully mobile" as its answers. Not CIEL 159633 "Body position".
7. **Urine protein and acetone** (rows 28, 29): CIEL 1875 and CIEL 161442, and the midwife records what the dipstick shows, trace and four plus included. The Guide's alert is unchanged (two plus or more); three plus and four plus both show under the Guide's "+++ and over".
8. **Pain relief and oral fluid** (rows 16, 17): a question of the module's own for each, with CIEL 1065 (yes), CIEL 1066 (no) and CIEL 167156 (refused, also named declined); each question mapped as related to SNOMED CT 397955000 and 225579004.
9. **Companion** (row 15): a new concept, "Labour companion present", with the same three answers. Nothing exists for it in any dictionary searched.
10. **Caput** (row 22): a concept of the module's own, "Caput grade", mapped NARROWER-THAN to SNOMED CT 82729001, with CIEL 1107 (none) and CIEL 1362, 1363, 1364 (one, two, three plus) as answers.
11. **Fetal position** (row 21): LOINC 11874-5 for the question; CIEL 164148 (occiput anterior), SNOMED CT 37235006 (occipitoposterior) and one new answer for occiput transverse, found nowhere.
12. **How labour began** (rows 3 to 5): a new question, with SNOMED CT 84457005 "Spontaneous onset of labor" and SNOMED CT 112070001 "Onset of labor induced" as its answers. This departs from "CIEL first" for the induced answer, knowingly: CIEL 151750 "Induction of labor" is a procedure, and is kept as a related mapping.

The vital signs' limits (point 12 of the list above) need no decision: the concepts stay, and a value the backend refuses is shown to the user as a failed save.

Not put to the project owner, and for the amendment to settle: risk factors (row 11), free text today, where CIEL 160079 is coded with no answers listed; fetal heart deceleration (row 19), where SNOMED CT has the question and all three answers; moulding (row 23), where CIEL 166527 matches the Guide's four values exactly; contraction duration (row 30) and pushing began (row 34), exact in SNOMED CT.

## Search words used, by row

The same words went to the test backend and to CIEL; CIEL also had the extra words named under "How the search was done". For the 11 settings CIEL lacks, LOINC, the SNOMED CT Global Patient Set, ICD-11 and ICD-10 had these words and more (for example: spontaneous onset of labour, labor companion, support person present, analgesia in labor, taking oral fluids, characteristic of fetal heart deceleration, occipitoanterior, occipitotransverse, caput succedaneum, degree of caput, uterine contraction duration, onset of pushing, entered in error).

1. active labour, active labor, labour diagnosed, onset of labour, onset of labor, labor onset date, date of labour, start of labour, labour start, labor start time, active phase
2. parity, para, number of births, births, gravida, obstetric history, number of deliveries, live births
3. labour onset, labor onset, onset of labor, induction of labour, induced labor, spontaneous labor, type of labour, mode of onset, labor type
4. spontaneous, spontaneous labor, spontaneous onset
5. induced, induction, induction of labor, labor induction, induced labour
6. membranes, rupture of membranes, ruptured membranes, amniotic membranes, membrane status, PROM, premature rupture
7. intact, membranes intact, not ruptured, intact membranes
8. ruptured, membranes ruptured, rupture of membranes
9. unknown, not known, uncertain
10. rupture of membranes date, time of rupture, membranes ruptured date, date of rupture, rupture time, hours since rupture, duration of rupture
11. risk factors, risk factor, obstetric risk, high risk pregnancy, pregnancy risk, danger signs, clinical notes, comment
12. fetal heart rate, foetal heart rate, FHR, fetal heart, heart rate fetal, baseline fetal, fetal heart beat, fetal heart tones, fetal heart sounds, foetal heart
13. contractions, uterine contractions, contraction frequency, contractions per 10, frequency of contractions, uterine activity
14. cervical dilatation, cervical dilation, cervix, dilatation, dilation, cervical os, vaginal examination, cervical exam
15. companion, labour companion, birth companion, support person, birth support, accompanied, labor companion
16. pain relief, analgesia, analgesic, pain management, epidural, pain control, labour analgesia
17. oral fluid, oral fluids, oral intake, fluid intake, drinking, hydration, oral hydration
18. posture, position, mobile, supine, ambulation, maternal position, mobility, birth position
19. deceleration, decelerations, late deceleration, early deceleration, variable deceleration, fetal heart rate deceleration, fetal heart pattern, CTG, cardiotocography
20. amniotic fluid, liquor, meconium, meconium stained, blood stained, amniotic, clear liquor, meconium stained amniotic fluid
21. fetal position, foetal position, occiput, occiput anterior, occiput posterior, occiput transverse, presentation, fetal presentation, lie, fetal lie
22. caput, caput succedaneum, scalp swelling
23. moulding, molding, fetal skull, skull bones, overlapping sutures, sutures
24. pulse, heart rate, maternal pulse, pulse rate
25. systolic, systolic blood pressure, blood pressure
26. diastolic, diastolic blood pressure
27. temperature, body temperature, temp
28. urine protein, protein urine, proteinuria, urine dipstick, urinalysis protein, albumin urine, urine albumin
29. urine acetone, acetone, ketone, ketones, urine ketone, ketonuria, urinalysis ketone
30. duration of contractions, contraction duration, contraction length, duration contraction, seconds contraction
31. descent, fetal descent, descent of head, fifths, head palpable, station, fetal station, engagement, abdominal palpation
32. assessment, clinical assessment, impression, clinical impression, assessment notes, general assessment
33. plan, management plan, treatment plan, plan of care, care plan, clinical plan
34. pushing, second stage, second stage of labour, second stage of labor, full dilatation, bearing down, start of second stage, time of full dilatation
35. mode of delivery, method of delivery, delivery method, type of delivery, delivery outcome, outcome of labour, labor outcome, birth outcome, delivery type
36. spontaneous vaginal delivery, SVD, normal vaginal delivery, vaginal delivery, spontaneous vertex delivery, vaginal birth
37. assisted vaginal delivery, vacuum, vacuum extraction, forceps, instrumental delivery, assisted delivery, ventouse, operative vaginal delivery
38. caesarean, cesarean, caesarean section, cesarean section, c-section, caesarian, LSCS
39. transferred, transfer, referred, referral, transferred out, transfer out, referred to
40. date of delivery, delivery date, birth date, date of birth, time of delivery, time of birth, delivery time, date and time of delivery
41. transfer date, date transferred, date of transfer, referral date, date of referral, transfer out date, date transferred out
42. transferred to, transfer to, referred to, facility transferred, name of facility, health facility, referral facility, transfer facility, location transferred
43. entered in error, error, voided, void, correction, erroneous
