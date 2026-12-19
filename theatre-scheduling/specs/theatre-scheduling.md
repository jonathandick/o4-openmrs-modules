# Spec: Theatre scheduling

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 19 Dec 2026 for contract 1 with amendment 1. Nothing is built. A builder builds from it without waiting for approval; the project owner judges the running app afterwards.

## Purpose

A theatre nurse, a theatre coordinator or a surgeon needs the day's operating list for each theatre: who is booked into which theatre at what time, for what procedure, with which surgeon and anaesthesia, and where each case stands (booked, in theatre, done, postponed, cancelled). They need to send a case into theatre after the sign-in checks, record when it came out, and take a case off the list with a reason when it cannot go ahead, rebooking it when it was postponed. A clinician in a patient's chart needs to book that patient's operation into a theatre and a time slot, and to see the patient's bookings.

This module is two pages:

- **"Theatre list"**, a page of its own reached from the app menu: one day's list, one section per theatre, with a side panel to send a case into theatre, out of theatre, postpone, cancel, read or rebook a booking.
- **"Theatre bookings"**, a page in the patient chart: the patient's bookings and "Book theatre", with the same side panel.

**In this version every booking is mocked.** The test backend has no theatre scheduling module, and its appointments module lacks what a theatre list needs (both tried, below), so the module's data folder holds a made-up list of bookings and keeps every change in the browser tab (`sessionStorage`) until the tab is closed or the list is reset. Both pages say so in a band at the top, in every state. Nothing is read from or saved to a patient's record; the only things read are the logged-in user and, in the chart, the patient's name, identifier, sex and age, both through the framework. "What production would need" lists what would replace the mock.

## What it is modelled on

Read on 19 Dec 2026, for what they give the user; nothing was copied:

- **KenyaEMR's `@kenyaemr/esm-operation-theater-app` 4.0.2-pre.19**, read from the package as published on the npm registry ("An OpenMRS microfrontend for managing operation theater scheduling in KenyaEMR"; repository `palladium-hub/kenyaemr-esm-operation-theater-app`, not read on GitHub).
- **The backend it calls**, `/surgicalBlock`, `/surgicalAppointment` and `/surgicalAppointmentAttributeType`: the resources of Bahmni's operation theatre module for OpenMRS. Known here only through those calls; the module's own source was not read.
- **AMPATH:** no theatre or operation theatre package of AMPATH's was found on the npm registry (searched "ampath theatre", "ampath esm" and the `@ampath` packages listed; its procedures app 4.1.0 has nothing on theatres). AMPATH's GitHub is not reachable from this session's access. Nothing of AMPATH's is modelled here; "modelled on AMPATH" would be untrue.
- **OpenMRS 3 itself** has no theatre app among the `@openmrs` packages (searched "theatre openmrs", "surgery openmrs"); its appointments app books general appointments, read here only through the backend's appointments module (tried, below).

What KenyaEMR's app has:

- **Surgical blocks:** a block of time in one theatre (a location found by a location tag) for one surgeon, with a start and an end. Patients' **surgical appointments** sit inside a block in an order (`sortWeight`), each with attributes: procedure(s), estimated hours and minutes, cleaning time, other surgeon, assistant, anaesthetist, scrub nurse, circulating nurse, notes, bed.
- **A capacity check:** an appointment is refused, "No available slot", when the estimated times and cleaning times of the block's appointments would exceed the block's length.
- **Statuses** `SCHEDULED`, `COMPLETED`, `CANCELLED`. Cancelling asks for a reason, saved in the appointment's notes. "Actual time" records the start and end of the operation (end after start).
- **Views:** a daily and a weekly calendar by theatre, a list view, filters by surgeon, theatre, status and patient, printing, moving a block.
- **A freeze window:** a user without the "OT Admin" role cannot change a booking in the past or within the next 7 days (a site's setting).

What O4's module keeps: a theatre (location) per booking, a day's list by theatre, the procedure, surgeon, estimated time and notes, cancelling with a reason, recording the times in and out. What it changes: no blocks (each booking holds its own theatre and time, and the check is that it does not overlap another booking in the same theatre or of the same patient), and elective lists are held to the theatre's hours and days. What it adds: **in theatre** as a status of its own, reached through three sign-in checks; **postponed** apart from cancelled, with coded reasons and a rebooking; flags for a late start, an overrun and a booking left open from an earlier day; how much of each theatre's day is booked; and a page in the patient chart. What it leaves out is under "What it leaves out".

## Where it lives

- **A link "Theatre list" in the app menu** (`app-menu-slot`), opening the module's own page at `/openmrs/spa/theatre-list` (`o4Routes`), with the top bar and no left menu.
- **A link "Theatre bookings" in the patient chart's left menu** (`patient-chart-dashboard-slot`, dashboard path `theatre-bookings`), opening the module's chart page in the slot `patient-chart-theatre-bookings-dashboard-slot`.
- **The side panel** is the module's own, on the right of each page, not O3's patient-chart workspace (the theatre list is not in a chart, and one panel serves both pages). A half-filled panel is lost if the user leaves the page; "Close" closes it without asking.
- **Moving between the two pages** keeps the mock: it lives in the tab's `sessionStorage`, so a booking made in a chart is on the theatre list, and a reload keeps both.

## What the user sees and does

Mockups 1 to 11, drawn from [mockups/mockups.html](mockups/mockups.html). Every person, booking, date and value is made up; "now" in them is Monday 21 Dec 2026, 10:30.

| Screen or state | Picture |
| --- | --- |
| 1. The day's theatre list (today) | [mockups/1-day-list.png](mockups/1-day-list.png) |
| 2. A closed day, and an earlier day with a booking left open | [mockups/2-other-days.png](mockups/2-other-days.png) |
| 3. Into theatre: the sign-in | [mockups/3-into-theatre.png](mockups/3-into-theatre.png) |
| 4. Out of theatre, a time refused | [mockups/4-out-of-theatre.png](mockups/4-out-of-theatre.png) |
| 5. Postponing: "Other" needs a note | [mockups/5-postpone.png](mockups/5-postpone.png) |
| 6. Cancelling | [mockups/6-cancel.png](mockups/6-cancel.png) |
| 7. A postponed booking, open | [mockups/7-view-postponed.png](mockups/7-view-postponed.png) |
| 8. Rebooking a postponed booking | [mockups/8-rebook.png](mockups/8-rebook.png) |
| 9. Patient chart: no booking yet; a booking refused for an overlap | [mockups/9-chart-book-overlap.png](mockups/9-chart-book-overlap.png) |
| 10. Booking refused: a closed day and outside the hours | [mockups/10-book-refused.png](mockups/10-book-refused.png) |
| 11. Patient chart: the patient's bookings | [mockups/11-chart-bookings.png](mockups/11-chart-bookings.png) |

### The theatre list

1. **The mocked-data band** (amber), at the top in every state, panel open or not: "Mocked data. This site's backend has no theatre scheduling. Every booking on this page is made up or was made in this browser tab, and is kept only in this tab. Nothing is saved to any patient's record." With a button **"Reset mocked list"**, which puts back the starting list (below), dated from now, and closes any panel.
2. **The day:** "Previous day", a date field, "Next day", and "Today" (off when the day shown is today). The page opens on today.
3. **The open-bookings notice** (amber), on every day, when one or more bookings dated before today are still Booked (rule F3): "<n> booking(s) on an earlier day is/are still marked Booked: <dates>. Mark it in theatre, postponed or cancelled." Each date is a link that shows that day. No notice when there is none.
4. **One section per theatre,** in the order of the site's setting `theatres`, each with a header: its name; its hours, or "Closed for elective lists on <weekday>s" on a day not in `electiveDays`; the number of cases; and, on an open day, "<booked> of <hours> booked (<p> %)" (rule U1). A theatre with no booking that day says "No booking."
5. **Each booking is a row,** in the order of rule L1: the time (start–end, rule T1) and the expected minutes; the patient (name, identifier, sex, age in years); the procedure, with "Elective" or "Emergency" (red) under it; the surgeon, with the anaesthesia under it; the status as a tag (Booked grey, In theatre blue, Done green, Postponed amber, Cancelled red) with, under it: "in <hh:mm> · out <hh:mm>" for Done, "since <hh:mm>" for In theatre, the reason's label for Postponed and Cancelled; and the flag of rules F1 to F3 in words: "over by <duration>" (red), "late by <duration>" (amber), "left open since <weekday> <d> <Mon>" (amber). Postponed and cancelled rows are greyed, their time and procedure struck through.
6. **The actions** in each row are those of rule A1: **Into theatre**, **Out of theatre**, **Postpone**, **Cancel**, **Rebook**, **View**.
7. **Into theatre** (mockup 3). The panel names the patient and the booking, then: *Into theatre at*, a date and time starting as now (rule R3); the three sign-in checks, each a checkbox, none ticked at first: "Patient has confirmed identity, site, procedure and consent", "Site marked, or not applicable", "Anaesthesia safety check done". Save is off until all three are ticked and the time is accepted, and the panel says "Tick all three to continue." Save makes the booking In theatre with the time and the logged-in user.
8. **Out of theatre** (mockup 4): *Out of theatre at*, starting as now (rule R4), and an optional *Note*. Save makes it Done with the time and the logged-in user.
9. **Postpone** (mockup 5) and **Cancel** (mockup 6): a **reason** from the site's list (`stopReasons`, rule R5, required) and a **note**, required after "Other", optional otherwise. Save makes it Postponed or Cancelled with the time (now) and the logged-in user. The Cancel panel's save button reads "Cancel booking"; its close button reads "Close".
10. **View** (mockup 7), read only: patient; procedure and priority; slot (theatre, day, start–end, minutes); surgeon and anaesthesia; note, if any; booked (when and by whom); the sign-in (three ticks) and the times in and out with who recorded them, when there are any; the status, with when and by whom for Postponed and Cancelled, the reason and the note; "Rebooked as <id>" or "Rebooked from <id>" when so. A postponed booking not yet rebooked has a **Rebook** button.
11. **Rebook** (mockup 8) opens the booking form (item 15) for the same patient, with procedure, priority, expected minutes, surgeon, anaesthesia and note filled from the postponed booking, and day, theatre and start empty.
12. **Every change shows at once** on the page: the row's status, its actions, its flag, the section's count and booked time, the notice.

### The patient chart

13. **"Theatre bookings"** (mockups 9 and 11): a heading with a **"Book theatre"** button; the band: "Mocked data. Bookings are kept only in this browser tab. Nothing is saved to this patient's record." (with "Reset mocked list"); then, by rule L2, two tables: **"Booked or in theatre"** and **"Done, postponed or cancelled"**, each row with the day and time, theatre, procedure with priority and booking id, surgeon, status (as item 5, with "rebooked from <id>" or "rebooked as <id>"), and the actions of rule A1. A table with no row is left out. With no booking at all: "No theatre booking for this patient."
14. **The patient's details** in the panel and in a booking made here (name, identifier, sex, age) are the chart's patient as the framework gives them; the identifier is the patient's preferred identifier.
15. **The booking form** ("Book theatre", mockups 9 and 10; "Rebook" from item 11 is the same form). The patient (not changeable), then: **Procedure** (from `procedures`), **Priority** (Elective / Emergency, starting as Elective), **Day** (a date), **Theatre** (from `theatres`), **Start** (a time), **Expected minutes** (a number, starting as `defaultDurationMinutes`), **Surgeon** (from the mocked list of surgeons), **Anaesthesia** (from `anaesthesiaTypes`), **Note** (optional). Under the start and minutes: "Ends at <hh:mm>." (or "Ends at <hh:mm> the next day.") once both are given, worked out as the fields change. Each refusal of rules B1 to B7 is shown at its field as soon as the panel opens and as the fields change; each overlap is a line naming the theatre or the patient, the other booking's time, id and procedure. "Book" is off while there is any refusal. Saving makes a new booking, Booked, with the next id, and closes the panel.

## The rules

**Not verified by the project owner.** See "Clinical choices made for the demonstration".

All in `src/clinical/`, pure: "now" is handed in, nothing reads the clock inside. Dates are `YYYY-MM-DD`, times `HH:MM`, date-times `YYYY-MM-DDTHH:MM`, all on the clinic's clock (the browser's). "Today" is now's date. A booking is **active** when its status is Booked, In theatre or Done.

