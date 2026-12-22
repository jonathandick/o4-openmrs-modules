# Spec: HIV testing

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 18 Dec 2026 for contract 1. Built (see the end of this file). A builder builds from it without waiting for approval; the project owner judges the running app afterwards.

## Purpose

A counsellor testing a client for HIV needs to record, in one sitting, where the test was done, whether the client has been tested before and consents, the result of each rapid test, the result those tests add up to, whether the client was told it, and, after a positive result, whether the client was linked to HIV care. Afterwards anyone opening the chart needs one answer first: has this person been tested, and what follows: a retest, linkage to care, or nothing.

This module is one page in the patient chart, "HIV testing", that lists the client's past tests and says plainly where the client stands, and a form in the chart's side panel to record a test. The final result is worked out from the rapid tests by a pure rule, never typed.

## What it is modelled on

AMPATH's HIV testing services app for OpenMRS 3 (`packages/esm-hts-app` in `AMPATH/ampath-esm-3.x`, read at commit `72d0fe9`, 1 Aug 2024). It was read for what it gives a counsellor; nothing was copied.

What it has: a programme dashboard with counts (screened, eligible, tested, positive, negative, invalid, uptake) and patient lists (due for linkage, due for retest, invalid results); and an entry "HTS" in the patient chart with five tabs: screening, initial test, retest, referral, linkage. As read, every tab and list is an empty placeholder, every count is zero, and the call for data is commented out; the forms themselves are not in the package. What it shows is the shape of the work: screening, an initial test, a retest of a reactive result, linkage after a positive one, and invalid results and retests as things to follow up.

What O4's module keeps: the patient-chart side of it, for one client at a time: the tests, the retest of a reactive result, linkage, and "due for retest". What it adds: the final result worked out by a stated rule, and the status said in one line. What it leaves out is under "What it leaves out" (the dashboard and its lists above all).

## Where it lives

- **An entry "HIV testing" in the patient chart's left menu,** opening the page in the chart's main area: a piece in `patient-chart-dashboard-slot` made with `createDashboard`, path `hiv-testing`, shown for every patient. The Labour Care Guide's pattern.
- **"Record a test" and "Record linkage" open in the chart's own side panel** (O3's workspace), as the Labour Care Guide's amendment 2 does: a half-filled form survives moving around the chart, and the chart warns before it is thrown away.
- **The HIV care page.** Where the patient is enrolled in the site's HIV programme, the page says so; if the site also has the `hiv-care-panel` module, it links to its "HIV care" page.

## What the user sees and does

Mockups 1 to 9, drawn from [mockups/mockups.html](mockups/mockups.html). Every person, date and value is made up; "today" in them is 18 Dec 2026.

| Screen or state | Picture |
| --- | --- |
| 1. Never tested | [mockups/1-never-tested.png](mockups/1-never-tested.png) |
| 2. Last test negative, retest suggested later | [mockups/2-negative.png](mockups/2-negative.png) |
| 3. Positive, not yet linked to care | [mockups/3-positive-not-linked.png](mockups/3-positive-not-linked.png) |
| 4. Positive and linked, enrolled in HIV care | [mockups/4-positive-linked.png](mockups/4-positive-linked.png) |
| 5. Recording a test: reactive, then reactive | [mockups/5-record-positive.png](mockups/5-record-positive.png) |
| 6. Recording a test: inconclusive; an invalid test | [mockups/6-record-inconclusive-invalid.png](mockups/6-record-inconclusive-invalid.png) |
| 7. Recording linkage later, a date refused | [mockups/7-record-linkage.png](mockups/7-record-linkage.png) |
| 8. Conflicting results | [mockups/8-conflicting.png](mockups/8-conflicting.png) |
| 9. A setting is missing | [mockups/9-settings-missing.png](mockups/9-settings-missing.png) |

1. **The status line,** at the top, one of five (rules S1 to S6):
   - **Never tested:** "No HIV test recorded." (mockup 1)
   - **Last test negative:** "Last test negative <date>. Retest suggested from <date> if the client remains at risk." On and after that date it reads "Retest due since <date> if the client remains at risk." (mockup 2)
   - **Last test inconclusive:** "Last test inconclusive <date>. Retest from <date>." (14 days later), and "Retest due since <date>" on and after it.
   - **Positive, not yet linked** (red): "HIV positive on <date>. Not yet linked to HIV care.", with the last recorded "not linked" and its reason if there is one, and the button "Record linkage" (mockup 3).
   - **Positive and linked** (green): "Positive on <date>. Linked to HIV care on <date>." (mockup 4). When the linkage comes from a programme enrolment rather than a recorded answer it says "Enrolled in HIV care on <date>".
