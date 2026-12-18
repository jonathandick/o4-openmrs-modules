# Spec: Procedures and imaging worklist

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 18 Dec 2026 for contract 1. Nothing is built. A builder builds from it without waiting for approval; the project owner judges the running app afterwards.

## Purpose

A nurse, clinician or radiographer who carries out ordered procedures (a wound sutured, an abscess drained, an ECG) or imaging studies (a chest X-ray, an ultrasound, a CT scan) needs one list of what is waiting, what is under way and what is finished, so that nothing ordered is forgotten and a stat order is not left waiting. For each order they need to start it, record a short result against it (what was done and found, or the findings and impression of a study), or say that it was not done and why.

This module is one page of its own, "Procedures and imaging", reached from the app menu: four tabs (Ordered, In progress, Done, Not done) and a side panel on the page to record a result, mark an order not done, or read a result.

**In this version every order is mocked.** The test backend has no order type for procedures or imaging and no imaging system (both tried, below), so the module's data folder holds a made-up list of orders and keeps every change in the browser's memory until the page is reloaded. The page says so in a band at the top of every tab. Nothing is read from or saved to a patient's record. "What production would need" lists the backend calls that would replace the mock; each was tried.

## What it is modelled on

Read on 18 Dec 2026 from the packages as published on the npm registry, for what they give the user; nothing was copied:

- KenyaEMR's `@kenyaemr/esm-procedure-orders-app` 4.0.8 and `@kenyaemr/esm-imaging-orders-app` 4.0.8. There is no package named `@kenyaemr/esm-radiology-app` on the registry; the imaging orders app is KenyaEMR's radiology app.
- AMPATH's `@ampath/esm-procedures-app` 4.1.0 and `@ampath/esm-radiology-app` 4.0.0-next.26. Read from the registry, not from `AMPATH/ampath-esm-3.x` on GitHub, which this session's access does not reach; the packages hold their source.

What they have:

- **A worklist page in tabs by status.** KenyaEMR: Active orders, Worklist, Referred out, Not done, Completed (imaging adds Pending review and Approved). AMPATH: Ordered, In progress, Completed, Declined. Rows grouped by patient, with a search by name and a date range that starts as today.
- **The status is the order's own `fulfillerStatus`**, changed with `POST /order/{uuid}/fulfillerdetails`: `IN_PROGRESS` when picked, `DECLINED` with a comment when rejected, `COMPLETED` when the result is saved; KenyaEMR uses `EXCEPTION` for "referred out". No status means newly ordered.
- **The result.** KenyaEMR saves a procedure record through its own backend resource (`/procedure`): start and end time, outcome (successful, partly, not), report text, participants and coded complications; its imaging report is one free-text field, with an approval step after it. AMPATH's radiology app saves one free-text observation against the order; its procedures form collects similar fields but, as read, the call that would save them is commented out.
- **Order types of their own** (`procedureorder`, made by a KenyaEMR backend module; AMPATH names its own order-type ids), procedures and imaging told apart by concept class. KenyaEMR's imaging app also reads studies from an imaging system (DICOM through an Orthanc proxy, with OHIF and Stone viewers) and books through a national system; AMPATH's gates "pick up" on a paid bill.

What O4's module keeps: the four status tabs, starting an order, a short result against it, "not done" with a reason, a search, and procedures and imaging in one list with a filter. What it adds: the waiting time, with stat and routine orders flagged when they have waited too long, and the order of the list stated as a rule. What it leaves out is under "What it leaves out" (referral out, approval, billing, a viewer for images above all).

## Where it lives

- **A link "Procedures and imaging" in the app menu** (`app-menu-slot`), opening the module's own page.
- **The page** at `/openmrs/spa/procedures-imaging`, a screen of the module (`o4Routes`), with the top bar and no left menu.
- **The side panel** is the module's own, on the right of its page: not O3's patient-chart workspace, since this page is not in a patient's chart. A half-filled panel is lost if the user leaves the page; "Cancel" closes it without asking.

## What the user sees and does

Mockups 1 to 7, drawn from [mockups/mockups.html](mockups/mockups.html). Every person, order, date and value is made up; "now" in them is Friday 18 Dec 2026, 10:30.

| Screen or state | Picture |
| --- | --- |
| 1. Ordered: waiting to be started | [mockups/1-ordered.png](mockups/1-ordered.png) |
| 2. In progress | [mockups/2-in-progress.png](mockups/2-in-progress.png) |
| 3. Done, with a result open | [mockups/3-done-view.png](mockups/3-done-view.png) |
| 4. Recording an imaging result | [mockups/4-record-imaging.png](mockups/4-record-imaging.png) |
| 5. Recording a procedure result, a time refused | [mockups/5-record-procedure.png](mockups/5-record-procedure.png) |
| 6. Marking an order not done | [mockups/6-not-done.png](mockups/6-not-done.png) |
| 7. Not done, and a search with no match | [mockups/7-not-done-and-empty.png](mockups/7-not-done-and-empty.png) |