### Time (`src/clinical/time.ts`)

| # | Rule |
| --- | --- |
| T1 | A booking's slot is from `date`T`start` to that plus `durationMinutes`; its end may fall on the next day. |
| T2 | Durations are shown as "<h> h <m> min" from 60 minutes ("1 h 0 min" included) and "<m> min" under 60. |
| T3 | Weekdays are numbered 1 (Monday) to 7 (Sunday). |

### Status (`src/clinical/status.ts`, `TRANSITIONS`)

| # | From | Action | To | Records |
| --- | --- | --- | --- | --- |
| S1 | Booked | Into theatre | In theatre | `inAt` (R3), `inBy` = the logged-in user, `signIn` (all three true) |
| S2 | In theatre | Out of theatre | Done | `outAt` (R4), `outBy`, `outNote` (may be empty) |
| S3 | Booked | Postpone | Postponed | `stoppedAt` = now, `stoppedBy`, `reasonId`, `note` |
| S4 | Booked | Cancel | Cancelled | as S3 |
| S5 | In theatre | Postpone or Cancel | refused | a case in theatre only comes out of theatre |
| S6 | Done, Postponed or Cancelled | any | refused | all three are final |
| S7 | Booked | Out of theatre | refused | a case goes into theatre first |
| S8 | In theatre | Into theatre | refused | |

| # | Rule |
| --- | --- |
| I1 | **Into theatre** is offered, and accepted by the data folder, only for a booking dated today. A booked case from an earlier day (F3) or a later day cannot go into theatre; it can be postponed or cancelled. |
| RB1 | **Rebook** is offered for a Postponed booking with no `rebookedAs`, and nowhere else. It makes a new booking (held to B1 to B7) with `rebookedFrom` = the postponed one's id, and sets the postponed one's `rebookedAs`. A second rebooking of the same booking is refused. |

### The actions offered (`actionsFor`, A1)

| Status | Actions, in this order |
| --- | --- |
| Booked, dated today | Into theatre, Postpone, Cancel, View |
| Booked, any other day | Postpone, Cancel, View |
| In theatre | Out of theatre, View |
| Done, Cancelled | View |
| Postponed | Rebook (only with no `rebookedAs`), View |

### Booking (`src/clinical/booking.ts`)

A candidate booking is the form's values. `bookingRefusals` returns every refusal, in the order of the rules; an empty list means it may be saved.

| # | Rule | Refusal |
| --- | --- | --- |
| B1 | Procedure, priority, day, theatre, start, expected minutes, surgeon and anaesthesia are each required (empty or only spaces is missing). | `{ field, reason: 'required' }` for each |
| B2 | Expected minutes must be a whole number from `minDurationMinutes` (15) to `maxDurationMinutes` (720), both included. "60.5", "abc", "14" and "721" are refused. | `{ field: 'duration', reason: 'outOfRange' }` |
| — | B3 to B7 are worked out only when day, theatre, start, priority and a duration accepted by B2 are all given. | |
| B3 | The slot may not start before now (to the minute); starting at now is accepted. | `{ field: 'start', reason: 'past' }` |
| B4 | **Elective** only: the day's weekday must be in `electiveDays`. | `{ field: 'date', reason: 'closedDay' }` |
| B5 | **Elective** only: the slot must lie within the theatre's hours on that day: start not before `opens`, end not after `closes` (a start equal to `opens` and an end equal to `closes` are accepted; an end on the next day is after `closes`). | `{ field: 'start', reason: 'outsideHours' }` |
| B6 | The slot may not overlap any active booking in the same theatre. Two slots overlap when each starts before the other ends; touching (one ends as the other starts) is not overlap. A Booked or Done booking occupies its slot (T1); an In theatre booking occupies from its slot's start to the later of its slot's end and now. One refusal per booking overlapped, in the order of their slot start, then booking number. | `{ field: 'start', reason: 'theatreOverlap', with: <id> }` |
| B7 | The slot may not overlap (as B6) any active booking of the same patient in any theatre, other than one already named under B6. Patients are the same when their `key` is (the backend uuid for a chart patient; the identifier for a made-up one). | `{ field: 'start', reason: 'patientOverlap', with: <id> }` |

