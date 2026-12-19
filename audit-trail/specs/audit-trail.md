# Spec: Audit trail

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 19 Dec 2026 for contract 1 with amendment 1. Built from it the same day (see "Built: what the builder states" at the end), without waiting for approval; the project owner judges the running app afterwards.

## Purpose

A system administrator, or whoever a clinic names to look into its records, needs to answer: who did what, to which record, and when. Who registered this patient, who changed an observation and what was it before, who voided an encounter and why, who logged in or failed to. They need one list of such events, narrowed by user, by patient, by kind of action and by date, and the whole of one event when they pick it.

This module is one page of its own, "Audit trail", reached from the app menu, with two tabs:

- **All activity:** every event across all patients, and logins, newest first, with the four filters. **In this version every event in this tab is mocked**: the test backend keeps no log of events across patients and none of logins (both tried, below). The module's data folder holds a made-up list, and the page says so in an amber band in every state.
- **One patient's record:** a patient found in the backend's own search, and every event the backend can give for that patient's record: the patient record, its encounters (voided ones too), their observations (with each edit as old value and new) and its orders, each created, last changed or voided, by whom and when. **This tab is read from the backend; nothing in it is mocked.**

A side panel on the page shows one event in full. Nothing is ever written.

## What it is modelled on

PIH's audit app for OpenMRS 3, `@pih/esm-audit-app` 2.1.0 in the public repository `PIH/openmrs-esm-pihemr` (`packages/esm-audit-app`, read at its commit of 6 Nov 2026), its README and source. It was read for what it gives the user; nothing was copied.

What it has:

- **A drill-down in three steps**, its place kept in the address so a step can be linked to: find a record (by patient, by user, or by provider); the patient's encounters, newest first, narrowable by encounter type and date, deleted ones hidden unless asked for; then one encounter's audit: who created, changed and deleted it (with the reason), its providers, and the full history of its observations.
- **Each observation tagged** from the backend's own data: edited (it names a previous version), added later (saved after its encounter), deleted (voided and not replaced), previous value (voided and replaced by an edit). Old values are struck through under the value that replaced them.
- **A "Record activity" tab** for a patient: one row per user with how many things they created, edited and deleted, and the events behind the counts.
- **Searching by user** ("what did this account change") through an endpoint of PIH's own backend module, `pihcore`, because the core REST API cannot search observations or encounters by who created or voided them. It is inert without that module and needs a system administration privilege. Searching by provider also goes through `pihcore`.
- **Deleted encounters** found through the free-text encounter search with `includeAll`, because the by-patient encounter search leaves voided encounters out.
- Reading needs the "View Encounters" and "View Observations" privileges. It has no logins.