1. **The mocked-data band** (amber), at the top of the page in every state: "Mocked data. This site's backend has no order types for procedures or imaging and no imaging system. Every order on this page is made up and kept only in this browser until the page is reloaded. Nothing is saved to any patient's record."
2. **Four tabs,** each with its count: Ordered, In progress, Done, Not done. The page opens on Ordered. The counts follow the kind filter and the search.
3. **The kind filter** All / Procedures / Imaging, and **a search** by patient name or ID (any part of the name or ID, ignoring case). Both apply to every tab and are kept when the tab changes.
4. **Ordered** (mockup 1), in the order of rule L1: date and time ordered and who ordered it; patient (name, ID, sex, age in years); the order's name and its kind; urgency (Stat, Routine, or Scheduled with its date); the reason given; and the waiting time (rules W1 to W4, worked out again every minute while the page is open), red with "over 1 h" or amber with "over 24 h" when it has waited too long, "not yet due" for a scheduled order before its date. Two actions: **Start** (no panel: the order moves to In progress at once, with the current time and the logged-in user) and **Not done**.
5. **In progress** (mockup 2), rule L2: when started and by whom; patient; order and kind; urgency; for imaging, the study the imaging system holds for it (mocked: an accession number, series and images, with a "mocked" tag), "—" for a procedure. Actions: **Record result** and **Not done**.
6. **Done** (mockup 3), newest first: when done and by whom; patient; order; the result's first 30 characters with "…" when cut. Action: **View**, which opens the result in the side panel, read only: patient, order (when, urgency, who, reason), started and done with who did it, the mocked study for imaging with "No imaging system is connected; the images cannot be opened.", then the result's fields.
7. **Not done** (mockup 7), newest first: when and by whom; patient; order and kind; urgency; the reason, with the note under it. No action.
8. **Record result** (mockups 4 and 5), from In progress. The panel names the patient and the order, then:
   - *Done at,* a date and time, starting as now; not before the order was started, not in the future (rule R1).
   - *For imaging:* **Findings** (required, text) and **Impression** (optional, text); the mocked study is shown above them.
   - *For a procedure:* **What was done and found** (required, text) and **Complications?** None / Yes (required); after Yes, **Complications** (required, text).
   - Save is off while a required field is empty or a value is refused, and the panel says which. Save moves the order to Done and closes the panel.
9. **Not done** (mockup 6), from Ordered or In progress. A **reason** from the list (rule N1, required), and a **note**: required after "Other", optional after any other reason. Save moves the order to Not done with the time and the logged-in user, and closes the panel.
10. **Empty tabs** say what is empty in words (mockup 7): "No order waiting to be started", "No order in progress", "No order done", "No order marked not done", naming the kind when one is chosen ("No imaging order …") and the search when there is one ("… matches "<search>"").
11. **Reloading the page** goes back to the made-up starting list (below); the band says so.

## The clinical rules

**Not verified by the project owner.** See "Clinical choices made for the demonstration".

All in `src/clinical/`, pure: "now" is handed in, nothing reads the clock inside. Times are `YYYY-MM-DDTHH:MM` on the clinic's clock.

### Status (`src/clinical/status.ts`, `TRANSITIONS`)

| # | From | Action | To | Records |
| --- | --- | --- | --- | --- |
| T1 | Ordered | Start | In progress | `startedAt` = now, `startedBy` = the logged-in user |
| T2 | In progress | Record result | Done | `doneAt` (R1), `doneBy`, the result |
| T3 | Ordered | Not done | Not done | `notDoneAt` = now, `notDoneBy`, reason, note |
| T4 | In progress | Not done | Not done | as T3; `startedAt` kept |
| T5 | Done or Not done | any | refused | nothing: both are final in this version |
| T6 | Ordered | Record result | refused | an order is started before its result is recorded |

### The order of each tab (`src/clinical/order.ts`)

| # | Rule |
| --- | --- |
| L1 | **Ordered:** first every Stat order, oldest ordered first; then Routine orders and Scheduled orders whose date has come, together, by the time they became due (ordered time for Routine, 00:00 of the scheduled date for Scheduled), oldest first; last, Scheduled orders not yet due, by scheduled date, then ordered time. |
| L2 | **In progress:** Stat first, then by `startedAt`, oldest first. |
| L3 | **Done** by `doneAt` and **Not done** by `notDoneAt`, newest first. |
| L4 | Ties keep the order number's order, smallest first. |

### Waiting (`src/clinical/waiting.ts`)