An **emergency** booking is held to B1, B2, B3, B6 and B7, not to B4 or B5.

### Times recorded (`src/clinical/times.ts`)

| # | Rule |
| --- | --- |
| R3 | `inAt` before 00:00 of the booking's day: refused, `'beforeDay'`. After now (to the minute): refused, `'future'`. Checked in that order. 00:00 of the day and now are accepted. |
| R4 | `outAt` before `inAt`: refused, `'beforeIn'`. After now: refused, `'future'`. Checked in that order. Equal to `inAt`, or to now, is accepted. |
| R5 | Postpone and Cancel: no reason chosen is refused, `{ field: 'reason', reason: 'required' }`; with the reason `otherReason`, a note empty after trimming spaces is refused, `{ field: 'note', reason: 'required' }`. |
| R6 | Into theatre: any of the three sign-in checks not ticked is refused, `{ field: 'signIn', reason: 'required' }`. |

### Flags (`src/clinical/flags.ts`)

At most one flag per booking, worked out again every minute while a page is open.

| # | Rule |
| --- | --- |
| F1 | **Late:** Booked, dated today, and now − slot start > `lateStartMinutes` (30) minutes. Minutes = now − slot start. Exactly 30 is not late. |
| F2 | **Over:** In theatre and now − (`inAt` + `durationMinutes`) > 0. Minutes = that difference. Exactly at `inAt` + duration is not over. |
| F3 | **Left open:** Booked and dated before today. No minutes. |

### The day's list (`src/clinical/list.ts`)

| # | Rule |
| --- | --- |
| L1 | For a day and each theatre (in `theatres`' order): the bookings dated that day in that theatre, every status included, by slot start, then booking number. |
| U1 | For each theatre and day: **cases** = the number of active bookings; **booked minutes** = the sum, over active bookings, of the minutes of each slot that fall within the theatre's hours on that day (an emergency at 06:40–07:30 adds 0); **hours** = `closes` − `opens`; **percent** = booked ÷ hours × 100, rounded half up to a whole number. On a day not in `electiveDays` the theatre is **closed**: cases and booked minutes are still worked out, percent is none. |
| U2 | **Open bookings from earlier days:** every Booked booking dated before today; the notice gives their count and their distinct dates, oldest first. |
| L2 | **The patient's bookings:** those whose patient key is the patient's. First, Booked and In theatre, by slot start, oldest first (a booking left open from an earlier day comes first); then Done, Postponed and Cancelled, by slot start, newest first. Ties by booking number, the same way. |

## Clinical choices made for the demonstration

Made by the spec's author so the builder need not stop for them. **Each is not verified by the project owner.** None comes from a guideline read line by line for this spec.

Sources:
- **[KE]** KenyaEMR's `@kenyaemr/esm-operation-theater-app` 4.0.2-pre.19, as above.
- **[BAH]** Bahmni's operation theatre backend resources, known only through [KE]'s calls.
- **[APPT]** The OpenMRS appointments module 2.1.0 as it answers on the test backend (tried, below).
- **[WHO]** World Health Organization, *WHO Surgical Safety Checklist*, first edition, 2009: its "Sign in" part, before induction of anaesthesia. Taken from the author's knowledge of the published one-page checklist; **not re-read for this spec.**
- **[CIEL]** The CIEL dictionary on Open Concept Lab, 19 Dec 2026. **[SCT]** SNOMED CT, as SNOMED International's GPS source on Open Concept Lab.

| # | Choice | Source |
| --- | --- | --- |
| C1 | **Five statuses:** booked, in theatre, done, postponed, cancelled. Done, postponed and cancelled are final (S6); a postponed booking is rebooked as a new one (RB1). | [KE] and [BAH] have scheduled, completed and cancelled. "In theatre" and "postponed" are the module's own, from the task's description of what implementers run; [CIEL] 168352 "Surgery postponed" and [SCT] 29242007 "Canceled operative procedure" show both are recorded as findings. |
| C2 | **Into theatre needs three sign-in checks:** identity, site, procedure and consent confirmed; site marked or not applicable; anaesthesia safety check done. | [WHO] Sign in, **abridged**: it also asks about a pulse oximeter, known allergy, difficult airway or aspiration risk, and risk of more than 500 ml blood loss. Left out for size. The checks are confirmations, not a record of the checklist's answers. |
| C3 | **Into theatre only on the booking's day** (I1). | The module's own: a list is worked on the day; a case from another day should be rebooked. |
| C4 | **Elective lists on Monday to Friday, within each theatre's hours** (B4, B5); defaults Theatre 1 and 2 08:00–17:00, Minor theatre 08:00–13:00. **Emergencies at any time** on any day. | The module's own; [APPT] has hours per service and reports a booking outside them ("SERVICE_UNAVAILABLE", tried). The days and hours are **placeholders**: a site sets its own. |
| C5 | **No two active bookings overlap in a theatre;** touching is allowed; **no turnover or cleaning time** between cases. | Overlap: the module's own (a theatre holds one case at a time). [KE] instead adds a cleaning time per case and checks the sum against its block. A turnover time is common practice but no number was found to cite; left out rather than invented. |
| C6 | **No patient in two overlapping bookings,** in any theatre (B7). | [APPT] reports "PATIENT_DOUBLE_BOOKING" (tried). |
| C7 | **A booked case is "late" 30 minutes after its start** (F1), a site's setting. | **No source found;** a placeholder. Neither [KE] nor [APPT] flags it. |
| C8 | **A case is "over" when it has been in theatre longer than its expected minutes** (F2), from its time into theatre, not its planned start. | The module's own. [KE] records actual times but does not flag. |
| C9 | **Reasons to postpone or cancel:** patient did not attend, patient declined, patient not fit for surgery, equipment not available, supplies not available, theatre time ran out, other (with a note). One list for both. | Assembled by the author from [CIEL] answers (below); [CIEL] has no question "reason surgery postponed or cancelled". "Theatre time ran out" has **no concept** in CIEL (searched); kept because a list running out of time is a common reason for postponing, by the author's understanding, **not from a cited source**. |
| C10 | **Expected minutes from 15 to 720.** | The module's own bounds against typing errors. |
| C11 | **Priority: elective or emergency.** [CIEL] 163295 "Surgery urgency" also has "Urgent" (1883); left out, so that the one rule that differs (B4, B5) has two cases. | [CIEL] 163295 |
| C12 | **Anaesthesia: general, spinal, epidural, local, sedation.** | [CIEL] procedure concepts (below). CIEL's question 164254 "Anesthesia type" lists other answers (blocks, inhalation, dissociative, sedation); general, spinal, epidural and local are not among them as read. |
| C13 | **How much of the day is booked** counts planned minutes of booked, in-theatre and done cases inside the opening hours (U1), not actual minutes. | The module's own. |
| C14 | **Anyone logged in may book, send into theatre, postpone or cancel; no freeze window.** | The module's own, for the demonstration. [KE] freezes bookings in the past and the next 7 days for users without "OT Admin". |

## What is read and what is saved

**In this version, nothing from the backend by the module.** All bookings and every change come from `src/data/`, which answers from a made-up list kept in the tab's `sessionStorage` under the key `o4-theatre-scheduling-mock` (`src/data/mock/`). The logged-in user's name ("by") is the framework's session (`useSession`); the chart's patient (uuid, name, preferred identifier, sex, age) is the framework's patient of the chart (`usePatient`), both already read by the shell. The surgeons are a mocked list in `src/data/mock/surgeons.ts`.

The data folder's functions have the shape of the calls that would replace the mock, so the screens do not change when it goes. Each returns a promise.

- `listBookings()`: every booking.
- `listSurgeons()`: `[{ id, name }]`.
- `bookTheatre(candidate, { by, now })`: checks B1 to B7 again; resolves with the new booking or rejects with the refusals.
- `rebook(id, candidate, { by, now })`: as `bookTheatre`, and RB1.
- `intoTheatre(id, { inAt, by, signIn, now })`, `outOfTheatre(id, { outAt, by, note, now })`, `postpone(id, { by, reasonId, note, now })`, `cancel(id, { by, reasonId, note, now })`: each resolves with the booking as changed, or rejects with the transition refused (S5 to S8, I1, R3 to R6).
- `resetMock(load?)`: the starting list again, dated from `load` (default: now).

A booking is: `{ id: string; number: number; patient: { key: string; uuid: string | null; name: string; identifier: string; sex: 'F' | 'M' | 'O' | 'U'; age: number | null }; date; theatreId; start; durationMinutes; procedureId; priority: 'elective' | 'emergency'; surgeonId; anaesthesiaId; note: string; status: 'booked' | 'inTheatre' | 'done' | 'postponed' | 'cancelled'; bookedAt; bookedBy; inAt; inBy; signIn: { identity: boolean; siteMarked: boolean; anaesthesiaCheck: boolean } | null; outAt; outBy; outNote; stoppedAt; stoppedBy; reasonId; stopNote; rebookedAs: string | null; rebookedFrom: string | null }`, with `null` for what is not recorded. New ids are `TB-` and the next number, two digits at least (`TB-13`).

### The made-up starting list (`src/data/mock/bookings.ts`)

Dated from the moment the mock is first made in the tab ("load", kept with it): "D" is load's date, and times are on the clock as written, so checks fix the clock to Monday 21 Dec 2026, 10:30 (the mockups' "now"). Patients are made up and are not in the backend; their ages are fixed in the list. Every booking was booked at D − 5 days, 12:00, by "Clinician Mock A", except TB-02 (D 09:10) and TB-05 (D 06:20), also by "Clinician Mock A". Surgeons: `MOCK-SURGEON-A` "Surgeon Mock A", `-B` "Surgeon Mock B", `-C` "Surgeon Mock C".