What O4's module keeps: a patient's record history read from the backend (creation, last change and void of each record; an observation's edit as old and new value; voided encounters found by the free-text search); filters by user and by date. What it changes: one flat list of events, newest first, with a side panel, instead of a drill-down by encounter. What it adds: a list across all patients and logins (mocked, because the test backend has neither); a filter by kind of action; an encounter's void shown once with what it took with it. What it leaves out is under "What it leaves out" (provider search, counts per user, "added later", observation groups, links into the drill-down).

## Where it lives

- **A link "Audit trail" in the app menu** (`app-menu-slot`), opening the module's own page.
- **The page** at `/openmrs/spa/audit-trail`, a screen of the module (`o4Routes`), with the top bar and no left menu.
- **The side panel** is the module's own, on the right of its page, as the procedures and imaging worklist's is. It shows one event and changes nothing.

## What the user sees and does

Mockups 1 to 7, drawn from [mockups/mockups.html](mockups/mockups.html). Every person, user, record and time is made up and belongs to no one; "now" in them is Saturday 19 Dec 2026, 10:30, and the logged-in user is "Admin Mock D".

| Screen or state | Picture |
| --- | --- |
| 1. All activity (mocked) | [mockups/1-all-activity.png](mockups/1-all-activity.png) |
| 2. Filtered by user and action, one event open | [mockups/2-filtered-detail.png](mockups/2-filtered-detail.png) |
| 3. Search by patient, and dates refused | [mockups/3-patient-text-dates-refused.png](mockups/3-patient-text-dates-refused.png) |
| 4. One patient's record: finding the patient | [mockups/4-patient-search.png](mockups/4-patient-search.png) |
| 5. One patient's record: what the backend holds | [mockups/5-patient-record.png](mockups/5-patient-record.png) |
| 6. Nothing matches; a read that failed | [mockups/6-no-match-and-failed.png](mockups/6-no-match-and-failed.png) |
| 7. Paging, and a login | [mockups/7-paging-login.png](mockups/7-paging-login.png) |

1. **The band** (amber), at the top of the page in every state of both tabs: "Partly mocked. "All activity" is made up: this site's backend keeps no log of events across patients and none of logins, so every event in that tab is invented, about made-up users and patients. "One patient's record" is read from the backend."
2. **Two tabs:** "All activity" and "One patient's record". The page opens on "All activity". Each tab keeps its own filters, page and chosen patient while the other is shown; a reload starts afresh.
3. **The filters** (rules F1 to F5), above the list:
   - *User:* "All users", then the users of the tab's events (rule U1).
   - *Patient name or ID* (All activity only): a text box.
   - *Action:* "All actions", then Created, Changed, Voided, Logged in, Login failed. On "One patient's record", only Created, Changed and Voided.
   - *From* and *To:* dates. A "To" before "From" is refused, "'To' is before 'From'; dates not applied", and the dates are not applied until it is put right.
   - *Clear filters,* shown while any filter is set, sets them all back.
   - Any change of a filter returns to the first page.
4. **The list** (rules L1, L2): newest first, `pageSize` events to a page (25 unless the site sets it), with "Showing <first>–<last> of <total> events", "Previous" and "Next" (each off at its end). Each row:
   - *When:* the date and time to the second, "19 Dec 2026, 09:50:00".
   - *User:* the person's name, the username under it; "Unknown user" when the event has none.
   - *Action:* a tag. Created green, Changed grey, Voided red, Logged in blue, Login failed red.
   - *Record:* its kind (Patient record, Encounter, Observation, Order) and its label (rule E7). Under a change with an old value: "<label>, was <old value>". Under a void that took records with it: "with <n> observations and <m> orders" (only the parts above 0; "observation" and "order" when 1). For a login: "—" and "at <location>".
   - *Patient* (All activity only): name and ID; "—" for a login.
   - On All activity, a "mocked" tag on every row.
   - Choosing a row opens it in the side panel.
5. **No event matches** (mockup 6): "No event matches these filters." in place of the list. With no event at all (a patient tab whose patient has none): "No event for this patient."
6. **The side panel** (mockups 2, 5, 7), "Event", read only:
   - *When* (with the weekday), *Who* ("<name> (<username>)", or "Unknown user"), *Action*.
   - *Record:* "<kind>: <label>", for record events.
   - *Patient:* name and ID, for record events.
   - *Value:* "<old> → <new>" for a changed observation; "Previous value not read" when the old version was not handed in (E4); "Value unchanged" when they are equal.
   - *What changed:* for a changed patient record or encounter, "Not kept by the backend: only who changed it last, and when."
   - *Reason given:* for a void; "No reason given" when it has none.
   - *Voided with it:* the folded observations and orders (E5), when above 0.
   - *Where:* for a login or a failed login, the location; left out when it has none.
   - *Source:* "mocked: Made up inside the module; not read from the backend." or "Read from the backend", with one line on where from (the record's audit fields, or the new version of an observation naming the one it replaced).
   - *Open the patient's chart* (`/openmrs/spa/patient/<id>/chart`), only for events read from the backend.
   - "Close", and the ✕, close it. Changing a filter, the page or the tab closes it.
7. **One patient's record** (mockups 4 and 5):
   - At first, a search box "Find a patient by name or ID" and "Search". Search with an empty or only-spaces box does nothing. The backend's matches are listed (name, preferred ID, "Choose"), at most 10, with "More patients match; narrow the search." when the backend says there are more. None: "No patient matches "<text>"."
   - "Choose" reads that patient's record (one line "Reading the record…" while it does), then shows the chosen patient's name and ID with "Change patient", a blue notice, the filters and the list. "Change patient" goes back to the search with its text kept.
   - The blue notice: "Read from the backend. For each record it keeps who created it, who changed it last and who voided it; earlier changes, and what a change to a patient record or encounter was, are not kept."
8. **A failed read** (mockup 6): a patient search or a record read that the backend refuses says so in one line ("The patient search failed." / "The record could not be read from the backend. Nothing is shown. Try again, or choose the patient again.") and shows no event. A record of which any part failed to read shows nothing, not part of it. "All activity" is not affected.
9. **Reloading the page** builds the made-up list afresh from the new load time.

## The rules

**Not clinical.** None of these rules is a clinical rule; each is a choice about what an audit page shows (see "Choices made for the demonstration"). They live in `src/clinical/` as pure functions with tests because the contract keeps a module's rules there. Times are `YYYY-MM-DDTHH:MM:SS` on the clinic's clock, days `YYYY-MM-DD`. Nothing inside reads the clock.

### Events from the backend's records (`src/clinical/events.ts`)

The data folder hands in the chosen patient's records as plain values: the patient, its encounters (voided ones too), every observation of those encounters (voided ones too, each naming its encounter and the version it replaced) and its orders (voided ones too). Each record carries its audit fields: creator and date created, changed by and date changed, voided by, date voided and void reason. Each may be missing.

| # | Rule |
| --- | --- |
| E1 | **Created:** each record gives a `created` event at its date created, by its creator. A record with no date created gives none. A missing creator gives an event with no user ("Unknown user"). |
| E2 | **Changed:** each record with a date changed gives a `changed` event at that time, by its changed-by user (none when missing), with no old or new value. Not when the record is voided and its date changed equals its date voided to the second: that change is the void itself (tried: voiding sets both), and E3 gives it. |
| E3 | **Voided:** each record with a date voided gives a `voided` event at that time, by its voided-by user (none when missing), with its void reason (none when missing or empty). |
| E4 | **An observation's edit:** an observation that names a previous version gives, by E1, an event whose action is `changed`, not `created`; its new value is its own value and its old value that of the previous version when the previous version is handed in, otherwise none. The previous version's `voided` event (E3) is not given: it was replaced, not removed. Its `created` event stays. A missing value is shown "no value". |
| E5 | **A void that took others with it:** an observation or order whose encounter is handed in and voided, and whose own void has the same date voided (to the second), the same voided-by user and the same reason as its encounter's, gives no `voided` event of its own. The encounter's `voided` event counts them (`foldedObservations`, `foldedOrders`). An order with no encounter, or whose encounter was not handed in, is never folded. |
| E6 | Every event carries the patient handed in. |
| E7 | **The record's label:** patient: the patient's name. Encounter: its type and its date and time to the minute ("Consultation, 19 Dec 2026 09:05" on screen; `Consultation, 2026-12-19T09:05` from the function). Observation: "<concept>: <value>". Order: "<order number> <order's description>". A missing part is left out, with its separator; with every part missing, the record's id. |
| E8 | **The event's id:** `<record kind>:<record id>:<action>`, so that each event of a record is told apart (a record has at most one of each). |

### Filters (`src/clinical/filters.ts`)

| # | Rule |
| --- | --- |
| F1 | **User:** when one is chosen, only events whose user has that id. An event with no user is left out while a user is chosen. None chosen: every event. |
| F2 | **Patient text** (All activity only): trimmed; empty means every event. Otherwise only events whose patient's name or ID contains the text, ignoring case. An event with no patient (a login) is left out while there is text. |
| F3 | **Action:** when one is chosen, only events with that action. None chosen: every event. |
| F4 | **Dates:** an event is in when its day is on or after From and on or before To. Either may be empty, and then that side is open. When both are set and To is before From, the range is refused (`toBeforeFrom`) and neither date is applied. |
| F5 | The filters apply together: an event is shown only when every filter lets it in. |
| U1 | **The users offered** are those of the tab's events (before filtering), each once, ordered by name A to Z ignoring case, then by username. Events with no user add none. |

### The list (`src/clinical/list.ts`)

| # | Rule |
| --- | --- |
| L1 | Newest first by time. The same time to the second: by event id, A to Z. |
| L2 | **Pages** of `pageSize` events, numbered from 1. A page number past the last gives the last page; below 1, the first. With no event: page 1 of 0, showing nothing. A `pageSize` that is missing, not a whole number, or outside 1 to 100 counts as 25. |

## Choices made for the demonstration

None is clinical. Made by the spec's author so the builder need not stop for them; **each is not verified by the project owner**.

| # | Choice | Why |
| --- | --- | --- |
| A1 | **What counts as an event:** a patient record, an encounter, an observation or an order created, changed or voided; a login; a failed login. Not: viewing a record, changes to a patient's names, addresses, identifiers or attributes as records of their own, visits, programs, allergies, conditions, appointments, users and metadata. | The four kinds of record the brief names, and logins. The backend gives the audit fields of the others too, but each is more reading for the same kind of answer. |
| A2 | **Only the last change of a record is shown,** because the backend keeps only that (tried). The page says so in the patient tab and never guesses earlier ones. | The backend's own limit. |
| A3 | **An observation's edit is one "Changed" event with the old and new value,** though the backend keeps it as a void and a new observation (tried). | PIH's app reads it the same way ("edited", "previous value"). |
| A4 | **A void that cascades from an encounter is shown once,** on the encounter, with a count (E5). | Voiding an encounter voids its observations and orders with the same user, second and reason (tried); one row each would bury the one act. |
| A5 | **How long a list:** 25 events to a page, newest first, no limit on the total. A patient's whole record is read at once. | Enough to read on one screen. A long record costs one read per encounter (see "What I do not know"). |
| A6 | **Who may see the page: in this demonstration, every logged-in user.** The page checks no privilege and the app menu link is shown to everyone. | For the demonstration only. **Production must restrict it** (see "What production would need"). |
| A7 | **Mocked and real events are never mixed** in one list. "All activity" is wholly mocked and tagged; "One patient's record" is wholly read. | So that no one mistakes a made-up event for a real one, or the other way round. |
| A8 | **Times to the second,** on the clinic's clock. | The backend keeps them to the second; an auditor ordering events needs the seconds. |
| A9 | **A voided patient cannot be chosen:** the backend's patient search leaves them out, even with `includeAll` (tried). Their record's events are not shown here. | The backend's own limit. |
| B1 | **An order's label** is its order number and the backend's own `display` of it, as given ("ORD-282 (NEW) Acetaminophen: Made-up: once" for a free-text order); the module does not rework the text. | The spec's example ("ORD-301 Acetaminophen 325 mg") assumed a description the backend does not give in that form (tried). |
| B2 | **An edited observation gets no separate "Changed" event of its own from E2:** its edit is the one Changed event (E4), so that two events never share an id. A previous version that is handed in but has no value gives the same "Previous value not read" as one not handed in. | E8 says a record has at most one event of each action. |
| B3 | **A replaced observation is not counted among those an encounter's void took with it** (E5), since its void was the edit's. | Its void time differs from the encounter's anyway; stated so that the count is not read as including it. |
| B4 | **The patient text of F2 also matches the patient's record id** besides name and ID. For the mocked list the id is the patient's ID. | Harmless: it only lets a pasted id be found. |
| B5 | **Choosing a patient starts that tab's filters and page afresh;** "Change patient" clears the matches and keeps the text. A failed record read leaves the search box and the matches in place so that the patient can be chosen again. | Spec item 7 and 8 do not say. |
| B6 | **The count line and Previous/Next are shown even with no event** ("Showing 0–0 of 0 events", both off). | Checks read `data-total`. |
| B7 | **Times are turned into the browser's clock** (the clinic's clock in a clinic), to the second. The mocked list's ids are `mock-user-a` to `-d` for users and the patient's ID for patients; its records' ids are `MOCK-Exx-record`. | Interface asks for ids; the table gives none. |
| B8 | **Search by patient** ends a read at the first failed call and shows nothing of the record; more than 10 matches is read from the backend's own `next` link. | Items 7 and 8. |

## What is read

All through the OpenMRS REST API, by files in `src/data/` only, and only for "One patient's record". Nothing is written.

- **Patient search:** `GET /patient?q=<text>&limit=10&v=custom:(uuid,person:(display),identifiers:(identifier,preferred))`. The preferred identifier is the ID; with none preferred, the first.
- **The chosen patient:** `GET /patient/<id>?v=custom:(uuid,person:(display),identifiers:(identifier,preferred),auditInfo)`.
- **Encounters, voided ones too:** `GET /encounter?q=<the patient's ID>&includeAll=true&v=custom:(uuid,encounterDatetime,encounterType:(display),patient:(uuid),voided,auditInfo)`, page after page, keeping those whose patient is the chosen one (the search matches other patients whose name or ID contains the text). A patient with no identifier: the page shows only the patient record's own events and says "This patient has no ID, so their encounters cannot be listed."
- **Observations, voided ones too:** for each encounter, `GET /obs?encounter=<id>&includeAll=true&v=custom:(uuid,concept:(display),value,obsDatetime,voided,previousVersion:(uuid),auditInfo)`, page after page. A coded value is its concept's `display`; a number or text as it is.
- **Orders, voided ones too:** `GET /caresetting?v=custom:(uuid)`, then for each care setting `GET /order?patient=<id>&careSetting=<id>&status=any&includeAll=true&v=custom:(uuid,orderNumber,display,encounter:(uuid),voided,auditInfo)`, page after page.
- **Users:** for each user named in the audit fields, once, `GET /user/<id>?v=custom:(uuid,display,person:(display))`: the name is the person's name, the username the user's `display`. A user that cannot be read keeps the `display` the audit field gave, as both.
- **Times:** the backend's times (`+0000`) are turned into the clinic's clock by the data folder.

The data folder hands the rules plain values in the shapes of "The interface a checks session needs". A record any part of which failed to read is not handed in at all (item 8).

### The mocked list (`src/data/mock/events.ts`)

Dated relative to the moment the data folder is first loaded ("load"): each time is load minus the offset, to the second, so the list is the same whatever day a check runs. The mockups show load as Saturday 19 Dec 2026, 10:30:00. Users and patients are made up and are not in the backend. Records are labelled as E7 would label them.

| Id | Load − | User (username) | Action | Record | Patient | Also |
| --- | --- | --- | --- | --- | --- | --- |
| MOCK-E01 | 5 min | Nurse Mock B (nurse.mock.b) | Logged in | — | — | at Inpatient Ward |
| MOCK-E02 | 12 min | Nurse Mock B | Created | Observation "Weight (kg): 61" | Imara Mockpatient, MOCK-2001 | |
| MOCK-E03 | 12 min | Nurse Mock B | Created | Encounter "Vitals" | Imara Mockpatient | |
| MOCK-E04 | 40 min | Clinician Mock C (clinician.mock.c) | Changed | Observation "Temperature (°C): 37.9" | Tumaini Mockpatient, MOCK-2002 | from 38.9 to 37.9 |
| MOCK-E05 | 58 min | Clerk Mock A (clerk.mock.a) | Login failed | — | — | at Outpatient Clinic |
| MOCK-E06 | 1 h 5 min | Clinician Mock C | Created | Observation "Temperature (°C): 38.9" | Tumaini Mockpatient | |
| MOCK-E07 | 1 h 30 min | Clerk Mock A | Logged in | — | — | at Outpatient Clinic |
| MOCK-E08 | 1 h 32 min | Clerk Mock A | Created | Patient record "Zuri Mockpatient" | Zuri Mockpatient, MOCK-2003 | |
| MOCK-E09 | 2 h | Clinician Mock C | Created | Order "ORD-MOCK-11 Amoxicillin 500 mg" | Tumaini Mockpatient | |
| MOCK-E10 | 2 h 10 min | Clinician Mock C | Voided | Encounter "Consultation, <load's date> 08:05" | Tumaini Mockpatient | reason "Entered for the wrong patient"; 3 observations folded |
| MOCK-E11 | 3 h | Clerk Mock A | Changed | Patient record "Imara Mockpatient" | Imara Mockpatient | |
| MOCK-E12 | 5 h | Admin Mock D (admin.mock.d) | Voided | Patient record "Kito Mockpatient" | Kito Mockpatient, MOCK-2004 | reason "Duplicate record" |
| MOCK-E13 | 1 day 1 h | Admin Mock D | Logged in | — | — | at Outpatient Clinic |
| MOCK-E14 | 1 day 2 h | Nurse Mock B | Voided | Observation "Pulse: 88" | Zuri Mockpatient | reason "Recorded in error" |
| MOCK-E15 | 1 day 3 h | Clinician Mock C | Created | Encounter "Consultation" | Zuri Mockpatient | |
| MOCK-E16 | 2 days | Clinician Mock C | Logged in | — | — | at Outpatient Clinic |
| MOCK-E17 | 3 days | Clerk Mock A | Created | Patient record "Imara Mockpatient" | Imara Mockpatient | |
| MOCK-E18 | 8 days | Nurse Mock B | Logged in | — | — | at Inpatient Ward |

So: 18 events. Created 7, Changed 2, Voided 3, Logged in 5, Login failed 1. Clerk Mock A 5, Nurse Mock B 5, Clinician Mock C 6, Admin Mock D 2. Imara 4, Tumaini 4, Zuri 3, Kito 1, no patient 6. With load at 10:30, E01 to E12 fall on load's day, E13 to E15 on the day before. "Admin Mock D" is a made-up user of the list, not the logged-in user of a check.

### Settings

O3's settings system, under `@o4-modules/audit-trail`. One setting, with a default, so no site sees a missing-settings page.

| Setting | What | Default |
| --- | --- | --- |
| `pageSize` | Events to a page (L2) | `25` |

### Concepts

**None.** The module reads audit fields that every record has, and names no concept, encounter type or other dictionary entry. Nothing was searched for on Open Concept Lab, because there is nothing to search for.

## Backend assumptions, tried

On 19 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0; webservices.rest 3.6.0, fhir2 4.3.0, authentication 2.4.0, event 4.0.0), with short scripts through the REST API and FHIR, as the test backend's admin and as one made-up user made for the trial ("madeup.auditprobe", role System Developer), on four made-up patients (family names Auditpatient, Auditorders, Auditcascade, Auditobsedit). Afterwards every encounter of theirs was voided (which voided their observations and orders) and every patient voided. **What could not be removed:** the made-up user could not be purged (HTTP 500, a constraint: it is the creator of records); it was retired and its person voided, and stays so on that one backend. The voided patients, encounters, observations and orders stay as voided rows, as every void does.