2. **Enrolled in HIV care.** When the patient has an active enrolment in the site's HIV programme, a line "Enrolled in <programme> since <date>", and, when the site names the HIV care page (setting `hivCarePagePath`), a link "Open HIV care" to it (mockup 4).
3. **Conflicting results** (amber, mockup 8): when a negative or inconclusive test follows a positive one, "Positive on <date>, then <negative|inconclusive> on <date>. The positive result stands on this page; a clinician should review."
4. **The tests,** every saved test, newest first: date and time, testing point, screening result, confirmatory result ("Not done" when there was none), final result, result given, and linkage ("Yes, <date>", "No: <reason>", "Not yet known", or "—" when the result was not positive). With none: "No HIV test has been recorded for this client."
5. **Record a test** (mockups 5 and 6), always offered when settings are complete. The side panel, top to bottom:
   - *Before the test:* date of test (starts as today; not in the future; not before the patient's birth date); testing point (from the site's list); "Tested for HIV before?" Yes / No; "The client consents to be tested" (a tick).
   - *The test,* only once consent is ticked: screening test Reactive / Non-reactive / Invalid; confirmatory test, shown only when the screening test is reactive, Reactive / Non-reactive / Invalid; the final result, worked out as the results are chosen (rules A1 to A6), with the reason in a few words. An invalid test gives no result and says to repeat that test; Save is off until it has a valid result. After an inconclusive result the panel says "Retest in 14 days: from <date>"; after a negative one, "Retest suggested from <date> if the client remains at risk".
   - *After the test,* once there is a final result: "Result given to the client?" Yes / No; and only after a positive result, "Linked to HIV care?" Yes / No / Not yet known, with the date linked after Yes (not before the date of the test, not in the future) and a reason from the site's list after No.
   - Every question shown is required except the reason not linked. Save is off while one is unanswered or refused, and the panel says which.
6. **Record linkage** (mockup 7), offered only in the state "positive, not yet linked": the side panel names the positive test it is for (the latest positive one), and asks "Linked to HIV care?" Yes / No, with the date or the reason as in 5.
7. **A setting missing** (mockup 9): the Labour Care Guide's missing-settings page, reused: each missing setting by name; nothing read, nothing offered.
8. **A failed read or save** says so in one line, keeps a half-filled form as it was, and shows nothing it has not read back from the backend.

Nothing on any screen is mocked: everything it shows is read from the standard backend.

## The clinical rules

**Not verified by the project owner.** See "Clinical choices made for the demonstration" for the sources and what was chosen where they leave room.

### The testing algorithm (`src/clinical/algorithm.ts`, `ALGORITHM_TABLE`)

| # | Screening test | Confirmatory test | Final result | Next |
| --- | --- | --- | --- | --- |
| A1 | Non-reactive | (not asked) | Negative | — |
| A2 | Reactive | not yet chosen | none yet | `confirmatory`: do the confirmatory test |
| A3 | Reactive | Reactive | Positive | — |
| A4 | Reactive | Non-reactive | Inconclusive | — (retest after 14 days, rule S4) |
| A5 | Invalid | (not asked) | none | `repeatScreening`: repeat the screening test |
| A6 | Reactive | Invalid | none | `repeatConfirmatory`: repeat the confirmatory test |
| A0 | not yet chosen | (not asked) | none yet | — |

A test is saved only with a final result (A1, A3, A4). A confirmatory result chosen and then hidden again (the screening result changed away from Reactive) is not saved.

### The client's status (`src/clinical/status.ts`)

| # | Rule |
| --- | --- |
| S1 | No saved test: **never tested**. |
| S2 | Any saved test with the final result Positive: **positive**, dated by the earliest positive test. A later negative or inconclusive test does not change it (S6). |
| S3 | Otherwise the latest test decides, by its date and time. If it is Negative: **negative**, with a retest suggested from that date plus `retestIntervalMonths` calendar months (a day the month lacks becomes that month's last day, as the HIV care panel's V6). "Due" on and after that date. |
| S4 | If the latest is Inconclusive: **inconclusive**, retest from its date plus `inconclusiveRetestDays` days. "Due" on and after that date. |
| S5 | Positive is **linked** if any positive test has linkage recorded as Yes (the earliest such date is shown), or else if the patient has, or had, an enrolment in the site's HIV programme (the earliest `dateEnrolled` is shown). Otherwise **not linked**. A recorded "No" does not count against an enrolment. |
| S6 | **Conflicting** when, after the earliest positive test, a test is Negative or Inconclusive. Said in a notice; the status stays positive. |
| S7 | Two tests at the same date and time: Positive counts as later than Inconclusive, Inconclusive later than Negative. |
| S8 | Where a test has several linkage answers (a "No" then a "Yes" recorded later), the one with the latest observation time counts. |

Dates are `YYYY-MM-DD` on the clinic's calendar. "Today" is handed in; nothing inside reads the clock.

## Clinical choices made for the demonstration

Made by the spec's author so the builder need not stop for them. **Each is not verified by the project owner.** They were read from WHO's publication pages and summaries of the guidance, not checked line by line against the full text; that is the first thing a physician should check.

Sources:
- **[WHO-2019]** WHO. Consolidated guidelines on HIV testing services, 2019. Geneva: WHO; 2020. ISBN 978-92-4-155058-1.
- **[WHO-2015]** WHO. Consolidated guidelines on HIV testing services. Geneva: WHO; 2015. ISBN 978-92-4-150892-6.