| Id | Day | Theatre | Start | Min | Procedure (CIEL) | Priority | Anaesthesia | Surgeon | Patient (made up) | Status and what is recorded |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TB-01 | D | T1 | 08:00 | 90 | Repair of inguinal hernia (161791) | Elective | General | A | Juma Mockpatient, MOCK-2001, M, 52 | Done: sign-in all ticked; in D 08:05 and out D 09:20, both by Nurse Mock B; note "Mesh repair, no complications." |
| TB-02 | D | T1 | 09:30 | 60 | Exploratory laparotomy (161789) | Emergency | General | A | Baraka Mockpatient, MOCK-2002, M, 34 | In theatre since D 09:25 by Nurse Mock B, sign-in all ticked |
| TB-03 | D | T1 | 11:00 | 120 | Total abdominal hysterectomy (161830) | Elective | Spinal | B | Rehema Mockpatient, MOCK-2003, F, 47 | Booked |
| TB-04 | D | T1 | 14:00 | 90 | Open reduction of fracture of shaft of femur with internal fixation (162014) | Elective | Spinal | C | Hamisi Mockpatient, MOCK-2004, M, 29 | Booked |
| TB-05 | D | T2 | 06:40 | 50 | Emergency caesarean section (159739) | Emergency | Spinal | B | Zawadi Mockpatient, MOCK-2005, F, 26 | Done: in D 06:45, out D 07:35, both by Nurse Mock C; note "Live baby; uterus closed in two layers." |
| TB-06 | D | T2 | 09:00 | 45 | Tubal ligation procedure (1472) | Elective | Spinal | B | Neema Mockpatient, MOCK-2006, F, 33 | Booked |
| TB-07 | D | T2 | 10:00 | 60 | Debridement of skin wound (163961) | Elective | General | C | Faraji Mockpatient, MOCK-2007, M, 41 | Postponed D 08:40 by Nurse Mock C: Supplies not available, "No sterile major set until 14:00." |
| TB-08 | D | T2 | 13:00 | 60 | Appendectomy (161768) | Elective | General | A | Pendo Mockpatient, MOCK-2008, F, 19 | Cancelled D 09:50 by Clinician Mock A: Patient declined, no note |
| TB-09 | D | MT | 10:45 | 30 | Manual vacuum aspiration (159728) | Elective | Sedation | C | Amani Mockpatient, MOCK-2009, F, 24 | Booked |
| TB-10 | D + 1 | T1 | 08:00 | 60 | Extraction of cataract (161865) | Elective | Local | B | Imani Mockpatient, MOCK-2010, F, 67 | Booked |
| TB-11 | D + 1 | T1 | 09:00 | 90 | Repair of inguinal hernia (161791) | Elective | Spinal | A | Bakari Mockpatient, MOCK-2011, M, 58 | Booked |
| TB-12 | D − 3 | T2 | 14:00 | 60 | Repair of inguinal hernia (161791) | Elective | General | A | Salim Mockpatient, MOCK-2012, M, 63 | Booked (left open, F3) |

Each made-up patient's `key` is their identifier and `uuid` is `null`. The next new booking is TB-13.

So at load (Mon 21 Dec 2026, 10:30): Theatre 1 has 4 cases, 360 of 540 minutes booked (67 %); Theatre 2 has 2 cases (TB-05, TB-06), 45 of 540 (8 %); Minor theatre 1 case, 30 of 300 (10 %). TB-02 is over by 5 min, TB-06 late by 90 min, TB-12 left open. The seeds are not held to B1 to B7 (D may be any weekday).

### Settings

O3's settings system, under `@o4-modules/theatre-scheduling`. Every setting has a default, so no site sees a missing-settings page in this version. Concept ids are CIEL's, padded with "A"s to 36 characters.

| Setting | What | Default |
| --- | --- | --- |
| `theatres` | `[{ "id", "name", "opens", "closes" }]`, in display order | `T1` "Theatre 1" 08:00–17:00; `T2` "Theatre 2" 08:00–17:00; `MT` "Minor theatre" 08:00–13:00 |
| `electiveDays` | B4, U1: weekdays 1 to 7 | `[1, 2, 3, 4, 5]` |
| `lateStartMinutes` | F1 | `30` |
| `minDurationMinutes`, `maxDurationMinutes` | B2 | `15`, `720` |
| `defaultDurationMinutes` | the form's starting value | `60` |
| `procedures` | `[{ "id", "label" }]`, the form's list | the ten procedures of the starting list, by label in alphabetical order (161768, 159739, 161789, 161865, 1472, 159728, 162014, 161791, 161830, 163961), plus Cesarean section (1171) |
| `anaesthesiaTypes` | `[{ "id", "label" }]` | General (161909), Spinal (160326), Epidural (161912), Local (161914), Sedation (164244) |
| `stopReasons` | `[{ "id", "label" }]`, R5 | Patient did not attend (164143), Patient declined (127750), Patient not fit for surgery (168353), Equipment not available (165386), Supplies not available (165183), Theatre time ran out (`THEATRE-TIME-RAN-OUT`, no concept), Other (5622) |
| `otherReason` | the reason that needs a note | `5622AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` |

The labels come from the settings, not the backend, because the module makes no call in this version.

### The concepts it names