| Assumption | Result |
| --- | --- |
| The backend has an audit log module with a REST resource. | **Tried and false.** No such module is installed (`GET /module`: 31 modules, none an audit log). `GET /auditlog`, `/audit`, `/auditlogs`, `/event`, `/eventlog`: HTTP 404 "Unknown resource". The `event` module 4.0.0 is installed; it has no REST resource and keeps no list. |
| PIH's `pihcore` endpoints (`/pihcore/obsaudit`, `/pihcore/encounteraudit`) are there. | **Tried and false:** HTTP 404 "Unknown resource: v1/pihcore". |
| FHIR has `AuditEvent` or `Provenance`. | **Tried and false.** The capability statement (FHIR 4.0.1) lists neither; `GET /fhir2/R4/AuditEvent` HTTP 404; `Encounter?_revinclude=Provenance:target` HTTP 400 "Invalid _revinclude parameter value". |
| The database has a table of events or logins. | **Looked, not used:** tables named like "log", "audit", "login" or "event" are `idgen_log_entry`, `liquibasechangelog`, `liquibasechangeloglock`, `person_merge_log` and `patient_appointment_audit`. None is a log of record changes or logins. A module may not read the database anyway. |
| Logins are kept somewhere a module can read. | **Tried and false.** No REST resource (`/loginevent`, `/usersession`: HTTP 404). What the backend keeps is two of the user's properties: `lastLoginTimestamp` (set at a successful login, tried) and `loginAttempts` (counts failures, tried: 0 to 1). A failed login appears as a line in the server's own log file; a successful one did not. The authentication module 2.4.0 has classes named `AuthenticationEvent` and `UserLoginTracker` (seen in its files, not read); it adds no table and no REST resource. So: the last login of each user, no history. |
| A patient's `auditInfo` gives creator, date created, changed by and date changed. | **Tried and true** (`v=custom:(auditInfo)`): the made-up user as creator, the admin as changed by after the admin changed the person's birthdate. The person's `auditInfo` is the same. |
| A record's `auditInfo` keeps every change. | **Tried and false:** only the last. An encounter changed and then voided showed `dateChanged` equal to `dateVoided`; the earlier change was gone. |
| An encounter's `auditInfo` gives `voidedBy`, `dateVoided` and `voidReason` once voided, and a voided encounter can still be read by id. | **Tried and true.** Voiding also set `changedBy` and `dateChanged` to the void's (rule E2). FHIR answers a voided encounter by id with HTTP 410. |
| Voiding an encounter voids its observations and orders with the same user, second and reason. | **Tried and true** (two observations and one order, reason "Made-up cascade trial"). |
| Editing an observation keeps the old one. | **Tried and true:** `POST /obs/<id>` with a new value voids the old observation (void reason "REST web service", voided by the editor) and makes a new one whose `previousVersion` names it, created by the editor. The encounter's `auditInfo` is not changed by it (tried). |
| Changing an encounter (its location) can make new versions of its observations. | **Tried and true:** after the encounter's location was changed, its observation had a new version with the same value (shown "Value unchanged"). |
| `GET /obs?encounter=<id>&includeAll=true` lists voided observations with `previousVersion` and `auditInfo`; without `includeAll`, only the current ones. | **Tried and true.** |
| `GET /encounter?patient=<id>&includeAll=true` lists voided encounters. | **Tried and false:** it leaves them out. `GET /encounter?q=<patient's ID>&includeAll=true` lists both, with `patient:(uuid)` to keep the right patient (tried and true). |
| A voided patient can still be found. | **Tried and false:** `GET /patient?q=<ID>` leaves them out, with or without `includeAll=true`, and the encounter free-text search then finds none of their encounters. |
| An order's `auditInfo` gives creator and date created, and after a void voided by, date and reason. | **Tried and true.** `changedBy` stays empty: an order is not changed; a change is a new order. |
| `GET /order?patient=<id>&status=any` lists a patient's orders. | **Tried and false:** refused, "CareSetting is required". With `careSetting` it works; with `includeAll=true` too it lists voided orders (tried and true), without it leaves them out. |
| Records can be listed across patients by creator. | **Tried and false.** The encounter search has no creator parameter: `creator=<user>` is ignored (every encounter of the patient came back). No REST search by creator, changed by or voided by was found for patients, encounters, observations or orders. |
| Encounters can be listed across patients by date or type. | **Tried and false:** `GET /encounter?fromdate=<day>` and `?encounterType=<id>` with no patient: HTTP 500 "getCountOfEncounters failed => query must not be null". |
| Observations can be listed across patients. | **Tried and false:** `GET /obs?concept=<id>` with no patient returned none. |
| Orders can be listed across patients by date. | **Tried and true, not used:** `GET /order?activatedOnOrAfterDate=<day>` with no patient lists every patient's orders since that day with their `auditInfo`; voided ones are left out even with `includeAll`. Orders alone are not an audit trail. |
| Records can be listed across patients by date of last change. | **Tried and true, not used:** FHIR `Encounter`, `Patient` and `MedicationRequest` with `_lastUpdated=ge<time>` count across patients (`_summary=count`). They carry no user, and voided records are left out. |
| Users can be listed with their names. | **Tried and true:** `GET /user?v=custom:(uuid,username,systemId,retired,person:(display))`. The admin's `username` is empty, its `systemId` and `display` "admin", its person "Super User". |
| A link in `app-menu-slot` opens a module's own screen. | **Not tried here;** the procedures and imaging worklist does the same and its checks pass. |
| A user with less than the admin's privileges can read the audit fields. | **Not tried:** the trials read as the admin. |