| # | Choice | Source |
| --- | --- | --- |
| C1 | **A two-test serial algorithm:** one screening test; a second, different confirmatory test only when the first is reactive; positive only when both are reactive. | WHO-2015's two-test strategy for settings of high HIV prevalence. **WHO-2019 recommends three consecutive reactive tests for a positive diagnosis in every setting**; this module does not do that. It follows the brief it was written from, and many national algorithms still in use; a site following WHO-2019 would need a third test (see "What it leaves out"). |
| C2 | **Reactive then non-reactive is "inconclusive",** saved as CIEL 1138 "Indeterminate", with a retest after 14 days. | WHO-2015 and WHO-2019: discrepant results are reported inconclusive and the client retested after 14 days. WHO-2015's two-test strategy first repeats the screening test on the same visit; this module does not ask for that repeat. |
| C3 | **An invalid test is repeated before anything is saved;** an invalid result is never saved and never a final result. | WHO-2019: an invalid test is repeated with a new test device. Not saving it is the module's own choice, so the form stays small (and see "What it leaves out"). |
| C4 | **After a negative result, a retest is suggested 12 months later "if the client remains at risk",** a site's setting. It is a suggestion shown on the page, never an alert or a list. | WHO-2019: most people with a negative result need no retest; people at ongoing risk (key populations, partners of people with HIV, and others) should be retested at least every year. The module cannot tell who is at risk, so it says the condition in words. |
| C5 | **A positive result stays the status;** a later negative or inconclusive test is named as conflicting and not resolved. | WHO-2019 advises retesting to verify a positive diagnosis before starting treatment, and warns against retesting people on treatment, whose tests can read falsely negative. Not resolving the conflict is the module's own. |
| C6 | **Any enrolment in the site's HIV programme, active or ended, counts as linked to care,** dated by its enrolment date. | The module's own reading of "linkage to care" (WHO-2019 measures it as enrolment in care or starting treatment). |
| C7 | **No test without consent:** the test fields open only once consent is ticked, and only "Yes" is ever saved for consent. | WHO's "5 Cs" of testing (consent, confidentiality, counselling, correct results, connection), in WHO-2015 and WHO-2019. Recording a declined test is left out. |
| C8 | **Linkage is asked only after a positive result.** | WHO-2019 (linkage to treatment after diagnosis). Referral to prevention after a negative result is left out. |

## What is read and what is saved

All through the OpenMRS REST API, by files in `src/data/` only.

**Read,** when the page opens and after each save:

- `GET /encounter?patient=<id>&encounterType=<encounterTypeUuid>&v=custom:(uuid,encounterDatetime,location:(display),obs:(uuid,concept:(uuid),value,obsDatetime))`: the saved tests and their observations. Voided encounters and voided observations are not returned (tried).
- `GET /programenrollment?patient=<id>&v=full`: enrolments, kept when in `programUuid` and not voided.
- `GET /concept/<id>?v=custom:(uuid,display)` for each id in `testingPoints` and `notLinkedReasons`, for the names in the lists; the names of saved answers come with the observations.
- The patient's birth date from the patient the chart hands the page; the session's location and provider from the framework's session.

**Saved:**