| # | Rule |
| --- | --- |
| W1 | Waiting time of an Ordered order = now − the time it became due (L1's due time), in whole minutes. Shown as "<h> h <m> min" ("1 h 0 min" included), or "<m> min" under an hour. |
| W2 | **Stat** waiting more than `statWaitMinutes` (60): **over**, red, "over 1 h" (the setting in words: minutes under 60 as "over <m> min", otherwise in hours). Exactly 60 minutes is not over. |
| W3 | **Routine**, and **Scheduled** once due, waiting more than `routineWaitHours` × 60 minutes (24 h): **over**, amber, "over 24 h". Exactly 24 h is not over. |
| W4 | **Scheduled, not yet due** (now before 00:00 of its date): no waiting time, "not yet due", never over. |

### Values refused (`src/clinical/checks.ts`)

| # | Rule |
| --- | --- |
| R1 | `doneAt` before `startedAt`: refused, "beforeStart". After now (to the minute): refused, "future". `doneAt` equal to `startedAt`, or to now, is accepted. |
| R2 | Required text (findings; what was done; complications after Yes; the note after "Other"): empty after trimming spaces is refused, "required". |

### Reasons not done (N1)

From the site's setting `notDoneReasons`, in its order. The made-up default is CIEL's answers to 167262 "Reason procedure not performed" less "Unknown", with CIEL 127750 "Refusal of treatment by patient" added before "Other": Equipment failure, Equipment not available, Technician not available, Refusal of treatment by patient, Other. "Other" is the one that needs a note (setting `otherReason`).

## Clinical choices made for the demonstration

Made by the spec's author so the builder need not stop for them. **Each is not verified by the project owner.** None comes from a clinical guideline read line by line; where the source is the module's own, it says so.

Sources:
- **[OMRS]** OpenMRS core's order model as it answers on the test backend: urgencies `ROUTINE`, `STAT`, `ON_SCHEDULED_DATE`; fulfiller statuses `RECEIVED`, `IN_PROGRESS`, `EXCEPTION`, `ON_HOLD`, `DECLINED`, `COMPLETED` (tried, below).
- **[KE]** and **[AM]**: the KenyaEMR and AMPATH packages named above.
- **[ACR]** American College of Radiology. ACR practice parameter for communication of diagnostic imaging findings (revised 2020). Read from its summary, not the full text.
- **[CIEL]** The CIEL dictionary on Open Concept Lab, 18 Dec 2026.

| # | Choice | Source |
| --- | --- | --- |
| C1 | **Four states:** ordered, in progress, done, not done; done and not done are final (T5). "Referred out", "on hold" and an approval step after the report are left out. | [OMRS] statuses `IN_PROGRESS`, `COMPLETED`, `DECLINED`; [KE] and [AM] use the same three. Leaving out `EXCEPTION`/referral and approval ([KE] imaging) is the module's own, for size. |
| C2 | **Stat orders first, then the rest by how long they have waited** (L1, L2). | The module's own reading of [OMRS]'s urgencies (stat: as soon as possible). [KE] sorts patients by their most urgent order; [AM] uses a queue priority from outside the order. |
| C3 | **A stat order is flagged after 60 minutes not started, a routine one after 24 hours,** both a site's settings. | **No source found** that sets these for procedures and imaging in general; they are placeholders. Neither [KE] nor [AM] flags waiting time. A physician should set them first. |
| C4 | **A scheduled order is not waiting before its date,** and once due is treated as routine. | The module's own reading of [OMRS]'s `ON_SCHEDULED_DATE` with its `scheduledDate`. |
| C5 | **An imaging result is findings (required) and an impression (optional),** each free text. | [ACR]: a report holds findings and an impression (conclusion). [KE]'s printed report shows findings and impressions. Making the impression optional is the module's own, so a short study (a negative chest film) needs one field. |
| C6 | **A procedure result is what was done and found (required) and whether there were complications,** described in words after "Yes". | [KE]'s procedure result (report text, complications) and [AM]'s form, made smaller: no outcome scale, no participants, no coded complications, no separate start and end time (the start is the time "Start" was pressed). |
| C7 | **The reasons not done** are CIEL's for 167262, less "Unknown", plus refusal by the patient; "Other" needs words. | [CIEL] 167262 "Reason procedure not performed" and its answers; 127750 added because a patient declining is common and CIEL's list lacks it. |
| C8 | **No result before the order is started** (T6), and the time done is not before the start or in the future (R1). | The module's own. The backend does not enforce any order of statuses (tried, below). |
| C9 | **Anyone logged in may start, record or mark not done;** no role is checked. | The module's own, for the demonstration. [AM] gates "pick up" on a paid bill; [KE] on nothing more than the user. |

## What is read and what is saved

**In this version, nothing from the backend.** All orders and every change come from `src/data/`, which answers from a made-up list held in the browser's memory (`src/data/mock/`). The logged-in user's name ("started by", "done by") is the framework's session (`useSession`), which the shell has already read; the module makes no call of its own.

The data folder's functions have the shape of the calls that would replace the mock (see "What production would need"), so the screens do not change when it goes:

- `listOrders()`: every order, with its status and what was recorded.
- `startOrder(id, { at, by })`, `recordResult(id, { doneAt, by, result })`, `markNotDone(id, { at, by, reason, note })`: each returns the order as changed, or rejects with the transition refused (T5, T6), which the screen shows in one line.
- `resetMock()`: back to the starting list (what a reload does).

### The made-up starting list (`src/data/mock/orders.ts`)

Dated relative to the moment the data folder is first loaded ("load"): each time below is load minus the offset, to the minute, so the waiting times are the same whatever day a check runs. The mockups show load as 18 Dec 2026, 10:30. Patients are made up and are not in the backend; their ages are fixed in the list, not worked out from a birth date.

| Id | Kind | Order (CIEL) | Patient (made up) | Urgency | Ordered (load −) | State | Recorded |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MOCK-01 | Imaging | X-ray, chest (12) | Amani Mockpatient, MOCK-1001, F, 34 | Stat | 80 min | Ordered | reason "Cough and fever for 5 days; suspected pneumonia", by Clinician Mock A |
| MOCK-02 | Imaging | Ultrasound, abdomen (845) | Juma Mockpatient, MOCK-1002, M, 52 | Routine | 26 h 30 min | Ordered | "Right upper quadrant pain", Clinician Mock D |
| MOCK-03 | Procedure | Suture wound with dressing (1934) | Neema Mockpatient, MOCK-1003, F, 19 | Routine | 25 min | Ordered | "Laceration left forearm, 3 cm", Clinician Mock A |
| MOCK-04 | Imaging | Obstetric ultrasound (159618) | Zawadi Mockpatient, MOCK-1004, F, 27 | Scheduled, load's date + 4 days | 1 day 23 h 30 min | Ordered | "Dating scan, 20 weeks by last period", Clinician Mock D |
| MOCK-05 | Procedure | 12-lead electrocardiogram (161157) | Baraka Mockpatient, MOCK-1005, M, 61 | Stat | 18 min | In progress | "Chest pain", Clinician Mock A; started load − 10 min by Nurse Mock B |
| MOCK-06 | Imaging | Computed tomography scan, head (846) | Faraji Mockpatient, MOCK-1006, M, 45 | Routine | 18 h | In progress | "Headache for 2 weeks", Clinician Mock D; started load − 90 min by Radiographer Mock C; study MOCK-ACC-0006, 1 series, 32 images |
| MOCK-07 | Procedure | Incision and drainage of abscess of skin (161659) | Pendo Mockpatient, MOCK-1007, F, 38 | Routine | 21 h 30 min | Done | "Abscess right axilla", Clinician Mock A; started load − 19 h 20 min by Clinician Mock A; done load − 18 h 50 min by Clinician Mock A: "Abscess right axilla drained, about 10 ml pus; cavity packed.", complications none |
| MOCK-08 | Imaging | X-ray, chest (12) | Hamisi Mockpatient, MOCK-1008, M, 8 | Stat | 1 day 20 h 30 min | Done | "Fever and fast breathing", Clinician Mock D; started load − 1 day 20 h 10 min, done load − 1 day 19 h 45 min, both by Radiographer Mock C; study MOCK-ACC-0008, 1 series, 2 images; findings "Patchy opacity right lower zone. No pleural effusion. Heart size normal.", impression "Right lower lobe pneumonia." |
| MOCK-09 | Procedure | Diagnostic lumbar puncture (169217) | Rehema Mockpatient, MOCK-1009, F, 23 | Stat | 13 h 30 min | Not done | "Headache, fever and neck stiffness", Clinician Mock A; not done load − 13 h by Clinician Mock A, reason Equipment not available, note "No spinal needle in stock; referred to the district hospital." |

So at load: Ordered 4 (MOCK-01, 02, 03, 04 in L1's order), In progress 2 (05, 06), Done 2 (07, 08), Not done 1 (09). Procedures 4, imaging 5.

### The mocked imaging system (`src/data/mock/studies.ts`)

Each imaging order in progress or done has one made-up study: accession number `MOCK-ACC-00` and the order id's two digits (`MOCK-ACC-0006`), series and image counts as in the list. An imaging order started on the page gets a study at once, numbered the same way, with 1 series and 1 image. The screen tags every study "mocked" and never offers to open it.

### Settings

O3's settings system, under `@o4-modules/procedures-imaging-worklist`. Every setting has a default, so no site sees a missing-settings page in this version.

| Setting | What | Default |
| --- | --- | --- |
| `statWaitMinutes` | W2, C3 | `60` |
| `routineWaitHours` | W3, C3 | `24` |
| `notDoneReasons` | N1: the reasons offered, each `{ "id": <concept id>, "label": <text> }` | the five of N1, with the CIEL ids below |
| `otherReason` | The id in `notDoneReasons` that needs a note | `5622AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` |

A reason's label comes from the setting, not from the backend, because the module makes no call in this version.

### The concepts it names

Searched on 18 Dec 2026 on CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, candidates read with their answers), and in the Docker test backend's dictionary by CIEL id. They are named for the made-up list and for production; in this version nothing is saved under them. "CIEL n": its id in an OpenMRS dictionary is n padded with "A"s to 36 characters.

| Use | Concept | In the test backend? | Searched with; turned down |
| --- | --- | --- | --- |
| Order: chest X-ray | CIEL 12 "X-ray, chest", Radiology/Imaging Procedure | Yes | "chest x-ray". The single-view variants (165152, 170778) left for a site to choose |
| Order: abdominal ultrasound | CIEL 845 "Ultrasound, abdomen" | **No** | "ultrasound abdomen" |
| Order: obstetric ultrasound | CIEL 159618 "Obstetric ultrasound" | **No** | "obstetric ultrasound" |
| Order: CT head | CIEL 846 "Computed tomography scan, head" | **No** | "computed tomography head" |
| Order: wound suture | CIEL 1934 "Suture wound with dressing", Procedure | Yes | "suture", "wound dressing" |
| Order: incision and drainage | CIEL 161659 "Incision and drainage of abscess of skin", Procedure | **No** | "incision and drainage"; 166715 (unspecified site) turned down for the more exact one |
| Order: ECG | CIEL 161157 "12-lead electrocardiogram" (class Test in CIEL) | Yes | "electrocardiogram". Listed as a procedure here; its class shows a site cannot tell kind from class alone |
| Order: lumbar puncture | CIEL 169217 "Diagnostic lumbar puncture", Procedure | **No** | "lumbar puncture" |
| Imaging findings | CIEL 1392 "Radiology results", Finding, Text | Yes | "radiology report", "imaging findings". The per-study findings concepts (160305 MRI head, 160307 CT head) turned down: one concept for every study is wanted |
| Imaging impression | CIEL 159831 "Radiologist's impression", Finding, Text | **No** | "radiology impression" |
| Procedure: what was done | CIEL 160716 "Procedure comment", Question, Text | Yes | "procedure note", "procedure comment". 164525 "Brief operative note" turned down (operations only); 160721 "Procedure outcome" turned down: its answers are satisfaction of patient or physician |
| Procedure: complications | CIEL 162579 "Complication of procedure (text)", Finding, Text | **No** | "complication of procedure". 120202 (coded, a diagnosis) turned down for a short text |
| Procedure: no complications | none: "None" is the answer to the question on screen and saves nothing in production | — | — |
| Reason not done (question) | CIEL 167262 "Reason procedure not performed", Question, Coded | **No** | "reason procedure not performed", "procedure not done reason" |
| Reasons | CIEL 165179 "Equipment failure", 165386 "Equipment not available", 165400 "Technician not available", 127750 "Refusal of treatment by patient", 5622 "Other" | 127750 and 5622 yes; **165179, 165386, 165400 no** | answers of 167262; 1067 "Unknown" left out |

**Also found, not used:** CIEL 170800 "Procedure status" (answers Completed, In progress, Not done, On hold, Discontinued, Preparation, Unknown, Entered in error), which could hold a status as an observation where a site has no order type; CIEL 165929 "Duration of procedure"; 167838 "Procedure site"; CIEL 162984 "Diagnostic report status" and its members (registered, partial, final, corrected, appended, cancelled), for an approval step.

**Not found:** none. Every concept named has a CIEL one; no new concept is needed.

## Backend assumptions, tried

On 18 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0), with a short script through the REST API, on a made-up patient ("Imani Worklisttest"), with orders in an encounter of type "Order" at "Outpatient Clinic". The module uses none of these calls in this version; they are what production would use, and why the mock is needed.