## Rules (the module's own)

1. The rules are pure functions in `src/clinical/`: E1 to E8, F1 to F5, U1, L1 and L2.
2. Only `src/data/` calls the backend, and only with `GET`. The mock lives in `src/data/mock/` and nowhere else; no screen imports from it.
3. No executed strings. Every text through translations. Synthetic data only: the made-up list names no real person, and the band says what is mocked in every state.
4. Nothing is written to the backend. Mocked and backend events never appear in one list.

## Scenarios

"Load" is the moment the page is first opened. Checks fix the browser's clock to Saturday 19 Dec 2026, 10:30:00 on the clinic's clock unless the scenario says otherwise, so the made-up list is as in the table. "Registrar Mock E" (`mock.registrar.e`) is the made-up user the test set-up adds; "the admin" is the test backend's admin ("Super User"). For "One patient's record", each check makes its own made-up patient and records through the REST API, logged in as the user the scenario names, at the real time (the backend refuses dates in the future), and reads the times back from the backend to compare. It opens the page with its clock fixed to the real time.

1. **The entry is there.** The app menu holds "Audit trail"; choosing it opens `/openmrs/spa/audit-trail` on "All activity".
2. **The band.** It reads "Partly mocked." with the rest of item 1's text on both tabs, with the side panel open, with no match, and with a failed read.
3. **The starting list.** "Showing 1–18 of 18 events". The rows are MOCK-E01 to MOCK-E18 in that order (E02 before E03 at the same time, by L1). Every row is tagged "mocked".
4. **By user.** The user list offers Admin Mock D, Clerk Mock A, Clinician Mock C, Nurse Mock B, in that order (U1). "Clinician Mock C": MOCK-E04, E06, E09, E10, E15, E16.
5. **By patient.** "tumaini": MOCK-E04, E06, E09, E10. "MOCK-2003": E08, E14, E15. "  " (only spaces): all 18. "Wanjiru": "No event matches these filters." and no table.
6. **By action.** "Voided": MOCK-E10, E12, E14. "Logged in": E01, E07, E13, E16, E18. "Login failed": E05.
7. **By date.** From and To both 19 Dec 2026: MOCK-E01 to E12 (12). Both 18 Dec 2026: E13, E14, E15. From 18 Dec 2026 alone: E01 to E15 (15). To 18 Dec 2026 alone: E13 to E18 (6). From 19 Dec and To 18 Dec: To is marked "toBeforeFrom" and all 18 are listed; with "tumaini" as well, the four of scenario 5.
8. **Together, and cleared.** "Nurse Mock B" with "Voided": MOCK-E14 only. "Clear filters": all 18, and every filter is back to its start.
9. **Pages.** With `pageSize` 10 in the site's settings: "Showing 1–10 of 18 events", Previous off. Next: "Showing 11–18 of 18 events", MOCK-E11 to E18, Next off. Choosing "Logged in" then returns to page 1: "Showing 1–5 of 5 events". By the pure tests: `pageSize` 0, 101, 2.5 or missing counts as 25; a page past the last gives the last.
10. **One mocked event.** Choosing MOCK-E10 opens the panel: Saturday 19 Dec 2026, 08:20:00; "Clinician Mock C (clinician.mock.c)"; Voided; "Encounter: Consultation, 19 Dec 2026 08:05"; Tumaini Mockpatient · MOCK-2002; reason "Entered for the wrong patient"; voided with it 3 observations; source mocked; no "Open the patient's chart". Choosing MOCK-E05 shows Login failed, "Clerk Mock A (clerk.mock.a)", where "Outpatient Clinic", and no record or patient. Changing a filter closes the panel.
11. **Finding a patient.** On "One patient's record", searching the made-up patient's ID lists that patient once; "Choose" shows the patient's name and ID with "Change patient". Searching "Zzznomatch" reads "No patient matches "Zzznomatch".". A patient voided before the search is not listed.
12. **A record's history.** As Registrar Mock E: make the patient, then an encounter "Vitals" with one observation Weight (kg) 70. As the admin: change the observation to 72 (`POST /obs/<id>`), then the person's birthdate. The list holds exactly these five events, in L1's order (newest first; records made in the same second by event id):
    - Changed, Patient record, Super User (the birthdate);
    - Changed, Observation "Weight (kg): 72, was 70", Super User;
    - Created, Encounter "Vitals, …", Registrar Mock E;
    - Created, Observation "Weight (kg): 70", Registrar Mock E;
    - Created, Patient record, Registrar Mock E.

    No row is tagged "mocked", and no "Voided" row is listed for the replaced observation (E4). The panel of the observation's change shows "70 → 72" and "Open the patient's chart", which opens `/openmrs/spa/patient/<id>/chart`. The panel of the patient record's change says what changed is not kept.