Searched on 19 Dec 2026 on CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, candidates read with their answers), then SNOMED CT (SNOMED International's GPS source on Open Concept Lab) where CIEL had nothing; and in the Docker test backend's dictionary by CIEL id. They name the settings and what production would save; in this version nothing is saved under them.

| Use | Concept | In the test backend? | Searched with; turned down |
| --- | --- | --- | --- |
| The procedure booked (question) | CIEL 1651 "Name of procedure performed" | Yes | "surgical procedure", "operation". 159619 "Surgical procedure" (an answer, unspecified) turned down |
| Procedures (the list) | CIEL 161791, 161789, 161830, 162014, 159739, 1472, 163961, 161768, 159728, 161865, 1171 | 161768 and 1472 yes; **the others no** | "inguinal hernia repair", "exploratory laparotomy", "total abdominal hysterectomy", "open reduction internal fixation femur", "caesarean section", "tubal ligation", "debridement of wound", "appendectomy", "manual vacuum aspiration", "cataract extraction". 170803 "Hernia repair" and 170802 "Laparotomy" turned down for the more exact ones |
| Theatre | CIEL 164834 "Operating room" (a location kind); in production a theatre is a **location** | No | "theatre", "theater", "operating theatre". 167133 "Operating theater identification code" (text) not needed with locations |
| Time into and out of theatre | CIEL 169544 "OR theater entry date/time", 169545 "OR theater exit date/time" | **No** | "theatre", "OR" |
| Surgeon | CIEL 164221 "Operating surgeon" (a role); in production a **provider** | No | "surgeon". 166688 "Surgeon name" (text) turned down |
| Priority (question) | CIEL 163295 "Surgery urgency"; answers 163294 "Elective (status)", 1882 "Emergency (status)" | **No** | "surgery cancelled", "surgery urgency". 1883 "Urgent" left out (C11) |
| Anaesthesia (question) | CIEL 164254 "Anesthesia type" | **No** | "anesthesia type", "anaesthesia" |
| Anaesthesia types | CIEL 161909 "General anesthesia", 160326 "Spinal anesthesia", 161912 "Epidural anesthesia", 161914 "Local anesthesia", 164244 "Intravenous sedation" | **No** | answers of 164254 read; see C12 |
| Sign-in done | CIEL 168317 "Surgical safety checklist performed" (Yes 1065 / No 1066 / Unknown) | 168317 **no**; 1065, 1066 yes | "surgical safety checklist", "informed consent" (1710 "Informed consent", Boolean, would hold consent alone), "site marked" (nothing) |
| Postponed | CIEL 168352 "Surgery postponed" (Finding) | **No** | "surgery postponed", "reason surgery postponed" |
| Cancelled | CIEL 165170 "Cancelled"; SNOMED CT 29242007 "Canceled operative procedure" | 165170 yes | "surgery cancelled", "operation cancelled", "procedure cancelled". SCT 764870008 and 764871007 (cancelled before or after induction) left for a site |
| Reason postponed or cancelled (question) | **none found** in CIEL or SNOMED GPS | — | "reason for cancellation", "surgery cancelled reason", "reason surgery postponed". A site would make one, or save the reason as the answer to 168352 / 165170 in an observation group |
| Reasons | CIEL 164143 "No show, failed to attend", 127750 "Refusal of treatment by patient", 168353 "Surgery contraindicated", 165386 "Equipment not available", 165183 "Supplies not available", 5622 "Other" | 127750, 165183, 5622 yes; **164143, 168353, 165386 no** | "patient did not attend", "refusal of treatment", "medically unfit" (nothing nearer than 168353), "equipment not available", "no blood available" |
| Reason "Theatre time ran out" | **none found** | — | "no theatre time", "theatre time", "list overran". A new concept |
| Operation abandoned (not used) | CIEL 163877 "Operation abandoned" | No | found with "operating theatre"; for a case stopped in theatre, left out (S5) |

**Also found, not used:** CIEL 164253 "Classification of patient's anesthesia risk" with ASA classes 160327 to 160332; 168350 "Ready for surgery"; 168097 "Surgery planned"; 161937 "Postoperative anaesthesia care unit (PACU)"; 166690 "Operating theater nurse name".

**New concepts production would need:** a question for the reason a surgery was postponed or cancelled (or a site's agreed way of recording it), and an answer "Theatre time ran out".

## Backend assumptions, tried

On 19 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0, started on this machine for this spec), with short scripts through the REST API, on two made-up patients ("Theatretrial Mockpatient", "Theatretrialtwo Mockpatient"). What was made there stays on that local backend only. The module uses none of these calls in this version; they are what production would use, and why the mock is needed.

| Assumption | Result |
| --- | --- |
| The backend has the operation theatre resources KenyaEMR's app calls (`/surgicalBlock`, `/surgicalAppointment`, `/surgicalAppointmentAttributeType`). | **Tried and false:** HTTP 404 "Unknown resource" for each. No theatre module is installed. |
| The backend has the appointments module. | **Tried and true:** `appointments` 2.1.0, with three services ("General Medicine service", "Outpatient Department", "Rehabilitation service"); no theatre service. |
| The backend has a location for a theatre, or a location tag for theatres. | **Tried and false.** Its locations are wards, clinics, pharmacy, store and "Site 1" to "Site 50"; no tag for theatres. |
| A location tag and theatres tagged with it can be made through REST and listed by the tag's name. | **Tried and true** ("Operating Theatre (trial)", "Theatre 1 (trial)", "Theatre 2 (trial)"; `GET /location?tag=<name>` lists both), **with the tags given by uuid**. Given by name ("Appointment Location"), the location is **refused**: HTTP 500 "Cannot invoke … getLocationTagId() because tag is null". |
| An appointment service for theatre, with hours and a theatre location, can be made. | **Tried and true** (`POST /appointmentService`, 08:00–17:00). |
| A booking can be held as an appointment: patient, service, theatre (location), start and end, provider (as surgeon), comments. | **Tried and true** (`POST /appointment`). Times come back as milliseconds since 1970, not as text. |
| The procedure can be held as the appointment's `reasons` (`[{ "conceptUuid": … }]`). | **Tried and false:** saved without error, `reasons` empty. Not pursued (the right shape was not found). |
| The appointments module refuses a second booking overlapping in the same theatre. | **Tried and false:** accepted, both for the same patient and for another. |
| `POST /appointments/conflicts` reports a clash. | **Tried: true for the same patient** at an overlapping time ("PATIENT_DOUBLE_BOOKING"), **true outside the service's hours** ("SERVICE_UNAVAILABLE", before 08:00 and after 17:00); **false for another patient in the same theatre at the same time**: HTTP 204, no conflict. A theatre clash is not found by the backend. |
| Statuses Scheduled → CheckedIn → Completed, and Cancelled and Missed, can be set (`POST /appointments/{uuid}/status-change`). | **Tried and true.** CheckedIn could stand for "in theatre". |
| "Postponed" is a status. | **Tried and false:** HTTP 500 "No enum constant … AppointmentStatus.Postponed". |
| The backend refuses a status out of order. | **Tried and false:** Completed → Scheduled and Cancelled → Scheduled were both accepted. |
| A reason can be given with a status change. | **Tried and false:** a `reason` field is ignored. The reason can only be written into the appointment's `comments` by editing the appointment (tried and true). |
| An emergency can be marked. | **Tried and true** as `priority: "Emergency"`; `appointmentKind: "Emergency"` is refused, HTTP 400. |
| A day's bookings can be listed (`GET /appointment/all?forDate=…`), and a patient's (`POST /appointments/search` with `patientUuid`). | **Tried and true.** |
| `POST /appointments/search` with a date range and `locationUuid` lists one theatre's bookings. | **Tried and false:** the location was ignored; both theatres' bookings came back. A theatre's list is filtered on the client. |
| The backend has an encounter type for theatre or surgery. | **Tried and false:** none among its 19 encounter types. |
| The concepts named above are in the test backend's dictionary. | **Tried:** most are not (see the table). |
| The logged-in user has a provider. | **Tried and true** for the admin (`GET /provider?q=admin`). |
| A made-up patient can be created for a chart check (OpenMRS ID from idgen). | **Tried and true.** |
| A link in `app-menu-slot` opens a module's own screen. | **Not tried here:** the procedures and imaging worklist module in this repository uses the same slot and its checks are run there; a screen of a module's own is the contract's `o4Routes`. |
| A page in `patient-chart-dashboard-slot` opens in the chart. | **Not tried here:** the oncology status module in this repository uses the same slot, with checks run. |
| The framework gives the chart's patient and the logged-in user without a call by the module. | **Not tried here:** the framework's `usePatient` and `useSession` are used so by modules here (the HIV care panel, the oncology status page). |
| `sessionStorage` keeps the mock across a reload and a move between the two pages in one tab. | **Not tried:** nothing is built. It is how browsers keep `sessionStorage`; the checks will show it. |

## Rules (the module's own)

1. Clinical and scheduling logic is pure functions in `src/clinical/`: T1 to T3, S1 to S8, I1, RB1, A1, B1 to B7, R3 to R6, F1 to F3, L1, L2, U1, U2. The transitions are one table in the code, each line naming its rule.
2. Only `src/data/` would call the backend; in this version it calls nothing. The mock lives in `src/data/mock/` and nowhere else; no screen imports from it.
3. No executed strings. Every text through translations. Synthetic data only: the made-up list names no real person, and the band says the data is mocked in every state of both pages.
4. Nothing is saved to the backend in this version, and neither page says or implies that it was.

## Scenarios

Unless a scenario says otherwise, the browser's clock is fixed to **Monday 21 Dec 2026, 10:30** on the clinic's clock, each check starts in a fresh browser context (so `sessionStorage` is empty and the mock is made at that time), and the list is as in the table above. "The logged-in user" is the test backend's admin. A chart scenario makes its own made-up patient in the backend and opens that patient's chart.

1. **The entries are there.** The app menu holds "Theatre list"; choosing it opens `/openmrs/spa/theatre-list` showing Mon 21 Dec 2026 (the date field reads 2026-12-21), with "Today" off. A patient's chart has "Theatre bookings" in its left menu, opening the module's chart page.
2. **The mocked band.** On the theatre list, on the chart page, and with each side panel open, the band reads "Mocked data." with the rest of item 1's (or item 13's) text, and holds "Reset mocked list".
3. **The starting list.** Theatre 1 lists TB-01, TB-02, TB-03, TB-04; Theatre 2 TB-05, TB-06, TB-07, TB-08; Minor theatre TB-09, in that order (L1), with the statuses of the table. Sections are in the order Theatre 1, Theatre 2, Minor theatre.
4. **How much is booked.** Theatre 1: 4 cases, 360 of 540 minutes, 67 %, "6 h 0 min of 9 h 0 min booked (67 %)". Theatre 2: 2 cases, 45, 540, 8 %. Minor theatre: 1 case, 30, 300, 10 % (U1).
5. **Flags.** TB-02 "over by 5 min"; TB-06 "late by 1 h 30 min"; TB-03, TB-04 and TB-09 no flag. Pure tests: a booked case dated today is not late at exactly `lateStartMinutes` after its start and is late one minute later; a case in theatre is not over at exactly `inAt` + duration and is over one minute later; a booked case dated yesterday is left open, one dated today or tomorrow is not.
6. **Earlier days left open.** The notice reads "1 booking on an earlier day is still marked Booked: Fri 18 Dec 2026." Its link shows 18 Dec 2026, where TB-12 is in Theatre 2, Booked, "left open since Fri 18 Dec", with only Postpone, Cancel and View. After TB-12 is cancelled, the notice is gone on every day.
7. **Other days.** "Next day" shows Tue 22 Dec 2026 with TB-10 and TB-11 in Theatre 1, offering Postpone, Cancel and View (no Into theatre: I1), and "No booking." in Theatre 2 and Minor theatre. Choosing 26 Dec 2026 shows all three theatres "Closed for elective lists on Saturdays", 0 cases, no percent. "Today" goes back to 21 Dec 2026.
8. **The actions.** On 21 Dec: TB-01, TB-05 and TB-08 offer only View; TB-02 offers Out of theatre and View; TB-03, TB-04, TB-06 and TB-09 offer Into theatre, Postpone, Cancel and View; TB-07 offers Rebook and View (A1).
9. **Into theatre.** On TB-03, the panel's time starts as 2026-12-21T10:30 and no check is ticked; Save is off with one or two ticked and on with all three. After Save, TB-03 is In theatre, "since 10:30", with Out of theatre and View; View shows the three checks and the logged-in user.
10. **Into theatre: times refused.** On TB-03: 2026-12-20T23:59 is refused `beforeDay`; 2026-12-21T00:00 is accepted; 2026-12-21T10:31 is refused `future`; 10:30 is accepted. Save is off while refused.
11. **Out of theatre.** On TB-02: 09:24 is refused `beforeIn`; 09:25 is accepted; 10:31 is refused `future`. With 10:30 and the note "Perforated duodenal ulcer, oversewn.", Save makes TB-02 Done, "in 09:25 · out 10:30", with no flag; Theatre 1 still has 4 cases.
12. **Postpone, and "Other".** Postpone on TB-06 with no reason: Save off. With "Other" and no note (or only spaces): Save off and the note says why. With a note: Save on. After Save: TB-06 is Postponed, greyed, with "Other", offering Rebook and View; Theatre 2 has 1 case, 0 minutes booked within hours, 0 %; TB-06's late flag is gone.
13. **Cancel.** Cancel on TB-09 with "Patient declined" and no note: Save on; after Save, TB-09 is Cancelled with "Patient declined", offering only View; Minor theatre has 0 cases, 0 %.
14. **View.** View on TB-07 shows Faraji Mockpatient, MOCK-2007, Debridement of skin wound, elective, Theatre 2, Mon 21 Dec 2026, 10:00–11:00 (60 min), Surgeon Mock C, general, booked 16 Dec 2026, 12:00 by Clinician Mock A, Postponed 21 Dec 2026, 08:40 by Nurse Mock C, "Supplies not available", "No sterile major set until 14:00.", and a Rebook button.
15. **Rebook.** Rebook on TB-07: the form has the patient, Debridement of skin wound, Elective, 60, Surgeon Mock C, General filled, and day, theatre and start empty and named required; Book is off. With 2026-12-22, Theatre 2, 10:00: "Ends at 11:00.", Book on. After Book: on 22 Dec, Theatre 2 holds TB-13, Booked, "rebooked from TB-07"; on 21 Dec, TB-07 shows "rebooked as TB-13" and offers only View.
16. **The chart page, empty, and the form.** For a new made-up patient, "Theatre bookings" reads "No theatre booking for this patient." "Book theatre" opens the form with the patient's name and identifier, Priority Elective, expected minutes 60, and procedure, day, theatre, start, surgeon and anaesthesia each named required; Book is off.
17. **A theatre overlap.** In the chart: Repair of inguinal hernia, Elective, 2026-12-22, Theatre 1, 08:30, 60, Surgeon Mock A, Spinal: "Ends at 09:30.", refused `theatreOverlap` with TB-10, then with TB-11, in that order; Book off. Start 10:30 (touching TB-11's end) is accepted; after Book, the chart lists the new booking TB-13 under "Booked or in theatre".
18. **Days and hours.** Elective, 2026-12-26 (a Saturday), Theatre 1, 16:30, 60: refused `closedDay` and `outsideHours`. The same as Emergency: accepted. Elective, 2026-12-22, Minor theatre: 12:30 for 30 accepted (ends at 13:00); 12:45 for 30 refused `outsideHours`; 07:55 for 30 refused `outsideHours`; 08:00 for 30 accepted. Emergency, 2026-12-22, Theatre 2, 23:30 for 60: "Ends at 00:30 the next day.", accepted. With `electiveDays` set to `[1,2,3,4,5,6]`, the elective Saturday booking is no longer refused `closedDay`, and 26 Dec shows the theatres open.
19. **Not in the past.** Emergency, 2026-12-21, Theatre 2, 60 minutes, at 10:29: refused `past`; 10:30: accepted (T2 is free: TB-07 is postponed).
20. **Expected minutes.** In the chart, as an Emergency on 2026-12-22 in Theatre 2 at 00:00: 14 and 721 refused `outOfRange`; 15 and 720 accepted (720 ends at 12:00, "Ends at 12:00."); "60.5" and "abc" refused `outOfRange`; empty refused `required`.
21. **The same patient twice.** In the chart: an emergency booking 2026-12-21, Theatre 2, 11:00, 60 is saved (TB-13). A second for the same patient on 2026-12-21, Minor theatre, 11:30, 30, Elective, is refused `patientOverlap` with TB-13; at 12:00 it is accepted.
22. **From the chart to the list.** After scenario 17's booking, choosing "Theatre list" in the app menu and then 22 Dec 2026 shows TB-13 in Theatre 1 at 10:30–11:30 with the chart patient's name and identifier; Theatre 1 on 22 Dec then has 3 cases.
23. **The patient's bookings in order.** In the chart, book 2026-12-23, Theatre 1, 08:00 (TB-13) and 2026-12-22, Theatre 2, 11:00 (TB-14), both Elective; then postpone TB-14 with "Patient not fit for surgery". "Booked or in theatre" lists TB-13 only; "Done, postponed or cancelled" lists TB-14, Postponed, with Rebook and View. Rebook TB-14 to 2026-12-24, Theatre 2, 08:00: "Booked or in theatre" lists TB-13 then TB-15 (L2: 23 Dec before 24 Dec), and TB-14 reads "rebooked as TB-15".
24. **Kept, and reset.** After scenario 9, reloading the page shows TB-03 still In theatre; "Reset mocked list" shows the starting list again (TB-03 Booked) and the panel, if open, is closed.
25. **Refused transitions.** Pure tests on `TRANSITIONS` and `nextStatus`: S5 to S8 give `null`; S1 to S4 give the statuses written. `actionsFor` gives A1's lists. The data folder rejects `intoTheatre` on TB-10 (I1), `cancel` on TB-02 (S5), `outOfTheatre` on TB-03 (S7), and a second `rebook` of a rebooked booking (RB1).
26. **The late setting.** With `lateStartMinutes` set to 120 in the site's settings, TB-06 has no flag.

### Check plan

| Scenarios | Kind |
| --- | --- |
| T1 to T3, S1 to S8, I1, RB1, A1, B1 to B7, R3 to R6, F1 to F3, L1, L2, U1, U2; the edges of 5, 10, 11, 18 to 21; 25 | Tests of the pure functions of `src/clinical/` and of `src/data/`'s functions against the mock. No browser, no backend. |
| 1 to 24, 26 | Browser scenarios against the full site with the module's site settings, with the browser's clock fixed (Playwright's `page.clock`). The backend is needed for the login and, in chart scenarios, for the made-up patient. |

## The interface a checks session needs

Fixed by this spec. A builder that must change a name says so in a section "Built: what the builder states" at the end of this file.

- **Module:** folder `theatre-scheduling`, package `@o4-modules/theatre-scheduling`, `"o4Contract": 1`.
- **Routes** (`src/routes.json`):
  - `o4Routes`: `[{ "path": "theatre-list", "component": "theatreListPage" }]`.
  - `extensions`: `{ "name": "theatre-scheduling-app-menu-link", "slot": "app-menu-slot", "component": "theatreListAppMenuLink" }`, link text **"Theatre list"**; `{ "name": "theatre-scheduling-chart-entry", "slot": "patient-chart-dashboard-slot", "component": "theatreChartEntry", "meta": { "slot": "patient-chart-theatre-bookings-dashboard-slot", "path": "theatre-bookings" } }`, link text **"Theatre bookings"**; `{ "name": "theatre-scheduling-chart-page", "slot": "patient-chart-theatre-bookings-dashboard-slot", "component": "theatreChartPage" }`.
- **Addresses:** `/openmrs/spa/theatre-list`; the chart page at `/openmrs/spa/patient/<uuid>/chart/theatre-bookings`.
- **Settings:** under `@o4-modules/theatre-scheduling`: `theatres`, `electiveDays`, `lateStartMinutes`, `minDurationMinutes`, `maxDurationMinutes`, `defaultDurationMinutes`, `procedures`, `anaesthesiaTypes`, `stopReasons`, `otherReason`.
- **The site's settings file:** `theatre-scheduling/test-backend/site-settings.json` (amendment 1), keyed by `@o4-modules/theatre-scheduling`, holding the defaults; named in `package.json` as `"o4Check": { "siteSettings": "test-backend/site-settings.json" }`. No set-up script.
- **On both pages.** Everything inside `[data-ts]`, with `data-page` `list` or `chart` and `data-state` `loading` or `ready`.
  - `[data-ts-mocked]`: the band, in every state; `[data-ts-reset]`: its button.
  - Rows `tr[data-ts-booking]`, each with `data-id` (`TB-01` …), `data-date` (`YYYY-MM-DD`), `data-theatre` (`T1` …), `data-start`, `data-end` (`HH:MM`), `data-duration` (minutes), `data-status` (`booked`, `inTheatre`, `done`, `postponed`, `cancelled`), `data-priority` (`elective`, `emergency`), `data-flag` (`late`, `over`, `open` or empty), `data-flag-minutes` (empty for `open` or no flag), `data-in-at`, `data-out-at`, `data-stopped-at` (`YYYY-MM-DDTHH:MM` or empty), `data-reason` (the reason's id or empty), `data-rebooked-as`, `data-rebooked-from` (an id or empty), `data-patient-key`.
  - In each row the actions `[data-ts-into-theatre]`, `[data-ts-out-of-theatre]`, `[data-ts-postpone]`, `[data-ts-cancel]`, `[data-ts-rebook]`, `[data-ts-view]`, present only where A1 offers them.
- **The theatre list** (`data-page="list"`):
  - `input[data-ts-date]` (`type="date"`), `[data-ts-prev-day]`, `[data-ts-next-day]`, `[data-ts-today]` (disabled on today).
  - `[data-ts-open-notice]` with `data-count`, holding links `[data-ts-open-date="YYYY-MM-DD"]`; absent when there is none.
  - `section[data-ts-theatre="<id>"]` in order, each with `data-cases`, `data-booked-minutes`, `data-hours-minutes`, `data-percent` (empty when closed), `data-closed` (`true`/`false`); holding `table[data-ts-list]` of its rows, or `[data-ts-empty]`.
- **The chart page** (`data-page="chart"`): `[data-ts-book]`; `table[data-ts-patient-list="open"]` and `table[data-ts-patient-list="closed"]`, each present only with a row; `[data-ts-empty]` with no booking.
- **The side panel** (inside `[data-ts]`): `[data-ts-panel="book|rebook|intoTheatre|outOfTheatre|postpone|cancel|view"]` with `data-id` (the booking's id; for `book`, empty).
  - `book` and `rebook`: `[data-ts-field="procedure|priority|date|theatre|start|duration|surgeon|anaesthesia|note"]` (`priority` a fieldset of radio buttons with values `elective`, `emergency`; `date` a `date` input; `start` a `time` input; `duration` a text input; the lists `select`s whose option values are the settings' ids and the surgeons' ids); `[data-ts-ends-at]` with `data-end` (`YYYY-MM-DDTHH:MM`); `[data-ts-conflict]` per overlap, with `data-reason` (`theatreOverlap`, `patientOverlap`) and `data-with` (the other booking's id).
  - `intoTheatre`: `[data-ts-field="inAt"]` (a `datetime-local` input), checkboxes `[data-ts-field="identity"]`, `[data-ts-field="siteMarked"]`, `[data-ts-field="anaesthesiaCheck"]`.
  - `outOfTheatre`: `[data-ts-field="outAt"]` (`datetime-local`), `[data-ts-field="note"]`.
  - `postpone` and `cancel`: `[data-ts-field="reason"]` (a fieldset of radio buttons, values the ids of `stopReasons`), `[data-ts-field="note"]`.
  - `view`: `[data-ts-view-field="patient|procedure|slot|team|booked|signIn|in|out|status|reason|note|rebooked"]`, present where item 10 shows them.
  - Every panel: `[data-ts-save]`, `[data-ts-close]`; `[data-ts-field-error="<field>"]` with `data-reason` (`required`, `outOfRange`, `past`, `closedDay`, `outsideHours`, `beforeDay`, `beforeIn`, `future`); `[data-ts-refused]` when the data folder rejects.
- **The clinical folder.** Nothing reads the clock inside.
  - `src/clinical/time.ts`: `addMinutes(dateTime, minutes)`, `minutesBetween(from, to)` (whole minutes, negative when `to` is earlier), `weekday(date)` (1 to 7), `formatDuration(minutes)` (T2).
  - `src/clinical/status.ts`: `TRANSITIONS`, one line per rule S1 to S8: `{ rule: 'S1', from: 'booked', action: 'intoTheatre', to: 'inTheatre' }`, `to: null` for a refusal, `action` one of `'intoTheatre' | 'outOfTheatre' | 'postpone' | 'cancel'`; `nextStatus(from, action)` returning the status or `null`; `actionsFor(booking, today)` returning A1's list as `('intoTheatre' | 'outOfTheatre' | 'postpone' | 'cancel' | 'rebook' | 'view')[]`.
  - `src/clinical/booking.ts`: `slotOf(booking)` returning `{ start, end }` (date-times, T1); `occupiedUntil(booking, now)` (B6); `bookingRefusals(candidate, { bookings, theatres, electiveDays, minDurationMinutes, maxDurationMinutes, now, excludeId? })`, where `candidate` is `{ patientKey: string; procedureId: string | null; priority: 'elective' | 'emergency' | null; date: string | null; theatreId: string | null; start: string | null; duration: string | null; surgeonId: string | null; anaesthesiaId: string | null }` (`duration` as typed), returning `{ field: string; reason: 'required' | 'outOfRange' | 'past' | 'closedDay' | 'outsideHours' | 'theatreOverlap' | 'patientOverlap'; with?: string }[]` in the order of B1 to B7, B1's in the order of the fields as listed.
  - `src/clinical/times.ts`: `inAtRefusal(inAt, { date, now })` returning `null`, `'beforeDay'` or `'future'`; `outAtRefusal(outAt, { inAt, now })` returning `null`, `'beforeIn'` or `'future'`; `stopRefusals({ reasonId, note }, otherReason)` and `signInRefusal(signIn)` as R5 and R6.
  - `src/clinical/flags.ts`: `bookingFlag(booking, { now, lateStartMinutes })` returning `{ flag: 'late' | 'over' | 'open' | null; minutes: number | null }`.
  - `src/clinical/list.ts`: `dayList(bookings, date, { theatres, electiveDays })` returning, per theatre in order, `{ theatreId, bookings, cases, bookedMinutes, hoursMinutes, percent: number | null, closed: boolean }`; `openEarlier(bookings, today)` returning `{ count, dates }` (U2); `patientList(bookings, patientKey)` returning `{ open, closed }` (L2).
- **The data folder.** `src/data/theatre.ts` exports `listBookings`, `listSurgeons`, `bookTheatre`, `rebook`, `intoTheatre`, `outOfTheatre`, `postpone`, `cancel` and `resetMock` as in "What is read and what is saved"; `src/data/mock/bookings.ts` exports `seedBookings(load)`; `src/data/mock/surgeons.ts` exports `SURGEONS`. A rejection is an `Error` named `BookingRefused` (with `refusals`) or `TransitionRefused` (with `rule`).

## Test set-up

**Nothing is added to the test backend.** The module makes no call; the backend is needed for the login and for the made-up patient a chart scenario makes (through REST, as the other modules' checks here do). The `test-backend/` folder (amendment 1) holds only `site-settings.json` with the defaults, so a check can change one (scenarios 18 and 26).

## What production would need

Everything the mock stands in for. The calls named were tried on the test backend (above).

- **A theatre scheduling backend.** Either Bahmni's operation theatre module (the `/surgicalBlock` and `/surgicalAppointment` resources KenyaEMR's app calls, not on the test backend), extended with "in theatre" and "postponed" statuses and coded reasons; or a backend module of a site's own. The appointments module could hold a booking (a theatre service, the theatre as location, the surgeon as provider, `priority: Emergency`, CheckedIn for "in theatre"), but it has no "postponed", keeps no reason with a status, does not keep statuses in order, and does not find two patients booked into one theatre at once (all tried); a module on top of it would have to add all four.
- **Theatres as locations** with a tag (made through REST with tags given by uuid, tried), and their opening hours and elective days kept with them, not in this module's settings.
- **Surgeons as providers** (`GET /provider`), and the anaesthetist and team if a site wants them.
- **The checks on the server.** B6 and B7 and the order of statuses must be refused by the backend too, not only by this page, so that two users booking at once cannot both win.
- **What is recorded as clinical data:** the sign-in (CIEL 168317), the times into and out of theatre (CIEL 169544, 169545), a postponed or cancelled surgery and its reason (CIEL 168352, 165170 or SNOMED 29242007, and a new reason question), in an encounter of a "Theatre" encounter type a site makes (none on the test backend). The concepts the test backend lacks (the table above) imported from CIEL, and the two new ones made.
- **Who may do what** (C14): a role for the theatre coordinator, and whether a freeze window like KenyaEMR's is wanted.
- **The clinical choices C2, C4, C5, C7 and C9** set by the site's surgeons, anaesthetists and theatre nurses.

## Checks set aside

## What it leaves out

- **Surgical blocks** of a surgeon's time, cleaning or turnover time between cases, and moving a booking (postpone and rebook instead).
- **Booking from the theatre list:** a booking is made from the patient's chart (or by rebooking). The list has no patient search.
- **A case stopped in theatre** (CIEL 163877 "Operation abandoned"): an In theatre case only comes out as Done; its note can say so.
- **The rest of the WHO checklist** (time out, sign out) and the operation note, findings, specimens, blood loss.
- **The team** beyond the surgeon: assistant, anaesthetist, nurses. **Bed and ward** of the patient.
- **A weekly or calendar view, printing,** filters by surgeon or status.
- **Waiting lists** of patients not yet given a slot, and **urgency** beyond elective and emergency.
- **Editing a booking** once made, or a recorded time.

## What I do not know

- **Whether the defaults fit any theatre:** the hours, the elective days, 30 minutes for a late start (C7) and the reasons (C9) are placeholders. **A surgeon or theatre nurse should read C4, C5, C7 and C9 first, then C2** (whether the abridged sign-in is acceptable, or the full Sign In should be shown).
- **Whether "in theatre" should start at the sign-in** (before induction, as here) or when the patient enters the room; CIEL has a separate entry time (169544).
- **What AMPATH runs for theatres:** nothing was found that could be read.
- **Whether `sessionStorage` behaves as assumed** inside O4's shell across the chart and the list; not tried, since nothing is built.
- **Time zones:** times are the clinic's clock, the browser's in this version.

## Notes for `docs/backend-friction.md`

- The reference application's backend has no theatre module; KenyaEMR's theatre app needs Bahmni's operation theatre module on the server.
- The appointments module's conflicts call finds a patient booked twice and a booking outside a service's hours, but not two patients in one location at once; and its search ignores `locationUuid`.
- The appointments module accepts any status change in any order and keeps no reason with it; "Postponed" is not a status.
- A location's tags must be given by uuid when it is made through REST; a tag given by name fails with HTTP 500, not a message.
- Appointment times come back as milliseconds, not in the ISO form they were sent in.

## Built: what the builder states

Built on 19 Dec 2026 to the interface above; no name was changed. Choices the spec left open, each **not verified by the project owner**:

- **B1. The data folder's candidate** for `bookTheatre` and `rebook` is the form's values plus the patient and note: `{ patient: { key, uuid, name, identifier, sex, age }, procedureId, priority, date, theatreId, start, duration (text or number), surgeonId, anaesthesiaId, note? }`. The options argument takes an optional `settings`; without it the defaults are used. `postpone` and `cancel` take an optional `otherReason`.
- **B2. Rejections** carry `rule` (`I1`, `R3`, `R4`, `R5`, `R6`, `RB1`, or the S rule) on `TransitionRefused`; the order of tests is status first, then I1, then the time, then the sign-in.
- **B3. `TRANSITIONS`** has one line per from-status and action for the refusals (S5 has two, S6 twelve), each naming its rule; `signInRefusal` returns `{ field: 'signIn', reason: 'required' }` or `null`.
- **B4. Without `sessionStorage`** (a test in Node) the data folder keeps the mock in memory. `resetMock(load)` takes a `YYYY-MM-DDTHH:MM` text or a Date.
- **B5. Errors of every kind show at once** in the booking form, including "required" on opening; overlaps are `[data-ts-conflict]` lines and not `[data-ts-field-error]`.
- **B6. In the view panel,** `reason` holds the reason's label and the stop note; `note` holds the booking's note and the stop note.
- **B7. The patient's identifier** in the chart is the one with use "usual", else the first.
- **B8. The procedures list** is sorted by label, Cesarean section included.
- **B9. The open-bookings notice** uses the spec's closing words ("Mark it in theatre, postponed or cancelled.") although rule I1 allows only postponing or cancelling an earlier day's booking.
- Own tests: 35 (`src/clinical/clinical.test.ts`, `src/data/theatre.test.ts`), run with Vitest. Screenshots of every state, at 1600 px wide and device scale 2, are in `docs/screens/`.
- **B10. In a row, "rebooked from" and "rebooked as" show on the theatre list as well as in the chart,** and the chart's two tables are headed by a caption inside the table, as the checks read them.
- **Run against the checks:** 322 of 322 pure tests and 28 of 28 browser tests pass; no check is set aside.