- **"Save" in Record a test:** one encounter of `encounterTypeUuid`, `encounterDatetime` the date of test (the current time if the date is today, 12:00 on the clinic's clock otherwise), location the session's location, the logged-in user's provider under `encounterRoleUuid`, no visit. Its observations, each with `obsDatetime` equal to the encounter's:
  - `concepts.testingPoint`: the chosen answer.
  - `concepts.testedBefore`: `true` or `false` (a Boolean concept).
  - `concepts.consent`: `true`.
  - `concepts.screeningTest`: `concepts.reactive` or `concepts.nonReactive`.
  - `concepts.confirmatoryTest`: the same, only when it was done.
  - `concepts.finalResult`: `concepts.positive`, `concepts.negative` or `concepts.inconclusive`, from rules A1, A3, A4.
  - `concepts.resultGiven`: `concepts.yes` or `concepts.no`.
  - After a positive result only: `concepts.linkedToCare` `concepts.yes` with `concepts.linkageDate`, or `concepts.no` with `concepts.reasonNotLinked` if a reason was chosen; nothing for "Not yet known".
- **"Save" in Record linkage:** observations added to the encounter of that positive test (`POST /obs` with its `encounter`): `concepts.linkedToCare`, and `concepts.linkageDate` or `concepts.reasonNotLinked`, each with `obsDatetime` the time of saving, so that S8 picks the newest.
- Nothing else is written: no programme enrolment, no visit, no order. An observation is never changed or voided.

### Settings

O3's settings system, under `@o4-modules/hiv-testing-services`. Labour Care's shape. A site that has not set one marked "required" sees the missing-settings page with its name.

| Setting | What | Default |
| --- | --- | --- |
| `encounterTypeUuid` | The encounter type of a test, "HIV testing" | none; required |
| `encounterRoleUuid` | The role of the person recording | `a0b03050-c99b-11e0-9572-0800200c9a66`, the role "Unknown" every OpenMRS ships with |
| `programUuid` | The site's HIV programme | none; required |
| `hivCarePagePath` | The chart path of the HIV care page; empty means no link | `""` |
| `retestIntervalMonths` | C4 | `12` |
| `inconclusiveRetestDays` | C2 | `14` |
| `testingPoints` | The answers offered for the testing point, a list of concept ids | none; required, at least one |
| `notLinkedReasons` | The reasons offered for not linking, a list of concept ids; empty means no reason field | `[]` |
| `concepts.<name>` | One for each concept below | none; required |

### The concept for every setting

Searched on 18 Dec 2026 in this order: the Docker test backend's dictionary (by name, `GET /concept?q=`, and by CIEL id); CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, candidates read with their answers); Open Concept Lab across every source, for the one CIEL lacks. "CIEL n": its id in an OpenMRS dictionary is n padded with "A"s to 36 characters.

| Setting | Uses | In the test backend? | Searched with; turned down |
| --- | --- | --- | --- |
| `encounterTypeUuid` | A new encounter type "HIV testing", id `a8c7e3f0-5b2d-4c1e-9f6a-3d4b2e1c0a01` | **No**: the set-up adds it. The test backend's 19 encounter types have nothing for testing | Encounter types are a site's metadata; CIEL has none |
| `programUuid` | "HIV Care and Treatment", `64f950e6-1b07-4ac0-8e7e-f3e148f3463f`, as the HIV care panel | Yes | `GET /program` |
| `concepts.testingPoint` | CIEL 159936 "Point of HIV testing", Coded | **No**: the set-up adds it | "HIV testing entry point", "point of". CIEL 160633 "Point of HIV testing, detailed" (no datatype) and 170090 "External entry point" turned down |
| `testingPoints` | CIEL's answers of 159936 less those for programmes: 159940 "Voluntary counseling and testing center", 160542 "Outpatient department", 5485 "Inpatient care or hospitalization", 160538 "Prevention of maternal to child transmission program", 159938 "Home based HIV testing program", 5622 "Other" | 160542, 5485, 5622 yes; **159940, 160538, 159938 no**: the set-up adds them | answers of 159936. 159937 (MCH), 160541 (TB), 159939 (mobile VCT), 163266 (current facility), 1459 left out to keep the list short |
| `concepts.testedBefore` | CIEL 1492 "History of HIV test", Boolean | Yes | "ever tested for HIV", "HIV test". CIEL 164401 "HIV test performed" (Coded Yes/No/Unknown) turned down: its name says a test was done, not that the client was tested before |
| `concepts.consent` | CIEL 1710 "Informed consent", Boolean | **No**: the set-up adds it | "consent HIV test". CIEL 164167 "HIV test accepted" turned down: it is a finding with no value |
| `concepts.screeningTest` | CIEL 1040 "HIV rapid test 1, qualitative", Coded | Yes, with answers Positive, Negative, Poor sample quality | "HIV rapid test". 163722 "Rapid test for HIV" turned down: one concept for both tests |
| `concepts.confirmatoryTest` | CIEL 1326 "HIV rapid test 2, qualitative", Coded | Yes ("HIV rapide test 2" in the test backend's spelling), same answers | as above |
| `concepts.reactive` | CIEL 703 "Positive" | Yes | answer of 1040 and 1326. CIEL has no "Reactive" answer on them |
| `concepts.nonReactive` | CIEL 664 "Negative" | Yes | as above |
| `concepts.finalResult` | CIEL 159427 "Result of HIV test", Coded: Positive, Indeterminate, Negative | **No**: the set-up adds it with those answers | "HIV test result", "final HIV test result". 164848 is "received", 1356 "HIV Test" Boolean |
| `concepts.positive` | CIEL 703 "Positive" | Yes | answer of 159427 |
| `concepts.negative` | CIEL 664 "Negative" | Yes | answer of 159427 |
| `concepts.inconclusive` | CIEL 1138 "Indeterminate" | Yes | answer of 159427 |
| `concepts.resultGiven` | CIEL 164848 "Received HIV test result", Coded Yes/No/Unknown | **No**: the set-up adds it | "HIV test result". 160082 "HIV test result received date" turned down: a date, not an answer |
| `concepts.linkedToCare` | CIEL 159811 "Enrolled in HIV care program", Coded Yes/No/Unknown | **No**: the set-up adds it | "linked to care", "linkage to HIV care". 164849 "Referred for HIV care and treatment" turned down: a referral is not linkage |
| `concepts.linkageDate` | CIEL 160555 "Date enrolled in HIV care", Date | **No**: the set-up adds it | "date linked to HIV care" |
| `concepts.reasonNotLinked` | **A new concept** "Reason not linked to HIV care", Question, Coded, id `b5d1e2c3-7a8f-4e60-9b1d-2c3e4f5a6b02`, answers below | **No**: the set-up adds it | CIEL: "reason not linked", "reason not linked to care", "reason for not enrolling", "reason for not starting ART": none fits (1667 "Reason patient not on antiretrovirals" is about treatment, not care). Across Open Concept Lab: RwandaEMR's "Reason not linked to ART" is free text; ETHIOHRI's coded one is about index-case testing. None is a standard dictionary's, so a new one |
| `notLinkedReasons` | CIEL 127750 "Refusal of treatment by patient", 160034 "Died", 5622 "Other" | 127750 and 5622 yes; **160034 no**: the set-up adds it | 160034 as the HIV care panel uses it |
| `concepts.yes` / `concepts.no` | CIEL 1065 "Yes", 1066 "No" | Yes | |

**Also found, not used:** the test backend has CIEL 169130 "HIV test kits" with its members (Determine, First Response, Trinscreen, One Step and others) and CIEL 164400 "HIV test date"; CIEL has 159803 "Reason for declining HIV test" and 165089 "HIV-1 rapid recency assay". See "What it leaves out".

**Not found:** a CIEL answer "Reactive" / "Non-reactive" on the rapid tests (CIEL's are Positive / Negative / Poor sample quality, so the screen says "Reactive" for 703 and "Non-reactive" for 664); a CIEL question for the reason a positive client was not linked to care.

## Backend assumptions, tried

On 18 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0), with a short script through the REST API, on a made-up patient. The encounter type "HIV testing" made in the trial stays on that one backend.

| Assumption | Result |
| --- | --- |
| A new encounter type can be made through REST with a fixed id. | **Tried and true.** |
| An encounter can be saved with no visit, with a location, a provider under the role "Unknown", and its observations in one `POST`. | **Tried and true.** |
| The backend refuses an encounter dated in the future. | **Tried and true**, HTTP 400 "Invalid Submission". |
| The backend refuses an encounter dated before the patient's birth. | **Tried and false: it accepts it.** The module refuses it. |
| An encounter inside a visit must not be dated before the visit starts. | **Tried and true** (HTTP 400). The module saves no visit, so this does not arise. |
| A coded answer not on the question's list is refused (CIEL 163611 "Invalid" for 1040). | **Tried and false: accepted.** The module never saves an invalid result (C3), and reads the screening and confirmatory results only as `concepts.reactive` or `concepts.nonReactive`; any other answer is shown by its name and does not count. |
| A text value for a coded question is refused. | **Tried and true** (HTTP 400). |
| A Boolean observation is saved as `true` and read back as `true`. | **Tried and false: it reads back as a concept,** "True" (`cf82933b-3f3f-45e7-a5ab-5d31aaee3da3` on this backend, with no mapping), while the backend's settings `concept.true` / `concept.false` hold numeric ids (1, 2). The module never reads `testedBefore` or `consent` back for any rule; the page does not show them. A check reads them as a concept whose `display` is "True" or "False". |
| An observation can be added later to an existing encounter, with its own `obsDatetime`. | **Tried and true**; without `obsDatetime` it is refused (HTTP 400). |
| A date concept keeps a date only. | **Tried and true** for CIEL 164400 (read back `YYYY-MM-DD`). Not tried for 160555, which the set-up makes as a Date concept the same way. |
| Encounters of a type for a patient are listed with their observations in one call, oldest first. | **Tried and true.** The data folder sorts; it does not rely on the order. |
| A voided encounter is not listed; a voided observation is not in its encounter's observations. | **Tried and true** for both. |
| Enrolments in the HIV programme can be read with their dates. | **Tried and true.** |
| The logged-in user has a provider. | **Tried and true** for the test backend's admin (`GET /session` gives `currentProvider`). A user with none: not tried; the module then saves the encounter with no provider. |
| Concepts, answers and a new coded concept can be made through REST with fixed ids. | **Not tried here:** tried and true for the HIV care panel's set-up on the same backend image. |
| The chart's side panel and left-menu entry work for this module. | **Not tried here;** tried for the Labour Care Guide (its slice and amendment 2) the same way. |
| The HIV care panel's page answers at `.../chart/hiv-care`. | **Not tried here;** it is that module's interface (its spec, "Interface names"). |

## Rules (the module's own)

1. Clinical logic is pure functions in `src/clinical/`: rules A0 to A6 and S1 to S8, and the date checks. The algorithm table is one table in the code, each line naming its rule number above.
2. Only `src/data/` calls the backend.
3. No executed strings. Every text through translations. Synthetic data only.
4. The module never changes or voids an observation, never enrols the patient in a programme, and never hides a test because it conflicts with another.

## Scenarios

"The client" is a made-up patient each check makes, born 1 Jun 1995. "Today" is 18 Dec 2026 unless the check says otherwise. Tests are added through the REST API before the page is opened unless the scenario records them.

1. **The entry is there.** On any patient's chart the left menu holds "HIV testing"; choosing it opens the page at `.../chart/hiv-testing`.
2. **Never tested.** For a client with no test, the status reads "No HIV test recorded", the tests list says none is recorded, "Record a test" is offered and "Record linkage" is not.
3. **Recording a negative test.** Record a test today at "Outpatient department", tested before No, consent ticked, screening Non-reactive, result given Yes: no confirmatory field or linkage question is shown; the final result reads Negative; after Save the backend holds one "HIV testing" encounter dated today with exactly these observations: testing point 160542, tested before `false`, consent `true`, screening 664, final result 664, result given 1065. The page then reads "Last test negative <today>. Retest suggested from 18 Dec 2027 if the client remains at risk."
4. **Recording a positive test, linked.** Screening Reactive, confirmatory Reactive: the final result reads Positive; linked Yes on today: after Save the backend holds screening 703, confirmatory 703, final result 703, linked 1065 and linkage date today; the page reads positive and linked, linked on today.
5. **Inconclusive.** Screening Reactive, confirmatory Non-reactive: the final result reads Inconclusive, the panel says "Retest in 14 days: from 1 Jan 2027", no linkage question is shown; after Save the final result saved is 1138 and the page reads "Last test inconclusive 18 Dec 2026. Retest from 1 Jan 2027."
6. **Invalid tests are repeated, not saved.** Screening Invalid: no final result, the panel says to repeat the screening test, no confirmatory field, Save off. Screening Reactive then confirmatory Invalid: the same for the confirmatory test. Changing it to Reactive turns Save on. Nothing is saved while either is invalid.
7. **No test without consent.** With consent not ticked, the test fields are not offered and Save is off.
8. **Dates refused as typed.** The date of test tomorrow, and the day before the client's birth date, are each refused with the reason and Save is off; the birth date itself is accepted. A linkage date before the date of the test, or tomorrow, is refused likewise.
9. **Every question is asked.** With testing point, tested before, or result given left unanswered, Save is off and the panel names the field. A positive result with "Linked to HIV care?" unanswered is the same; "Not yet known" saves no linkage observation.
10. **A changed screening result drops the confirmatory.** Screening Reactive, confirmatory Reactive, then screening changed to Non-reactive: the confirmatory field is gone, the final result reads Negative, and after Save no confirmatory or linkage observation is in the backend.
11. **Positive, not linked, then linked later.** A positive test on 11 Dec 2026 saved with linked No and reason "Refusal of treatment by patient": the status is red, "Not yet linked to HIV care", naming the reason, with "Record linkage". Record linkage Yes on 16 Dec 2026: the backend's encounter of 11 Dec now also holds linked 1065 and linkage date 2026-12-16, its "No" still there; the page reads linked on 16 Dec 2026 and "Record linkage" is gone.
12. **Linked by enrolment.** A positive test on 11 Dec 2026 with no linkage answer, and an enrolment in "HIV Care and Treatment" from 16 Dec 2026: the status reads positive and linked, "Enrolled in HIV care on 16 Dec 2026"; the line "Enrolled in HIV Care and Treatment since 16 Dec 2026" is shown. With `hivCarePagePath` set to `hiv-care` it holds a link to `/openmrs/spa/patient/<id>/chart/hiv-care`; with it empty, no link. With the enrolment ended, the status is still linked and the "since" line is gone.
13. **Retest after a negative, and its edge.** A negative test on 18 Dec 2025: on 17 Dec 2026 the page says "Retest suggested from 18 Dec 2026" and the retest is not due; on 18 Dec 2026 it reads "Retest due since 18 Dec 2026". With `retestIntervalMonths` 6 and a negative test on 31 Aug 2026, retest from 28 Feb 2027.
14. **The latest test decides, unless one was positive.** Negative on 14 Feb 2025 then inconclusive on 3 Jun 2026: the status is inconclusive, retest from 17 Jun 2026, due. Positive on 2 Sep 2026 then negative on 10 Dec 2026: the status is positive (2 Sep 2026), and the amber conflicting notice names both dates.
15. **The tests list.** Three tests (negative, inconclusive, positive and linked), newest first, each row with date and time, testing point, screening, confirmatory ("Not done" for the negative), final result, result given and linkage.
16. **A setting is missing.** On a site without `concepts.finalResult`, and on one with `testingPoints` empty, the page names that setting and offers neither "Record a test" nor any list.
17. **A failed save loses nothing.** With the backend made to refuse, Save leaves the side panel open with its values and says the test was not saved; the page's status and list are unchanged.
18. **The side panel keeps a half-filled test.** With the testing point and screening result chosen, "Vitals & Biometrics" opened and "HIV testing" opened again, the panel still holds them; "Cancel" raises O3's warning before they are thrown away.

### Check plan

| Scenarios | Kind |
| --- | --- |
| The algorithm table (A0 to A6), S1 to S8, the edges of 13 and 14, the date refusals of 8 | Tests of the pure functions of `src/clinical/`. No browser, no backend. |
| 1 to 12, 14 to 18 | Browser scenarios against the Docker backend, reading the backend afterwards where they say what is saved. 13 as a browser scenario only where "today" can be set; otherwise by the pure tests. |

## The interface a checks session needs

Fixed by this spec. A builder that must change a name says so in a section "Built: what the builder states" at the end of this file.

- **Module:** folder `hiv-testing-services`, package `@o4-modules/hiv-testing-services`, `"o4Contract": 1`.
- **Pieces** (`src/routes.json`, `extensions`): `hiv-testing-services-chart-entry` in `patient-chart-dashboard-slot`, made with `createDashboard`, link text "HIV testing", `"meta": { "slot": "patient-chart-hiv-testing-dashboard-slot", "path": "hiv-testing" }`; `hiv-testing-services-page` in `patient-chart-hiv-testing-dashboard-slot`. Two workspaces in the chart's group `patient-chart`, `hiv-testing-services-record-test` and `hiv-testing-services-record-linkage`, opened with the framework's public `launchWorkspace2`.
- **Address:** `/openmrs/spa/patient/<patient's id>/chart/hiv-testing`.
- **Settings:** under `@o4-modules/hiv-testing-services`, named as in the Settings table: `encounterTypeUuid`, `encounterRoleUuid`, `programUuid`, `hivCarePagePath`, `retestIntervalMonths`, `inconclusiveRetestDays`, `testingPoints`, `notLinkedReasons`, and `concepts.testingPoint`, `concepts.testedBefore`, `concepts.consent`, `concepts.screeningTest`, `concepts.confirmatoryTest`, `concepts.reactive`, `concepts.nonReactive`, `concepts.finalResult`, `concepts.positive`, `concepts.negative`, `concepts.inconclusive`, `concepts.resultGiven`, `concepts.linkedToCare`, `concepts.linkageDate`, `concepts.reasonNotLinked`, `concepts.yes`, `concepts.no`. Missing means an empty `encounterTypeUuid`, `programUuid` or `concepts.*`, or an empty `testingPoints`.
- **The site's settings file:** `hiv-testing-services/test-backend/site-settings.json`, keyed by `@o4-modules/hiv-testing-services`, with `hivCarePagePath` set to `hiv-care`.
- **On the page.** Everything inside `[data-hts]`, whose `data-state` is `loading`, `settings-missing`, `failed` or `ready`.
  - `settings-missing`: one `[data-hts-missing-setting="<name>"]` per missing setting, named as above.
  - `ready`: `[data-hts-status]` with `data-status` one of `neverTested`, `negative`, `inconclusive`, `positiveNotLinked`, `positiveLinked`, and, where they apply, `data-test-date` (the deciding test, `YYYY-MM-DD`: the latest for negative and inconclusive, the earliest positive for positive), `data-retest-from` (`YYYY-MM-DD`), `data-retest-due` (`true` or `false`), `data-linked-on` (`YYYY-MM-DD`) and `data-linked-by` (`recorded` or `enrolment`), `data-reason-not-linked` (the concept id or empty).
  - `[data-hts-record]` ("Record a test"); `[data-hts-record-linkage]` ("Record linkage"), present only for `positiveNotLinked`.
  - `[data-hts-notice="conflicting"]` with `data-positive-date` and `data-later-date`; `[data-hts-enrolment]` with `data-enrolled` (`YYYY-MM-DD`) when an enrolment is active; inside it `a[data-hts-hiv-care-link]` when `hivCarePagePath` is set.
  - `table[data-hts-tests]` with rows `tr[data-hts-test]`, newest first, each with `data-datetime` (`YYYY-MM-DDTHH:MM`), `data-testing-point` (concept id), `data-screening` and `data-confirmatory` (`reactive`, `nonReactive`, empty when not done, or `other`), `data-final` (`positive`, `negative`, `inconclusive`), `data-result-given` (`yes`, `no`, empty), `data-linked` (`yes`, `no`, empty) and `data-linkage-date` (`YYYY-MM-DD` or empty). With none, `[data-hts-tests-empty]` instead of the table.
- **The side panels** (not inside `[data-hts]`):
  - `[data-hts-test-form]` with `[data-hts-field="<name>"]` for `testDate`, `testingPoint`, `testedBefore` (values `yes`, `no`), `consent` (a checkbox), `screening` and `confirmatory` (values `reactive`, `nonReactive`, `invalid`), `resultGiven` (`yes`, `no`), `linkedToCare` (`yes`, `no`, `notKnown`), `linkageDate`, `reasonNotLinked`. A field not offered is absent. `[data-hts-final-result]` with `data-value` `positive`, `negative`, `inconclusive` or empty, and `data-next` `confirmatory`, `repeatScreening`, `repeatConfirmatory` or empty. `[data-hts-retest-hint]` with `data-from` (`YYYY-MM-DD`). `[data-hts-save]`, `[data-hts-cancel]`.
  - `[data-hts-linkage-form]` with `[data-hts-linkage-test]` (`data-datetime` of the positive test), fields `linkedToCare` (`yes`, `no`), `linkageDate`, `reasonNotLinked`, and `[data-hts-linkage-save]`.
  - In both: `[data-hts-field-error="<name>"]` with `data-reason` `future`, `beforeBirth`, `beforeTest` or `required`; `[data-hts-save-failed]` when the backend refused.
- **The clinical folder.** Dates are `YYYY-MM-DD` strings, date-times `YYYY-MM-DDTHH:MM`, on the clinic's calendar; nothing reads the clock inside.
  - `src/clinical/algorithm.ts` exports `ALGORITHM_TABLE`, one line per rule A0 to A6: `{ rule: 'A1', screening: 'nonReactive', confirmatory: null, final: 'negative', next: null }`, where `screening` is `'reactive' | 'nonReactive' | 'invalid' | null`, `confirmatory` the same or `'any'` where it is not asked, `final` `'positive' | 'negative' | 'inconclusive' | null`, `next` `'confirmatory' | 'repeatScreening' | 'repeatConfirmatory' | null`; and `finalResult({ screening, confirmatory })`, taking those two values and returning `{ final, next, rule }`. A confirmatory value given when the screening result is not `reactive` is ignored.
  - `src/clinical/status.ts` exports `testingStatus({ tests, enrolments, today, retestIntervalMonths, inconclusiveRetestDays })` where `tests` is `Array<{ id: string; datetime: string; final: 'positive' | 'negative' | 'inconclusive'; linkage: Array<{ linked: boolean; date: string | null; reason: string | null; recordedAt: string }> }>` and `enrolments` is `Array<{ dateEnrolled: string; dateCompleted: string | null }>` (the site's programme only), returning one of:
    - `{ status: 'neverTested' }`
    - `{ status: 'negative' | 'inconclusive'; testDate: string; retestFrom: string; retestDue: boolean }`
    - `{ status: 'positiveNotLinked'; positiveDate: string; positiveTestId: string; reasonNotLinked: string | null; conflicting: null | { laterDate: string; laterFinal: 'negative' | 'inconclusive' } }`
    - `{ status: 'positiveLinked'; positiveDate: string; linkedOn: string; linkedBy: 'recorded' | 'enrolment'; conflicting: (as above) }`

    `positiveTestId` is the latest positive test, the one "Record linkage" adds to. `conflicting` names the earliest later test that conflicts.
  - `src/clinical/dates.ts` exports `addMonths(date, n)` (calendar months, clamped to the month's last day), `addDays(date, n)`, and `dateRefusal(date, { today, birthDate, notBefore })` returning `null`, `'future'`, `'beforeBirth'` or `'beforeTest'` (`notBefore` may be `null`; checked in that order).

## Test set-up

`hiv-testing-services/test-backend/`, outside the module's folder for the reason Labour Care's is (the contract's rule on backend calls reads every file in a module's folder): `set-up.mjs` and `site-settings.json`. Through the REST API, looking first and leaving alone what is there (a second `POST` of a concept fails with HTTP 500, as Labour Care found):

- Adds the encounter type "HIV testing", `a8c7e3f0-5b2d-4c1e-9f6a-3d4b2e1c0a01`.
- Adds under their CIEL ids, with CIEL's name, datatype and class and a SAME-AS mapping to the CIEL number: 159940, 160538, 159938 (class Misc, N/A); 159936 Coded, with those of CIEL's answers the test backend then has (159940, 160542, 5485, 160538, 159938, 5622, 159937, 1459; it adds no other answer concept); 1710 Boolean; 159427 Coded with answers 703, 1138, 664; 164848 Coded with 1065, 1066, 1067; 159811 Coded with 1065, 1066, 1067; 160555 Date; 160034 "Died" (Misc, N/A).
- Adds the module's own concept "Reason not linked to HIV care", `b5d1e2c3-7a8f-4e60-9b1d-2c3e4f5a6b02`, Question, Coded, answers 127750, 160034, 5622, with no mapping (the file says it is the module's own).
- Adds no programme, patient, encounter or observation.
- `site-settings.json` names every setting with those ids, `testingPoints` [159940, 160542, 5485, 160538, 159938, 5622], `notLinkedReasons` [127750, 160034, 5622], `hivCarePagePath` `hiv-care`, and the defaults of the other two numbers.
- Checks make their own patients, tests (encounters of the type, with observations) and enrolments in "HIV Care and Treatment", at the test backend's "Outpatient Clinic".

## What production would need

**Nothing the Docker test backend lacks.** The module uses only the core REST API (encounters, observations, concepts, programme enrolments). No data is mocked, and no screen says it is.

A real site would need:

- **The dictionary entries:** the ten CIEL concepts the set-up adds (a site with CIEL has them), the module's own concept for the reason not linked (or a site's own), and an encounter type for HIV testing. On the test backend the set-up makes them through REST; a real site would import them.
- **Its HIV programme,** named in `programUuid`, for "linked by enrolment" and the HIV care link.
- **Its own national algorithm,** if it is not C1. A three-test algorithm (WHO-2019) is a change to the algorithm table and the form, not a setting.
- **For the lists AMPATH's app has** (due for retest, due for linkage, invalid results, counts by testing point): a backend report or module that works the S rules out for every client. This version has no lists; see below.

## Checks set aside

None is set aside. One thing was wrong and has been corrected:

- **Scenarios that change a setting** (12 with the link empty, 13 with another interval, 16). `checks/browser/support.ts` changed only a served file ending `config.json`; `check:module` serves the module's settings as `o4-module-site-settings.json`. It now changes either.


## What it leaves out

- **The programme dashboard and its lists** (counts, due for retest, due for linkage, invalid results). They need every client's tests at once; working the rules out in the browser for a whole clinic is not reasonable. A later version would need a backend report.
- **A third test** (WHO-2019's three-test strategy) and the same-visit repeat of the screening test after a discrepant result (WHO-2015).
- **Test kits:** the kit used, its lot number and expiry. The test backend has CIEL's "HIV test kits" set, and the stock management module is installed but holds no stock; recording lots and refusing an expired kit would read stock. Left out for size.
- **Invalid results saved.** An invalid test is repeated in the same form and only the valid result is saved (C3), so invalid results cannot be counted later.
- **A declined test** and its reason (CIEL 159803), and testing without consent of any kind.
- **Self-testing, recency testing, partner and index testing, testing of infants** (which needs virological tests, not rapid antibody tests), and pregnancy-specific retesting.
- **The pre-test risk screening** (eligibility questions) AMPATH's "screening" tab names.
- **Editing or voiding a saved test.** A wrong test stays; a correction is a new test (and may show as conflicting).
- **A visit.** Tests are saved outside any visit, so they do not appear in O3's visit list.
- **Enrolling the client in HIV care** from this page. The HIV care panel does that.

## What I do not know

- **Whether the algorithm and intervals are read right** (C1 to C4). They come from WHO's publication pages and summaries, not a line-by-line reading of the guidelines; a country's algorithm will differ. **A physician should look at C1 (two tests, where WHO-2019 says three), C2 and C4 first.**
- **Whether "Reactive" should be saved as CIEL's "Positive".** CIEL's rapid-test answers are Positive and Negative; the screen says Reactive and Non-reactive. A dictionary maintainer may prefer other answers.
- **Whether a positive client already in care should be tested at all.** The module records whatever is tested; WHO advises against retesting people on treatment, and this version does not warn.
- **What O3 does with an encounter outside a visit** on its other pages. Not tried.
- **A user with no provider record.** Not tried; the encounter would be saved with no provider.
- **Time zones.** The date of test is saved at 12:00 on the clinic's clock for a past date; a clinic far from the server's zone may read a different date. Labour Care found the backend keeps a date as written; not tried here.

## Notes for `docs/backend-friction.md`

- The backend accepts an encounter dated before the patient's birth, and a coded answer not on the question's list. The module guards the first; the second it reads past.
- A Boolean observation reads back as a "True" or "False" concept with no mapping, while the backend's own settings name them by numeric id. A module cannot compare it to anything portable; this one never reads it back.
- "Due for retest" and "linked" are worked out in the browser for one client; a clinic list would have to repeat this for every client. This is logic the backend could own, as AMPATH's app expected (its data calls point at a backend module of its own).

## Built: what the builder states

Built on 18 Dec 2026 on the foundation's Docker test backend. No name in "The interface a checks session needs" was changed. Where the spec left room:

- **`ALGORITHM_TABLE` cells.** The spec's example gives `confirmatory: null` for A1 and says `'any'` where it is not asked. The table uses `null` for A1 (as the example), `'any'` for A0 and A5 (whatever it holds is ignored), `null` for A2 (not chosen yet).
- **Required-field messages** are always in the panel (`data-hts-field-error` with `data-reason="required"`), grey until the form is touched, red after.
- **Linkage date** starts as today. **Date of test** starts as today.
- **Same-moment linkage answers.** The saved linkage answer is paired with its date or reason by equal observation time; "Record linkage" saves its observations with one shared time, date or reason first and the answer last.
- **Extra test hooks:** `[data-hts-cancel]` in the linkage form too; `[data-hts-read-failed]` on the page when the read failed (`data-state="failed"`); `[data-hts-save-off]` the one-line reason Save is off.
- **Tests of the pure functions** are in `src/clinical/hiv-testing.test.ts` (Vitest).
- The page's "Enrolled in <programme> since" line uses the enrolment's own programme name.
- **`[data-hts-field]` on a radio group** is the group's wrapper (the radio inputs inside it carry their `value` and an `id` their label points to); on a select, a date input and the consent checkbox it is the control itself. The text that says which test to repeat is inside `[data-hts-final-result]`.