13. **An encounter voided with what it held.** As Registrar Mock E: make the patient and an encounter "Consultation" with two observations (Weight (kg) 70; Temperature (c) 37.2) and a free-text drug order. As the admin: void the encounter with the reason "Made-up: wrong patient". The list holds one Voided row, the encounter's, by Super User, "with 2 observations and 1 order", its reason in the panel; no Voided row for either observation or the order (E5); no Changed row for the encounter (E2); and the Created rows of the patient, the encounter, the two observations and the order (six events in all).
14. **Filters on a patient's record.** With scenario 12's record: the user list offers Registrar Mock E, Super User, in that order; "Registrar Mock E" leaves the three Created rows; "Changed" leaves the two Changed rows; Action offers only Created, Changed and Voided, and there is no patient box. From and To both the day after today: "No event matches these filters."
15. **A read that fails.** With the backend's encounter reads made to fail (the check intercepts them), choosing a patient shows "The record could not be read from the backend." and no event; "All activity" still lists its 18.
16. **The two tabs keep their own state.** With "Clinician Mock C" chosen on "All activity", switching to "One patient's record" and back finds it still chosen; a patient chosen on "One patient's record" is still chosen after a visit to "All activity". A reload starts on "All activity" with no filter.
17. **The rules on edge cases** (pure tests of E1 to E8, F1 to F5, U1, L1, L2): a record with no date created gives no created event; a creator missing gives an event with no user; a changed date equal to the void date gives no changed event, one second apart gives one; an observation whose previous version is not handed in gives a change with no old value; an observation voided one second after its encounter, or by another user, or with another reason, is not folded; an order with no encounter is not folded; an event with no user is left out while a user is chosen; an event with no patient while there is patient text; F4's edges (an event at 00:00:00 of From and at 23:59:59 of To are in); L1's tie by id.