| Assumption | Result |
| --- | --- |
| The backend has an order type for procedures or for imaging. | **Tried and false.** It has two: "Drug Order" and "Test Order". |
| The backend has an imaging system: KenyaEMR's `/dicomstudy` or `/orthanc` resources. | **Tried and false:** HTTP 404 "Unknown resource" for both. |
| The backend has a procedure record resource (KenyaEMR's `/procedure`). | **Tried and false:** HTTP 400 with no message; no such resource is installed. |
| A new order type can be made through REST. | **Tried and true** without concept classes ("Imaging order (trial)", `org.openmrs.TestOrder`); **tried and false with concept classes:** HTTP 400 "Don't know how to handle collection class", on create and on update. It could not be purged once used (HTTP 500 purging its orders, then "in use"); it stays **retired** on that one backend. |
| An order of that type refuses a concept outside its classes. | **Not tried:** the classes could not be set through REST. An order of the new type for 1934 (a procedure) was accepted, as was 12 (imaging). |
| An imaging or procedure concept can be ordered as a "Test Order". | **Tried and true** for CIEL 12, 1934 and 161157 (`type: testorder`). Not used: O3's Laboratory app lists orders of that type, so they would appear in the lab's worklist (read from that app's default setting, not tried in a browser). |
| Urgency `STAT` and `ON_SCHEDULED_DATE` with a `scheduledDate` are kept. | **Tried and true.** `ON_SCHEDULED_DATE` without a date is refused, HTTP 400 "Scheduled date is required". |
| A new order has no fulfiller status. | **Tried and true** (`null`). |
| `POST /order/{uuid}/fulfillerdetails` with `IN_PROGRESS`, `COMPLETED` (with a comment) and `DECLINED` (with a comment) sets them. | **Tried and true** for each, read back on the order. |
| The backend refuses a status out of order (`COMPLETED` back to `IN_PROGRESS`). | **Tried and false: accepted.** The comment of the earlier status stays. The module enforces T5 itself. |
| An unknown status is refused. | **Tried and true:** HTTP 400 "No enum constant … NEWSTATUS". |
| `GET /order?orderTypes=…&fulfillerStatus=IN_PROGRESS` lists only those. | **Tried and true**, and for `DECLINED`; also with no `patient` (the whole clinic). |
| `fulfillerStatus=` (empty) lists only orders with no status. | **Tried and false: it lists every order,** as with no parameter. KenyaEMR and AMPATH filter on the client; production would too. |
| `isStopped=false` leaves out discontinued orders. | **Tried and false:** a discontinued order and the discontinuing order are both listed. `excludeDiscontinueOrders=true&excludeCanceledAndExpired=true` leaves both out (tried and true). |
| `activatedOnOrAfterDate=<today>` limits the list to today's orders. | **Tried and true.** |
| A text observation can be saved against an order (`order` on the obs), in the ordering encounter or a new one, and read back with its order. | **Tried and true** for CIEL 1392 and 160716, both ways; `GET /obs?patient=…&concept=…` returns it with its order number. |
| The logged-in user has a provider. | **Tried and true** for the test backend's admin (`GET /session`, `currentProvider`). |
| A link in `app-menu-slot` opens a module's own screen. | **Not tried here:** the slot is O3's primary navigation's (the foundation's inventory of O3); a screen of a module's own is the contract's `o4Routes`, tried by the foundation's made-up module. |

## Rules (the module's own)

1. Clinical logic is pure functions in `src/clinical/`: T1 to T6, L1 to L4, W1 to W4, R1 and R2. The transitions are one table in the code, each line naming its rule number.
2. Only `src/data/` would call the backend; in this version it calls nothing. The mock lives in `src/data/mock/` and nowhere else; no screen imports from it.
3. No executed strings. Every text through translations. Synthetic data only: the made-up list names no real person, and the band says the data is mocked in every state.
4. Nothing is saved to the backend in this version, and the page never says or implies that it was.

## Scenarios

"Load" is the moment the page is first opened; checks fix the browser's clock to Friday 18 Dec 2026, 10:30 on the clinic's clock unless the scenario says otherwise, so load is that time and the list is as in the table above. Each check opens the page fresh.

1. **The entry is there.** The app menu holds "Procedures and imaging"; choosing it opens `/openmrs/spa/procedures-imaging`, on the Ordered tab.
2. **The mocked band.** On every tab, and with a side panel open, the band reads "Mocked data." with the rest of item 1's text.
3. **The starting list.** The counts read Ordered 4, In progress 2, Done 2, Not done 1. Ordered lists MOCK-01, MOCK-02, MOCK-03, MOCK-04 in that order (L1).
4. **Waiting times and flags.** MOCK-01 reads "1 h 20 min", red, "over 1 h"; MOCK-02 "26 h 30 min", amber, "over 24 h"; MOCK-03 "25 min", no flag; MOCK-04 "Scheduled for 22 Dec 2026", "not yet due".
5. **The edges of waiting.** A stat order whose waiting is exactly 60 min is not flagged, and at 61 min it is; a routine order at exactly 24 h is not flagged, at 24 h 1 min it is (pure tests of W2 and W3 with `statWaitMinutes` 60 and `routineWaitHours` 24). With `statWaitMinutes` set to 90 in the site's settings, MOCK-01 is not flagged.
6. **A scheduled order once due.** With the page open and the clock run forward from load to 22 Dec 2026, 01:00, MOCK-04 reads "1 h 0 min" with no flag, and Ordered lists MOCK-01, MOCK-02, MOCK-03, MOCK-04 with MOCK-04 now sorted by its due time (00:00 of 22 Dec) among the routine orders.
7. **Start.** "Start" on MOCK-03: it leaves Ordered at once (Ordered 3) and appears in In progress (In progress 3), started 18 Dec 2026, 10:30 by the logged-in user; In progress lists MOCK-05, MOCK-06, MOCK-03 (L2: Stat first, then oldest started).
8. **Starting an imaging order gives it a mocked study.** "Start" on MOCK-02: In progress shows "MOCK-ACC-0002, 1 series" tagged "mocked".
9. **Recording an imaging result.** "Record result" on MOCK-06: the panel shows the study MOCK-ACC-0006 tagged mocked; Done at starts as 18 Dec 2026, 10:30. With findings typed and the impression left empty, Save is on; after Save, MOCK-06 is first in Done with the findings' first 30 characters, In progress 1, Done 3; "View" shows the findings and no impression line.
10. **Recording a procedure result.** "Record result" on MOCK-05 with what was done typed and Complications? "Yes": a Complications field appears and Save is off until it is filled. With "None" chosen instead, the Complications field is gone and Save is on; after Save, "View" shows "Complications: none".
11. **Times refused.** On MOCK-05 (started 10:20), Done at 10:19 is refused "beforeStart" and Save is off; 10:20 is accepted; 10:31 is refused "future"; 10:30 is accepted.
12. **Required fields.** With findings (imaging) or what was done (procedure) empty or only spaces, Save is off and the panel names the field.
13. **Not done from Ordered.** "Not done" on MOCK-02, reason "Equipment failure", no note: Save is on; after Save, MOCK-02 is first in Not done with "Equipment failure" and the logged-in user, Ordered 3, Not done 2.
14. **"Other" needs a note.** "Not done" on MOCK-01 with "Other" and no note: Save is off and the note says why; with a note typed, Save is on. With no reason chosen, Save is off.
15. **Not done from In progress.** "Not done" on MOCK-06 with "Technician not available": it moves to Not done; In progress 1.
16. **Done and Not done are final.** Rows in Done offer only "View"; rows in Not done offer nothing. `recordResult` and `markNotDone` on a done order, and `recordResult` on an ordered one, are refused (pure tests of T5 and T6 on `TRANSITIONS`, and of the data folder's functions).
17. **The filter and the search.** "Imaging": counts Ordered 3, In progress 1, Done 1, Not done 0. "Procedures": 1, 1, 1, 1. Search "mock-100" (any case) with "All" keeps every row; search "Zawadi" shows only MOCK-04 and counts 1, 0, 0, 0; search "Wanjiru" with "Imaging" reads "No imaging order waiting to be started matches "Wanjiru"." The filter and search stay when the tab changes.
18. **Viewing a result.** "View" on MOCK-08 shows patient, ordered 16 Dec 2026, 14:00, stat, by Clinician Mock D, the reason, started 14:20 and done 14:45 by Radiographer Mock C, "MOCK-ACC-0008, 1 series, 2 images" tagged mocked with "No imaging system is connected; the images cannot be opened.", the findings and the impression.
19. **A reload goes back.** After scenario 7's Start, reloading the page shows the starting list again (Ordered 4).

### Check plan

| Scenarios | Kind |
| --- | --- |
| T1 to T6, L1 to L4, W1 to W4 (with the edges of 5 and 6), R1 and R2, and 16 | Tests of the pure functions of `src/clinical/` and of `src/data/`'s functions against the mock. No browser, no backend. |
| 1 to 4, the setting in 5, 6 to 15, 17 to 19 | Browser scenarios against the full site, with the browser's clock fixed (Playwright's `page.clock`). The backend is needed only for the login. |

## The interface a checks session needs

Fixed by this spec. A builder that must change a name says so in a section "Built: what the builder states" at the end of this file.

- **Module:** folder `procedures-imaging-worklist`, package `@o4-modules/procedures-imaging-worklist`, `"o4Contract": 1`.
- **Routes** (`src/routes.json`): `o4Routes` `[{ "path": "procedures-imaging", "component": "proceduresImagingPage" }]`; `extensions` `[{ "name": "procedures-imaging-worklist-app-menu-link", "slot": "app-menu-slot", "component": "proceduresImagingAppMenuLink" }]`, link text "Procedures and imaging".
- **Address:** `/openmrs/spa/procedures-imaging`.
- **Settings:** under `@o4-modules/procedures-imaging-worklist`: `statWaitMinutes`, `routineWaitHours`, `notDoneReasons`, `otherReason`.
- **The site's settings file:** `procedures-imaging-worklist/test-backend/site-settings.json` (amendment 1), keyed by `@o4-modules/procedures-imaging-worklist`, holding the defaults; named in `package.json` as `"o4Check": { "siteSettings": "test-backend/site-settings.json" }`. No set-up script.
- **On the page.** Everything inside `[data-piw]`, whose `data-state` is `loading` or `ready`.
  - `[data-piw-mocked]`: the band, present in every state.
  - Tabs `[data-piw-tab="ordered|inProgress|done|notDone"]` with `aria-selected`, each holding `[data-piw-count]`.
  - `[data-piw-kind="all|procedure|imaging"]` (the filter's buttons, the chosen one `aria-pressed="true"`); `input[data-piw-search]`.
  - `table[data-piw-list]` with `data-tab`, rows `tr[data-piw-order]` in the shown order, each with `data-id` (`MOCK-01` …), `data-kind` (`procedure`, `imaging`), `data-urgency` (`STAT`, `ROUTINE`, `ON_SCHEDULED_DATE`), `data-status` (`ordered`, `inProgress`, `done`, `notDone`), `data-waiting-minutes` (Ordered, empty when not yet due), `data-over` (`stat`, `routine` or empty), `data-not-yet-due` (`true`/`false`), `data-started-at`, `data-done-at`, `data-not-done-at` (`YYYY-MM-DDTHH:MM` or empty), `data-study` (accession number or empty).
  - In each row the actions `[data-piw-start]`, `[data-piw-record]`, `[data-piw-not-done]`, `[data-piw-view]`, present only where item 4 to 7 offers them.
  - With no row, `[data-piw-empty]` instead of the table.
- **The side panel** (inside `[data-piw]`): `[data-piw-panel="record|notDone|view"]` with `data-id`.
  - `record`: `[data-piw-field="doneAt"]` (a `datetime-local` input), `findings`, `impression` (imaging) or `procedureNote`, `complications` (values `none`, `yes`), `complicationsText` (procedure); `[data-piw-study]`; `[data-piw-save]`, `[data-piw-cancel]`.
  - `notDone`: `[data-piw-field="reason"]` (values the concept ids of `notDoneReasons`), `[data-piw-field="note"]`, `[data-piw-save]`, `[data-piw-cancel]`.
  - `view`: `[data-piw-view-field="findings|impression|procedureNote|complications|study"]`, `[data-piw-close]`.
  - `[data-piw-field-error="<name>"]` with `data-reason` `required`, `beforeStart` or `future`; `[data-piw-refused]` when the data folder refuses a transition.
- **The clinical folder.** Times `YYYY-MM-DDTHH:MM`; nothing reads the clock inside.
  - `src/clinical/status.ts` exports `TRANSITIONS`, one line per rule T1 to T6: `{ rule: 'T1', from: 'ordered', action: 'start', to: 'inProgress' }`, with `to: null` for a refusal and `from` one of `'ordered' | 'inProgress' | 'done' | 'notDone'`, `action` one of `'start' | 'recordResult' | 'notDone'`; and `nextStatus(from, action)` returning the new status or `null`.
  - `src/clinical/order.ts` exports `sortForTab(tab, orders, now)`, where each order is `{ id: string; number: number; urgency: 'STAT' | 'ROUTINE' | 'ON_SCHEDULED_DATE'; orderedAt: string; scheduledDate: string | null; startedAt: string | null; doneAt: string | null; notDoneAt: string | null }`, returning them in the tab's order (L1 to L4); and `dueAt(order)` (L1's due time).
  - `src/clinical/waiting.ts` exports `waiting(order, { now, statWaitMinutes, routineWaitHours })` returning `{ notYetDue: true }` or `{ notYetDue: false; minutes: number; over: 'stat' | 'routine' | null }`.
  - `src/clinical/checks.ts` exports `doneAtRefusal(doneAt, { startedAt, now })` returning `null`, `'beforeStart'` or `'future'` (checked in that order), and `isBlank(text)`.
- **The data folder.** `src/data/orders.ts` exports `listOrders`, `startOrder`, `recordResult`, `markNotDone` and `resetMock` as in "What is read and what is saved"; `src/data/mock/orders.ts` exports `seedOrders(load)` building the starting list from a load time.

## Test set-up

**Nothing is added to the test backend.** The module makes no call; the backend is needed only for the login a browser scenario starts with. Its `test-backend/` folder (amendment 1) holds only `site-settings.json` with the defaults, so a check can change one (scenario 5's `statWaitMinutes`). Checks make no patient, order or observation: every order comes from the mock, built afresh on each page load.

## What production would need

Everything the mock stands in for. Each call below was tried on the test backend (above).

- **An order type for procedures and one for imaging** (or one shared, with the kind told by concept class, as KenyaEMR does), with their concept classes. Concept classes on an order type cannot be set through REST (tried); a site would set them in its metadata (Initializer) or a backend module. The orderable concepts (CIEL's, as listed) imported into the site's dictionary, with the six the test backend lacks.
- **Ordering:** O3's order basket, configured for those order types, or a backend module such as KenyaEMR's. This module does not place orders.
- **The calls that replace `src/data/mock/`:**
  - List: `GET /order?orderTypes=<procedure>,<imaging>&excludeDiscontinueOrders=true&excludeCanceledAndExpired=true&activatedOnOrAfterDate=<from>&v=custom:(uuid,orderNumber,urgency,scheduledDate,dateActivated,fulfillerStatus,fulfillerComment,orderReasonNonCoded,instructions,concept:(uuid,display),patient:(uuid,display,person:(gender,age)),orderer:(display),orderType:(uuid))`; "Ordered" is a null `fulfillerStatus`, kept on the client.
  - Start: `POST /order/{uuid}/fulfillerdetails` `{ "fulfillerStatus": "IN_PROGRESS" }`. The time and person who started are not kept by this call; a site would keep them in an observation (CIEL 170800 "Procedure status") or in a backend module.
  - Result: a new encounter (a site's "Procedure result" encounter type) with text observations linked to the order: CIEL 1392 and 159831 for imaging; 160716 and 162579 for a procedure; then `fulfillerStatus: COMPLETED`.
  - Not done: `fulfillerStatus: DECLINED` with the reason and note in `fulfillerComment`, or as CIEL 167262 in an observation.
  - The backend does not keep the order of statuses (tried), so a backend module, not only this page, should refuse T5 and T6.
- **An imaging system** (a PACS such as Orthanc, with a DICOM worklist so the study carries the order number as its accession number) and a backend link to it, like KenyaEMR's `/dicomstudy`; a viewer (OHIF or Stone) to open the images.
- **Patients:** read from the order; the row would link to the patient's chart.
- **A role** allowed to start and record (C9), and the waiting thresholds (C3) set by the site's clinicians.

## Checks set aside

None. All 105 pure tests and all 25 browser tests of `checks/` pass against the built module (see "Built: what the builder states").

## What it leaves out

- **Placing orders.** The worklist only works on orders; ordering is the patient chart's order basket.
- **Referral out, on hold, and an approval step** for imaging reports (KenyaEMR's "Pending review" and "Approved").
- **A viewer for images,** booking with a national system, and attachments.
- **Billing:** AMPATH's "pick up only when paid".
- **Participants, outcome scale, body site, laterality, coded complications and diagnoses** on the result.
- **Editing a saved result,** or taking an order back from Done or Not done.
- **A date range.** The mock is nine orders; a real list would start as today, as both models do.
- **Grouping by patient,** as both models do. One row per order here; a patient with three orders has three rows.
- **The patient chart.** No link to a chart (the patients are made up), and no panel in the chart showing a patient's own procedures and studies.
- **Printing** a result.

## What I do not know

- **Whether the waiting thresholds mean anything clinically** (C3). They are placeholders with no source; **a physician should read C3 first, then C5 and C6** (what a short imaging and procedure result must hold) **and C7** (the reasons not done).
- **Whether one worklist for procedures and imaging suits a clinic,** where the people doing each are usually different (a nurse at the bedside, a radiographer in the department). The kind filter is the only concession.
- **Whether an ECG is a procedure or a test** for a site: CIEL classes it as a test.
- **What O3's primary navigation does with a link in `app-menu-slot`** inside O4's shell. Not tried here.
- **Time zones.** Times are the clinic's clock; with the mock, the browser's. Not tried against a backend in another zone.

## Notes for `docs/backend-friction.md`

- The reference application's backend has no order type for procedures or imaging, and concept classes on an order type cannot be set through REST, so a site cannot make a working one without its metadata tools or a backend module.
- `fulfillerStatus=` (empty) does not ask for orders with no status, and `isStopped=false` does not leave out discontinued orders; a worklist filters on the client.
- The backend keeps no order among fulfiller statuses and no time or person for each change; a worklist must keep both elsewhere.

## Built: what the builder states

Built on 18 Dec 2026. The names of "The interface a checks session needs" are kept. Where the spec left a shape open, the build chose:

- `TRANSITIONS` has eleven lines: T1 to T4, T6, and T5 once for each of the six moves from Done or Not done (T5 is one rule; each line names it). `nextStatus` returns `null` for a refusal and for a move no line names (starting an order already in progress).
- `sortForTab(tab, orders, now)` takes `tab` as a status (`'ordered' | 'inProgress' | 'done' | 'notDone'`) and sorts what it is given; it does not filter by status.
- `waiting.ts` also exports `splitMinutes` and `thresholdParts` (the words of W1 and W2).
- `recordResult`'s `result` is `{ findings, impression? }` for imaging and `{ procedureNote, complications: 'none' | 'yes', complicationsText? }` for a procedure (the panel's field names, as the checks give it). `markNotDone`'s `reason` is the reason's text (the label); the screen sends the label of the chosen setting entry. A refusal is an `Error` named `TransitionRefused`.
- `resetMock(load?)` dates the starting list from `load` (default: now), as a reload does.
- Required-field messages show as soon as the panel opens (Save is off until they are met).
- The module keeps no clinical choice beyond those of C1 to C9; the default reason ids are CIEL's padded with "A"s as named under "The concepts it names".

- The reason and "Complications?" are a `fieldset` carrying `data-piw-field`, holding radio buttons with the values, so the checks' helpers find them. The side panel leaves the page's table clear (the page gains padding on its right while a panel is open).

Run: `npm test` in the module (24 pure tests of `src/clinical/` and `src/data/`); the checks' 105 pure tests and 25 browser tests (full site built with `try-it.sh`'s command, Docker test backend for the login).