### Check plan

| Scenarios | Kind |
| --- | --- |
| 17, and the pure parts of 7 (F4), 9 (L2), 12 and 13 (E1 to E5 on the shapes the data folder hands in) | Tests of the pure functions of `src/clinical/`, and of `seedEvents` against the table. No browser, no backend. |
| 1 to 16 | Browser scenarios against the full site and the Docker backend, with the browser's clock fixed (Playwright's `page.clock`). 1 to 10 need the backend only for the login; 11 to 16 make their records through the REST API first and void them afterwards. |

## The interface a checks session needs

Fixed by this spec. A builder that must change a name says so in a section "Built: what the builder states" at the end of this file.

- **Module:** folder `audit-trail`, package `@o4-modules/audit-trail`, `"o4Contract": 1`, `"o4Check": { "setUp": "test-backend/set-up.mjs", "siteSettings": "test-backend/site-settings.json" }`.
- **Routes** (`src/routes.json`): `o4Routes` `[{ "path": "audit-trail", "component": "auditTrailPage" }]`; `extensions` `[{ "name": "audit-trail-app-menu-link", "slot": "app-menu-slot", "component": "auditTrailAppMenuLink" }]`, link text "Audit trail".
- **Address:** `/openmrs/spa/audit-trail`.
- **Settings:** under `@o4-modules/audit-trail`: `pageSize`.
- **On the page.** Everything inside `[data-audit]`, with `data-tab` `all` or `patient`.
  - `[data-audit-band]`: the band, in every state.
  - Tabs `[data-audit-tab="all|patient"]` with `aria-selected`.
  - Filters (each tab has its own; only the shown tab's are in the page):
    - `select[data-audit-filter="user"]`, options valued by user id, `""` for all;
    - `input[data-audit-filter="patient"]` (tab `all` only);
    - `select[data-audit-filter="action"]`, values `""`, `created`, `changed`, `voided`, `loggedIn`, `loginFailed` (the last two on tab `all` only);
    - `input[type=date][data-audit-filter="from"]` and `[data-audit-filter="to"]`;
    - `[data-audit-filter-error="to"]` with `data-reason="toBeforeFrom"` while refused;
    - `[data-audit-clear]` while any filter is set.
  - `table[data-audit-list]`, rows `tr[data-audit-event]` in the shown order, each with:
    - `data-id` (`MOCK-E01` …, or E8's id);
    - `data-at` (`YYYY-MM-DDTHH:MM:SS`);
    - `data-user` (the user id, empty when none);
    - `data-action` (`created`, `changed`, `voided`, `loggedIn`, `loginFailed`);
    - `data-record-kind` (`patient`, `encounter`, `observation`, `order`, empty for a login) and `data-record` (the record id, empty for a login);
    - `data-patient` (the patient id, empty for a login);
    - `data-source` (`mocked`, `backend`);
    - `data-folded-observations`, `data-folded-orders` (numbers).

    A row is a button that opens the panel.
  - `[data-audit-empty]` in place of the table when nothing matches or there is nothing.
  - `[data-audit-count]` with `data-first`, `data-last`, `data-total`; `[data-audit-previous]`, `[data-audit-next]`, each `disabled` at its end.
  - **Tab `patient`:** `[data-audit-patient]` with `data-state` `search`, `searching`, `noMatch`, `results`, `loading`, `ready` or `failed`. Inside: `input[data-audit-patient-search]`, `[data-audit-patient-search-go]`; `[data-audit-patient-result]` per match with `data-patient`, holding `[data-audit-patient-choose]`; `[data-audit-patient-more]` when more match; `[data-audit-patient-chosen]` with `data-patient`, holding `[data-audit-patient-change]`; `[data-audit-patient-no-id]` for a patient with no ID; `[data-audit-failed]` with `data-read` `search` or `record`.
- **The side panel** (inside `[data-audit]`): `[data-audit-detail]` with `data-id`. Fields `[data-audit-detail-field="when|who|action|record|patient|value|whatChanged|reason|folded|where|source"]`, each present only where item 6 shows it; `[data-audit-open-chart]` (backend events only), `[data-audit-detail-close]`.
- **The rules' folder.** Times `YYYY-MM-DDTHH:MM:SS`, days `YYYY-MM-DD`, on the clinic's clock; nothing reads the clock inside. `src/clinical/types.ts` holds:

  ```ts
  type UserRef = { id: string; name: string; username: string };
  type AuditInfo = {
    creator: UserRef | null; dateCreated: string | null;
    changedBy: UserRef | null; dateChanged: string | null;
    voidedBy: UserRef | null; dateVoided: string | null; voidReason: string | null;
  };
  type PatientRef = { id: string; name: string; identifier: string | null };
  type PatientRecord = PatientRef & { audit: AuditInfo };
  type EncounterRecord = { id: string; type: string | null; datetime: string | null; audit: AuditInfo };
  type ObservationRecord = {
    id: string; encounterId: string; concept: string | null; value: string | null;
    previousVersionId: string | null; audit: AuditInfo;
  };
  type OrderRecord = { id: string; encounterId: string | null; number: string | null; description: string | null; audit: AuditInfo };
  type Action = 'created' | 'changed' | 'voided' | 'loggedIn' | 'loginFailed';
  type AuditEvent = {
    id: string; at: string; user: UserRef | null; action: Action;
    record: { kind: 'patient' | 'encounter' | 'observation' | 'order'; id: string; label: string } | null;
    patient: PatientRef | null;
    from: string | null; to: string | null; reason: string | null;
    foldedObservations: number; foldedOrders: number;
    location: string | null; source: 'mocked' | 'backend';
  };
  type Filters = { user: string | null; patient: string; action: Action | null; from: string | null; to: string | null };
  ```

  For a changed observation `from` is the old value (null when not handed in) and `to` the new one; for every other event both are null. `reason` is the void reason (null when missing or empty). `location` is null except for the mocked logins.
  - `src/clinical/events.ts` exports `eventsFromRecords({ patient, encounters, observations, orders })`, with `patient: PatientRecord`, `encounters: EncounterRecord[]`, `observations: ObservationRecord[]`, `orders: OrderRecord[]`, returning `AuditEvent[]` with `source: 'backend'`, in no set order (E1 to E8); and `recordLabel(kind, record)` (E7).
  - `src/clinical/filters.ts` exports `filterEvents(events: AuditEvent[], filters: Filters): AuditEvent[]` (F1 to F5, keeping the order handed in), `dateRangeRefusal({ from, to }): null | 'toBeforeFrom'` (F4), and `usersIn(events: AuditEvent[]): UserRef[]` (U1).
  - `src/clinical/list.ts` exports `sortEvents(events: AuditEvent[]): AuditEvent[]` (L1) and `pageOf(events: AuditEvent[], page: number, pageSize: unknown)` (L2) returning `{ events: AuditEvent[]; page: number; pages: number; first: number; last: number; total: number }`, with `first` and `last` counted from 1 and both 0 when there is no event.
- **The data folder.** `src/data/mock/events.ts` exports `seedEvents(load: string): AuditEvent[]` building the table's 18 events from a load time (`YYYY-MM-DDTHH:MM:SS`), in the table's order. `src/data/audit.ts` exports:
  - `mockedEvents(): AuditEvent[]`, the list seeded once from the module's load time;
  - `searchPatients(text: string): Promise<{ patients: PatientRef[]; more: boolean }>`;
  - `readPatientRecord(patientId: string): Promise<{ patient: PatientRecord; encounters: EncounterRecord[]; observations: ObservationRecord[]; orders: OrderRecord[]; noIdentifier: boolean }>`, rejecting when any read fails.

## Test set-up

The module's own `test-backend/` folder (amendment 1), named in `o4Check`: `set-up.mjs` and `site-settings.json`.

- `set-up.mjs` reads `O4_BACKEND_URL`, `O4_BACKEND_USER` and `O4_BACKEND_PASSWORD`, looks first and leaves alone what is there, and is safe to run twice. It adds one made-up user, `mock.registrar.e` (person "Registrar Mock E", role "System Developer", a made-up password written in the script), so that a check can make records as someone other than the admin. A user that has made records cannot be purged (tried), so the set-up never removes it.
- `site-settings.json` holds `{ "@o4-modules/audit-trail": { "pageSize": 25 } }`; scenario 9 builds with 10.
- Checks make their own patients and records (encounters of type "Vitals" or "Consultation" at "Outpatient Clinic"; a free-text drug order in the Inpatient care setting, with the admin's provider as orderer), and void them afterwards: encounters first, which voids their observations and orders (tried), then the patient. Every free text a check writes is plainly made up ("Made-up: …").

## What production would need

Everything the mock stands in for, and a guard on who may look.

- **A log of record changes across patients, kept by the backend.** The core API cannot list records by who created, changed or voided them, nor encounters or observations across patients (tried). Any of these would do; none is on the test backend:
  - the community audit log module (`openmrs-module-auditlog`), which records each create, update and delete of chosen kinds of record with the properties changed (not installed here, so not tried; whether its REST resource gives what this page needs was not checked);
  - PIH's `pihcore` endpoints, as PIH's app uses them: `GET /ws/rest/v1/pihcore/obsaudit?createdBy=<user>&voidedBy=<user>&startDate=<day>&endDate=<day>` and `GET /ws/rest/v1/pihcore/encounteraudit?createdBy=<user>&changedBy=<user>&voidedBy=<user>&encounterType=<type>&startDate=<day>&endDate=<day>` (read from PIH's README; tried here only to find them absent);
  - FHIR `AuditEvent`, searchable by agent, entity, type and date, or `Provenance` on each resource (neither in fhir2 4.3.0, tried).

  Each would replace `mockedEvents()` with one paged call, `GET <log>?user=<id>&patient=<id>&action=<a>&from=<day>&to=<day>&page=<n>`, filtered and paged on the server, so that a clinic's whole history need not be read into the browser. It would also keep every change, not only the last, and what changed.
- **A log of logins,** successful and failed, with the user, the time and the location or address: a table and a REST resource in a backend module (the authentication module 2.4.0 keeps only each user's last login time and count of failures as user properties, tried). Views of a patient's record ("who looked at this chart") would need the same, recorded by the backend when a record is read.
- **Who may see the page.** A privilege, for instance "View Audit Trail", given only to the roles a clinic names (system administrators, a records officer); the app menu link and the page shown only with it (O3's display conditions), and the log's REST resource refusing without it. Reading the audit fields today needs only the ordinary view privileges, so anyone who can see a patient can read who changed their record through the API; whether that is acceptable is the site's decision (not tried with a lesser user).
- **Voided patients** found for audit: a search that includes them (the patient search does not, tried).
- **Retention and export:** how long the log is kept, and a way to export a list for an inquiry.

## Checks set aside

- **`checks/browser/3-tabs.scenario.ts`, "16. The two tabs keep their own state; a reload starts on All activity with no filter", its last step** (`expectNoFilter(page, 'patient')` after the reload, with the patient tab at `data-state="search"`). It looks for the patient tab's filters (`[data-audit-filter="user"]`) while no patient is chosen. Spec item 7 shows the filters only after "Choose" ("shows the chosen patient's name and ID with 'Change patient', a blue notice, the filters and the list"), so the module has none in that state, and the check is left as written. Every step before it passes; it fails the same way on both runs.

## What it leaves out

- **Views:** who looked at which record. The backend keeps none.
- **Every change but the last,** and what a change to a patient record or encounter was. The backend keeps neither.
- **Names, addresses, identifiers and attributes** of a patient as records of their own; visits, programs, allergies, conditions, appointments, users, roles and metadata.
- **Search by provider,** counts per user ("Record activity"), "added later" for an observation saved after its encounter, observation groups, and links into a drill-down: PIH's app has them.
- **A voided patient's record** (A9).
- **Export and printing.**
- **Restricting who may see the page** (A6): every logged-in user can, in this version.

## What I do not know

- **Whether a flat list suits an auditor better than PIH's drill-down by encounter.** This page puts every event of a record in one list; PIH's puts each encounter's history on its own page. **A physician or records officer should read A1 (what counts), A4 (folding a void) and A6 (who may see it) first.**
- **How slow a long record is.** One read per encounter for its observations; a patient with hundreds of encounters means hundreds of reads before anything is shown. Not tried with a long record.
- **Whether the free-text encounter search finds every encounter of a patient** whose ID is contained in another patient's ID or name: it is filtered back by patient, so it finds no wrong one, but paging through many matches was not tried.
- **What a user with fewer privileges can read** of the audit fields. Not tried.
- **Time zones.** The test backend's clock is UTC; the data folder turns times into the clinic's clock. A clinic far from the server's zone was not tried.

## Notes for `docs/backend-friction.md`

- No audit log: no module, no REST resource, no FHIR `AuditEvent` or `Provenance`. Who changed what across patients cannot be asked of the core API.
- A record's `auditInfo` keeps only its last change, and voiding overwrites it.
- `GET /encounter` with no patient fails with HTTP 500 ("query must not be null") instead of refusing politely; with a patient it leaves voided encounters out whatever `includeAll` says, so voided encounters are found through the free-text search.
- `GET /order?patient=<id>&status=any` needs a care setting; a patient's orders in every setting take one call per setting.
- Logins leave only each user's last login time and count of failures.
- A user who has made records cannot be purged, only retired.

## Built: what the builder states

- No name, attribute or function shape of "The interface a checks session needs" was changed.
- `recordLabel(kind, record)` takes the records of `types.ts` (an encounter's `type` and `datetime`; an observation's `concept` and `value`; an order's `number` and `description`; a patient's `name`); a missing part is left out, with its separator.
- Pure files (`events.ts`, `filters.ts`, `list.ts`, `time.ts`, `types.ts`, `src/data/mock/events.ts`) load under Node's own type stripping (tried: `node -e "import('./src/clinical/events.ts')"`). The module's own tests (`src/clinical/audit-trail.test.ts`) are written for Vitest, as `check:module` runs them.
- The made-up list is also used by nothing but `mockedEvents()`; screens import it from `src/data/audit.ts`.
- `test-backend/set-up.mjs` adds the user `mock.registrar.e` with the made-up password `Registrar123`.
- `test-backend/set-up.mjs` adds the made-up user `mock.registrar.e` (person "Registrar Mock E", role System Developer) with the made-up password `Registrar123` when it is not there, and leaves it alone when it is; the checks were run with `AUDIT_REGISTRAR_PASSWORD=Registrar123`.
