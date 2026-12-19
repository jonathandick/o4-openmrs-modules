# Spec: Mortuary

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 19 Dec 2026 for contract 1 with amendment 1. Nothing is built. A builder builds from it without waiting for approval; the project owner judges the running app afterwards.

## Purpose

A mortuary attendant, the nurse in charge of a ward where a patient has died, and the records officer who answers a family need to know which bodies are waiting to come into the mortuary, which bodies the mortuary holds and in which compartment, how full each compartment is, and which bodies have gone out and to whom. The attendant admits a body to a compartment, with its tag number; later releases it to the person who collects it, recording who that person is (name, relationship to the deceased, identity document, phone) and the burial permit. A clinician in a deceased patient's chart needs to see whether the body is in the mortuary, where, for how long, or to whom it was released, and to admit it from there.

This module is two pages:

- **"Mortuary"**, a page of its own reached from the app menu: totals, one line per compartment with how many bodies it holds of how many it can, and three tabs: **Awaiting admission**, **Admitted**, **Released**; a side panel to admit, release or view a body.
- **"Mortuary"**, a page in the patient chart: the patient's death as the backend records it, and the patient's mortuary record, with **Admit to mortuary** or **Release body** in the same side panel.

**In this version every mortuary record is mocked.** The test backend has no mortuary: no mortuary location, no compartments, no encounter types, visit type or concepts for an admission or a release, and its bed management module, which could hold compartments, keeps no capacity and accepts a living patient into a mortuary bed (all tried, below). The module's data folder holds a made-up list of bodies and keeps every change in the browser tab (`sessionStorage`) until the tab is closed or the list is reset. Both pages say so in a band at the top, in every state. **One thing is read from the backend:** in the chart, whether the patient is recorded as deceased, when, and of what (the person's own record, tried and true). Nothing is saved to the backend. "What production would need" lists what would replace the mock.

## What it is modelled on

Read on 19 Dec 2026, for what they give the user; nothing was copied.

- **KenyaEMR's `@kenyaemr/esm-morgue-app` 5.4.11**, read from the package as published on the npm registry, which carries its TypeScript source ("morgue app for KenyaEMR"; repository `palladiumkenya/kenyaemr-esm-core`, not read on GitHub: this work's GitHub access reaches only this repository).
- **AMPATH's `@ampath/esm-morgue-app` 6.0.1-pre.152**, read the same way (repository `AMPATH/ampath-esm-3.x`, not read on GitHub for the same reason; whether its source there is ahead of the published package is not known). It is a **screen with no backend calls**: its counts are fixed at 0, its tables have no rows, and its "admit brought-in body" form has no save. It shows what AMPATH meant to have, not what it runs. Nothing of AMPATH's that works can be described; "modelled on what AMPATH runs" would be untrue beyond the layout below.
- **OpenMRS 3 itself** has no mortuary app among the `@openmrs` packages found on the npm registry (searched "morgue", "mortuary"); the patient chart's "Mark patient deceased" sets the person's death in the record. Two other published copies of KenyaEMR's app (`@zimhospicare/…`, `@thrustdevs/…`) were found and not read.

What KenyaEMR's app gives its user:

- **A "Mortuary" dashboard** with three counts (awaiting admission, admitted, discharged) and three tabs, each as a list or as cards.
- **Awaiting admission** is the open entries of a mortuary queue (the queue module): a patient goes into it when marked deceased with "transfer to this facility's mortuary", or when a death certificate is saved. Columns: date queued, identifier, name, sex, age, cause of death, days in the queue. Actions: admit, remove from the queue.
- **A compartment is a bed** of the bed management module, at a location carrying a mortuary tag. Admitting assigns the body to a bed; **a compartment may hold several bodies** ("2 sharing"); nothing limits how many. Admitted columns: admission date, identifier, name, sex, age, compartment, sharing, bed type, days in the mortuary. Empty compartments are listed too. The number of days is coloured green up to 3, magenta from 4 to 7, red above 7.
- **Admission** asks: compartment (required), payment method and billable services (a bill is raised), place of death (inpatient, outpatient, dead on arrival, home, unknown/police case), **tag number** (required), date and time, death confirmed (yes/no), death notification number, cause of death, autopsy permission (yes/no), body preservation (embalming or cold storage); for a police case, the police officer's name and number and the **OB (occurrence book) number**. It saves an encounter in a new visit of a mortuary visit type, assigns the bed and ends the queue entry.
- **Discharge** is one of discharge, transfer to another mortuary, or disposal (with a court order). It asks for the **burial permit serial number** and the **next of kin's names, relationship (free text), national identity number and phone (exactly 10 digits)**. It saves a discharge encounter, takes the body out of its bed, and saves the next of kin as attributes of the deceased person. It does not end the visit. **It is refused while the deceased has an unpaid bill.**
- **Moving a body between compartments**, a post-mortem form and report, a WHO-form death certificate with ICD-11 coding, a gate pass to print, and a "mortuary view" of one body: date of admission, date and time of death, length of stay, compartment; tabs for billing, the post-mortem report and attachments.

AMPATH's screen shows four counts (admission queue, admitted bodies, discharged bodies, revenue), tabs with an identifier, compartment, name, dates of death and admission, "received by" and "body type", and actions "Add bill", "Request discharge", "Death certificate" and "Print paid bill". None is wired.

What O4's module keeps: KenyaEMR's three lists and counts, a compartment per body with several bodies to a compartment, the tag number, the place of death, the police case with its reference, the burial permit, the details of who collects the body, and its colour bands for the days held. What it changes: a compartment has a **capacity**, shown and enforced; the person collecting is recorded with the release, not as attributes of the deceased; the relationship is chosen from a list (CIEL's answers), with words only for "Other"; the phone is checked by a rule not tied to one country. What it adds: a **police clearance** confirmed before a police case is released; a chart page that reads the death from the backend. What it leaves out is under "What it leaves out" (billing, post-mortem, death certification, transfers, moving between compartments, printing).

## Where it lives

- **A link "Mortuary" in the app menu** (`app-menu-slot`), opening the module's own page at `/openmrs/spa/mortuary` (`o4Routes`), with the top bar and no left menu.
- **A link "Mortuary" in the patient chart's left menu** (`patient-chart-dashboard-slot`, dashboard path `mortuary`), opening the module's chart page in the slot `patient-chart-mortuary-dashboard-slot`. Shown for every patient; the page says when the patient is not recorded as deceased.
- **The side panel** is the module's own, on the right of each page (one panel serves both pages, as in the theatre scheduling module). A half-filled panel is lost if the user leaves the page; "Close" closes it without asking.
- **Moving between the two pages** keeps the mock: it lives in the tab's `sessionStorage`, so a body admitted from a chart is on the mortuary page, and a reload keeps both.

## What the user sees and does

Mockups 1 to 11, drawn from [mockups/mockups.html](mockups/mockups.html). Every person, body, tag, permit, phone and identity number is made up and belongs to no one; "now" in them is Monday 21 Dec 2026, 10:30.

| Screen or state | Picture |
| --- | --- |
| 1. Mortuary page: awaiting admission (the page as it opens) | [mockups/1-awaiting.png](mockups/1-awaiting.png) |
| 2. Mortuary page: admitted, with a full compartment | [mockups/2-admitted.png](mockups/2-admitted.png) |
| 3. Mortuary page: released | [mockups/3-released.png](mockups/3-released.png) |
| 4. Admitting a body | [mockups/4-admit.png](mockups/4-admit.png) |
| 5. Admitting: answers refused | [mockups/5-admit-refused.png](mockups/5-admit-refused.png) |
| 6. Releasing a police case: answers refused | [mockups/6-release-refused.png](mockups/6-release-refused.png) |
| 7. A released body, open | [mockups/7-view-released.png](mockups/7-view-released.png) |
| 8. Patient chart: deceased, not in the mortuary | [mockups/8-chart-not-in-mortuary.png](mockups/8-chart-not-in-mortuary.png) |
| 9. Patient chart: admitted | [mockups/9-chart-admitted.png](mockups/9-chart-admitted.png) |
| 10. Patient chart: released | [mockups/10-chart-released.png](mockups/10-chart-released.png) |
| 11. Patient chart: not recorded as deceased; the death could not be read | [mockups/11-chart-not-deceased.png](mockups/11-chart-not-deceased.png) |

Dates are shown as "Mon 21 Dec 2026", times as "10:30" (24-hour), a date and time as "Mon 21 Dec 2026, 10:30".

### The mortuary page

1. **The mocked-data band** (amber), at the top in every state, panel open or not: "Mocked data. This site's backend has no mortuary records. Every body on this page is made up or was admitted in this browser tab, and is kept only in this tab. Nothing is saved to any patient's record." With a button **"Reset mocked list"**, which puts back the starting list (below), dated from now, and closes any panel.
2. **Four totals** (rule U2): "Awaiting admission <n>", "Held <n>", "Free places <n> of <places>", "Released in the last 7 days <n>".
3. **Compartments**, one line each in the order of the setting `compartments`: its name, "<held> of <capacity> held", a bar, and the tag numbers of the bodies in it; **"Full"** (red) when held equals capacity, **"Over capacity"** (red) when it is more (possible only if a site lowers a capacity while bodies are held), "Empty" when none.
4. **Three tabs**, each with its count: **Awaiting admission**, **Admitted**, **Released**. The page opens on Awaiting admission. A tab with no row says "No body awaiting admission.", "No body held." or "No body released."
5. **Awaiting admission** (mockup 1), rows by rule L1: the deceased (name; identifier, sex, age); died (date and time, or "Time of death not recorded"); place of death; cause of death (or "Not recorded"); waiting since (date and time) and for how long ("3 h 20 min"); actions **Admit**, **View**.
6. **Admitted** (mockup 2), rows by rule L2: compartment; tag number; the deceased; died; admitted (date and time); days held as "Day <n>" in a tag coloured by rule H2 (green, amber, red); "Police case" (a red tag) with its reference, when so; actions **Release**, **View**.
7. **Released** (mockup 3), rows by rule L3: the deceased; admitted; released (date and time); days held (rule H1, no colour); collected by (name, and the relationship under it); actions **View**.
8. **Admit** (mockups 4 and 5). The panel names the body (name, identifier, died, place of death as notified) and asks:
   - *Compartment* (required): one radio button per compartment, "<name> · <held> of <capacity> held"; a full or over-capacity compartment is shown and **cannot be chosen** (its button is disabled), with "Full".
   - *Admitted at* (required): a date and time, starting as now.
   - *Tag number* (required): text.
   - *Place of death* (required): from the setting `placesOfDeath`, starting as the place notified, if any.
   - *Police case*: a checkbox, not ticked at first; when ticked, *Police reference (OB number)* (required) appears.
   - *Note*: optional.
   Every refusal of rule A2 is shown at its field from the moment the panel opens and as the fields change ("Required.", "This compartment is full.", "Before the time of death (<date and time>).", "In the future.", "Tag <tag> is already on <name>'s body."). **"Admit"** is off while there is any refusal. Saving makes the body Admitted, with the time, the logged-in user and the answers, and closes the panel.
9. **Release** (mockup 6). The panel names the body (name, identifier, compartment, tag, admitted, day n) and asks:
   - *Released at* (required): a date and time, starting as now.
   - *Collected by*, a group: *Full name* (required); *Relationship to the deceased* (required, from the setting `relationships`); when the choice is the setting `otherRelationship`, *Relationship, in words* (required) appears; *Identity document number* (required); *Phone* (required, rule R1).
   - *Burial permit number* (required), shown only when the setting `requireBurialPermit` is true.
   - For a police case only: the reference, and a checkbox *"Police have cleared the body for release"* (required).
   - *Note*: optional.
   Refusals of rule R1 are shown as for Admit. The save button reads **"Release body"**; it is off while there is any refusal. Saving makes the body Released, with the time, the logged-in user and the answers, and closes the panel.
10. **View** (mockup 7), read only, each part shown only when it has something: the deceased; death (date and time, cause); place of death; notified (when, by whom); admission (when, by whom, compartment, tag, note); police case (reference; and "cleared" for a released one); days held; release (when, by whom); collected by (name, relationship, identity document, phone); burial permit; release note. A body awaiting admission has an **Admit** button and an admitted one a **Release** button in the view, which open those panels.
11. **Every change shows at once** on the page: the tabs and their counts, the totals, the compartments.

### The patient chart

12. **"Mortuary"** (mockups 8 to 11): a heading; the band: "Mocked data. Mortuary records are kept only in this browser tab. Nothing is saved to this patient's record. The death shown is read from the patient's record." (with "Reset mocked list"); then:
    - **The death, as recorded** (rule C1): when the backend says the patient died, "Died <date and time>" (or "Time of death not recorded") and "Cause: <cause>" (or "Cause not recorded"); otherwise "Not recorded as deceased." and no time or cause, even if the record still holds one.
    - **The mortuary record**, by rule C2:
      - *Not recorded as deceased* (mockup 11): "This patient is not recorded as deceased. A body is admitted to the mortuary only for a patient whose record says they have died." Nothing offered.
      - *Not in the mortuary* (mockup 8): "Not in the mortuary." and **"Admit to mortuary"**.
      - *Admitted* (mockup 9): compartment, tag number, admitted (when, by whom), "Day <n>" with its colour, police case if so; **"Release body"**.
      - *Released* (mockup 10): admitted and released (when, by whom), days held, collected by (name, relationship, identity document, phone), burial permit. Nothing offered.
      - A record held while the backend no longer says the patient died: the record as above, with the notice "This patient's record no longer says they have died. Check the record before releasing the body." (amber). Release stays offered.
    - **The death could not be read** (mockup 11): "Could not read this patient's record of death. Nothing can be recorded here until it is read." Nothing offered; the band is still shown.
13. **"Admit to mortuary"** opens the admit panel of item 8 for the chart's patient, with the death read from the backend; place of death starts empty. Saving makes a new body record, Admitted (not Awaiting), with the next id. **"Release body"** opens the panel of item 9.
14. **The patient's details** (name, identifier, sex) are the chart's patient as the framework gives them; the identifier is the one marked "usual", else the first. Age is in whole years at the date of death (rule I1), or at today when no death date is recorded.

## The rules

**Not verified by the project owner.** See "Clinical choices made for the demonstration".

All in `src/clinical/`, pure: "now" is handed in, nothing reads the clock inside. Dates are `YYYY-MM-DD`, date-times `YYYY-MM-DDTHH:MM`, all on the clinic's clock (the browser's). "Today" is now's date. Text answers are trimmed of spaces at both ends before they are checked or kept; a text empty after trimming is missing.

### Time (`src/clinical/time.ts`)

| # | Rule |
| --- | --- |
| T1 | `minutesBetween(from, to)` is whole minutes, negative when `to` is earlier. `daysBetweenDates(a, b)` is calendar days from date `a` to date `b` (2026-12-20 to 2026-12-21 is 1). |
| T2 | Durations are shown as "<d> d <h> h" from 24 hours (e.g. "1 d 0 h"), "<h> h <m> min" from 60 minutes ("1 h 0 min" included), and "<m> min" under 60. |

### Identity (`src/clinical/identity.ts`)

| # | Rule |
| --- | --- |
| I1 | `ageInYears(birthDate, onDate)`: whole years from the birth date to the date given, counting a birthday on that date as reached; `null` when the birth date is not known. |

### Status (`src/clinical/status.ts`, `TRANSITIONS`)

A body's status is `awaiting`, `admitted` or `released`.

| # | From | Action | To |
| --- | --- | --- | --- |
| M1 | awaiting | admit | admitted |
| M2 | admitted | release | released |
| M3 | awaiting | release | refused: a body is admitted before it is released |
| M4 | admitted | admit | refused: already admitted |
| M5 | released | admit | refused: released is final |
| M5 | released | release | refused: released is final |

`TRANSITIONS` is exactly these six lines, in this order.

| # | The actions offered (`actionsFor(body)`), in this order |
| --- | --- |
| A1 | awaiting: `admit`, `view`. admitted: `release`, `view`. released: `view`. |

### Admission (`src/clinical/admission.ts`)

| # | Rule |
| --- | --- |
| A2 | `admissionRefusals(candidate, context)` returns every refusal below, **at most one per field, in the order of the fields as listed**; an empty list means the admission may be saved. The refusal's `field` is the name in the first column: the candidate's `compartmentId` is refused as `compartment`, `placeOfDeathId` as `placeOfDeath`; the others keep their names. |

| Field | Checked in this order; the first that applies is the field's refusal |
| --- | --- |
| `compartment` | missing → `required`; the compartment's held count (U1, not counting the body being admitted) is at or above its capacity → `full`. A compartment id not in the settings counts as missing. |
| `admittedAt` | missing → `required`; before the body's `deathAt` (when it has one) → `beforeDeath`; after now (to the minute) → `future`. Equal to `deathAt`, or to now, is accepted. |
| `tagNumber` | missing → `required`; equal, ignoring letter case, to the tag number of another body whose status is `admitted` → `duplicate`, with `with` = that body's id (the first by number when several). A released body's tag may be used again. |
| `placeOfDeath` | missing → `required`. |
| `policeReference` | only when `policeCase` is true: missing → `required`. |

### Release (`src/clinical/release.ts`)

| # | Rule |
| --- | --- |
| R1 | `releaseRefusals(candidate, context)` returns every refusal below, at most one per field, in the order of the fields as listed. The candidate's `relationshipId` is refused as `relationship`; the others keep their names. |

| Field | Checked in this order |
| --- | --- |
| `releasedAt` | missing → `required`; before the body's `admittedAt` → `beforeAdmission`; after now → `future`. Equal to either is accepted. |
| `collectorName` | missing → `required`. |
| `relationship` | missing → `required`. |
| `relationshipOther` | only when `relationshipId` is the setting `otherRelationship`: missing → `required`. |
| `idNumber` | missing → `required`. |
| `phone` | missing → `required`; otherwise, with every space removed, not an optional `+` at the start followed by 9 to 15 digits (0 to 9) and nothing else → `invalid`. "0700 000 333", "0700000333" and "+254700000333" are accepted; "07000000", "07OO000333", "0700-000-333" and "+2547000003331234" are refused. |
| `permitNumber` | only when `requireBurialPermit` is true: missing → `required`. |
| `policeCleared` | only when the body is a police case: not ticked → `required`. |

### Days held (`src/clinical/stay.ts`)

| # | Rule |
| --- | --- |
| H1 | `daysHeld(admittedAt, until)` = `daysBetweenDates(date of admittedAt, date of until)` + 1. The day of admission is day 1. `until` is now for an admitted body and `releasedAt` for a released one. |
| H2 | `STAY_BANDS`, by days held: 1 to 3 **`short`** (green); 4 to 7 **`medium`** (amber); 8 or more **`long`** (red). `stayBand(days)` returns the band's name. |

### Compartments and totals (`src/clinical/compartments.ts`)

| # | Rule |
| --- | --- |
| U1 | `occupancy(bodies, compartments)`: for each compartment in the settings' order, `{ compartmentId, name, capacity, held, free, state, bodyIds }`: **held** = the bodies with status `admitted` and that compartment; **free** = capacity − held, not below 0; **state**, the first that applies: `over` (held > capacity), `full` (held = capacity, so a capacity of 0 with none held is `full`), `empty` (held 0), `available`; **bodyIds** in the order of L2. |
| U2 | `totals(bodies, compartments, today)`: **awaiting** = bodies `awaiting`; **held** = bodies `admitted`; **places** = the sum of the capacities; **free** = the sum of each compartment's free (U1); **releasedLast7Days** = bodies `released` whose release date is from today − 6 days to today, both included. |

### Lists (`src/clinical/lists.ts`)

| # | Rule |
| --- | --- |
| L1 | **Awaiting admission:** bodies `awaiting`, by `notifiedAt`, oldest first; ties by number. |
| L2 | **Admitted:** bodies `admitted`, by compartment in the settings' order (a compartment id not in the settings last), then `admittedAt`, oldest first; ties by number. |
| L3 | **Released:** bodies `released`, by `releasedAt`, newest first; ties by number, highest first. |

### The chart (`src/clinical/chart.ts`)

| # | Rule |
| --- | --- |
| C1 | The death shown is the backend's: `dead`, `deathAt` (or none), `cause` (the coded cause's name, else the non-coded text, else none). |
| C2 | `chartState(death, body)`: with a body record for the patient, its status (`awaiting`, `admitted` or `released`); otherwise `notInMortuary` when `death.dead` is true, `notDeceased` when it is false. `deathMismatch` is true when there is a record and `death.dead` is false. Returns `{ state, deathMismatch }`. |
| C3 | `chartActions(state)`: `notInMortuary` → `['admitToMortuary']`; `awaiting` → `['admit']`; `admitted` → `['release']`; `released` and `notDeceased` → `[]`. (No body made from the chart is ever `awaiting`: it is admitted at once.) |
| C4 | A patient has at most one body record. Admitting from the chart is refused when the backend does not say the patient died (`D1`) or a record for the patient exists (`D2`), checked in that order. |

## Clinical choices made for the demonstration

Made by the spec's author so the builder need not stop for them. **Each is not verified by the project owner.** None comes from a guideline or a law read for this spec.

Sources:
- **[KE]** KenyaEMR's `@kenyaemr/esm-morgue-app` 5.4.11, as above.
- **[AMP]** AMPATH's `@ampath/esm-morgue-app` 6.0.1-pre.152, a screen without a backend, as above.
- **[BED]** The bed management module 7.2.0 as it answers on the test backend (tried, below).
- **[CIEL]** The CIEL dictionary on Open Concept Lab, 19 Dec 2026. **[SCT]** SNOMED CT, as SNOMED International's Global Patient Set source on Open Concept Lab.

| # | Choice | Source |
| --- | --- | --- |
| K1 | **Three statuses:** awaiting admission, admitted, released. Released is final (M5). | [KE] awaiting, admitted, discharged; [AMP] admission queue, admitted, discharged. "Released" is used for the body going to the person who collects it, since "discharged" is said of the living. |
| K2 | **A compartment holds several bodies, up to its capacity**, and a full compartment cannot be chosen. Defaults: four compartments of 3 places each. | [KE] lets several bodies share a compartment without limit; [BED] accepts a second patient in one bed and has no capacity (tried). The limit is the module's own; **the capacities are placeholders** a site sets. |
| K3 | **Tag number required and unique among bodies held.** | [KE] requires a tag number; [AMP] shows one. Uniqueness is the module's own: two bodies held under one tag is the confusion a tag exists to prevent. |
| K4 | **Place of death:** in this hospital, brought in dead, home, en route to a health facility, other, unknown. | [KE] inpatient, outpatient, dead on arrival, home, unknown (police case). Labels from [CIEL] 1541 "Location of death" answers (1589, 1536, 1601, 5622, 1067) and 142934 "Dead on arrival at hospital"; inpatient and outpatient are one ("in this hospital") because no rule here depends on the difference. |
| K5 | **A police case needs a police reference (the OB number) at admission, and the police's clearance confirmed before release.** | [KE] asks for the OB number, the officer's name and number, and blocks nothing on release. The clearance check is the module's own, from the author's understanding that a body under police inquiry is not released without the police's word; **not from a cited law**. The officer's name and number are left out for size. |
| K6 | **Who collects the body:** full name, relationship to the deceased, identity document number and phone, all required; a burial permit number required (a site's setting). | [KE] requires next-of-kin names, relationship (free text), national identity number, phone and the burial permit serial. The relationship list is [CIEL] 1530 "Relationship to deceased"'s answers, with Friend (5618) and Other (5622, needing words) added. Whether the collector must be the next of kin is **not checked**: the module records who collected. |
| K7 | **Phone:** optional `+` and 9 to 15 digits, spaces ignored. | [KE] requires exactly 10 digits (Kenya's mobile format). 15 is E.164's longest number; 9 is the author's guess at the shortest local number worth keeping. **Not from a source for any one country.** |
| K8 | **Days held, counted by calendar date, the day of admission as day 1; green to 3 days, amber 4 to 7, red from 8.** | [KE]'s colours, at the same thresholds (its green up to 3, magenta 4 to 7, red above 7); [KE] counts rounded 24-hour days with less than one day as 1, which disagrees with calendar dates around midnight. No rule (fees, unclaimed bodies) is attached to the bands. |
| K9 | **"Released in the last 7 days"** as the fourth total. | [KE] counts all discharges; [AMP] shows "Discharge bodies". Seven days is the module's own, so the count stays small and current. |
| K10 | **Nothing blocks a release** but the answers of R1. | [KE] blocks a release on an unpaid bill; billing is left out here (see "What it leaves out"). |
| K11 | **A body admitted from the chart skips "awaiting".** | The module's own: a clinician in the chart is at the point of handing over. [KE] puts a patient marked deceased into the awaiting queue first. |

## What is read and what is saved

**Read from the backend, in the chart only:** the patient's death, by `readDeath(patientUuid)` in `src/data/death.ts`:

```
GET /ws/rest/v1/person/<uuid>?v=custom:(dead,deathDate,causeOfDeath:(display),causeOfDeathNonCoded)
```

answered as `{ dead: boolean; deathAt: string | null; cause: string | null }`, `deathAt` the backend's `deathDate` turned into the browser's time zone as `YYYY-MM-DDTHH:MM`. A failed call rejects. The chart's patient (uuid, name, identifier, sex, birth date) and the logged-in user's name ("by") are the framework's (`usePatient`, `useSession`), already read by the shell.

**Mocked, in `src/data/mortuary.ts` with its starting list in `src/data/mock/`:** every body and every change, kept in the tab's `sessionStorage` under the key `o4-morgue-mock` (in memory when there is no `sessionStorage`, as in a test in Node). The functions have the shape of the calls that would replace the mock, so the screens do not change when it goes. Each returns a promise. `options` is `{ by: string; now: string; settings?: MortuarySettings }`, `now` a `YYYY-MM-DDTHH:MM`; without `settings` the defaults are used.

| Function | Resolves with | Rejects with, checked in this order |
| --- | --- | --- |
| `listBodies()` | every body, in number order | — |
| `bodyOfPatient(patientUuid)` | the body whose `deceased.uuid` is that uuid, or `null` | — |
| `admit(id, candidate, options)` | the body as changed: status `admitted`, `admittedAt`, `admittedBy` = `by`, the candidate's answers | `NotFound` (no such id); `TransitionRefused` with `rule` `M4` or `M5`; `AdmissionRefused` with `refusals` (A2) |
| `admitFromChart(patient, death, candidate, options)` | a new body, status `admitted`, with the next id; `deceased` from `patient` (`key` and `uuid` = `patient.uuid`, `age` by I1); `deathAt` and `cause` from `death`; `notifiedAt` = `admittedAt`, `notifiedBy` = `by` | `TransitionRefused` with `rule` `D1`, then `D2` (C4); `AdmissionRefused` |
| `release(id, candidate, options)` | the body as changed: status `released`, `releasedAt`, `releasedBy` = `by`, the answers | `NotFound`; `TransitionRefused` with `rule` `M3` or `M5`; `ReleaseRefused` with `refusals` (R1) |
| `resetMock(load?)` | nothing | — the starting list again, dated from `load` (`YYYY-MM-DDTHH:MM`; default: the clock's now) |

Each rejection is an `Error` whose `name` is the one written. The shapes:

- `patient`: `{ uuid: string; name: string; identifier: string; sex: 'F' | 'M' | 'O' | 'U'; birthDate: string | null }`.
- `death`: as `readDeath` answers.
- An admission `candidate`: `{ compartmentId: string | null; admittedAt: string | null; tagNumber: string; placeOfDeathId: string | null; policeCase: boolean; policeReference: string; note: string }`.
- A release `candidate`: `{ releasedAt: string | null; collectorName: string; relationshipId: string | null; relationshipOther: string; idNumber: string; phone: string; permitNumber: string; policeCleared: boolean; note: string }`.
- A refusal: `{ field: string; reason: 'required' | 'full' | 'beforeDeath' | 'future' | 'duplicate' | 'beforeAdmission' | 'invalid'; with?: string }`.
- A **body**: `{ id: string; number: number; deceased: { key: string; uuid: string | null; name: string; identifier: string; sex: 'F' | 'M' | 'O' | 'U'; age: number | null }; deathAt: string | null; cause: string | null; placeOfDeathId: string | null; notifiedAt: string; notifiedBy: string; status: 'awaiting' | 'admitted' | 'released'; admittedAt: string | null; admittedBy: string | null; compartmentId: string | null; tagNumber: string | null; policeCase: boolean; policeReference: string | null; admissionNote: string | null; releasedAt: string | null; releasedBy: string | null; collector: { name: string; relationshipId: string; relationshipOther: string | null; idNumber: string; phone: string } | null; permitNumber: string | null; policeCleared: boolean | null; releaseNote: string | null }`, with `null` for what is not recorded. Text is kept trimmed; an empty note, an empty `relationshipOther`, an empty permit number (when not required) and a police reference of a body that is not a police case are kept as `null`. The phone is kept as typed, trimmed. How the answers land: on admission, `compartmentId`, `admittedAt`, `tagNumber`, `placeOfDeathId` (replacing the notified place), `policeCase` and `policeReference` keep their names and `note` becomes `admissionNote`; on release, `releasedAt` and `permitNumber` keep their names, `collectorName`, `relationshipId`, `relationshipOther`, `idNumber` and `phone` become `collector.name`, `collector.relationshipId`, `collector.relationshipOther`, `collector.idNumber`, `collector.phone`, `note` becomes `releaseNote`, and `policeCleared` is kept for a police case and `null` otherwise.
- New ids are `MB-` and the next number, two digits at least (`MB-13`).

The pure functions take the same shapes: `admissionRefusals(candidate, { body, bodies, compartments, now })` where `body` is the body being admitted (for a chart admission, `{ id: null, deathAt }` is enough); `releaseRefusals(candidate, { body, otherRelationship, requireBurialPermit, now })`.

### The made-up starting list (`src/data/mock/bodies.ts`)

Dated from the moment the mock is first made in the tab ("load", kept with it): "D" is load's date, and times are on the clock as written, so checks fix the clock to Monday 21 Dec 2026, 10:30 (the mockups' "now"). The deceased are made up and are not in the backend: each has `key` = the identifier and `uuid` = `null`; ages are fixed in the list. Places: **H** in this hospital, **B** brought in dead, **Hm** home. Nobody here is a real person.

| Id | Deceased (made up) | Died | Place | Cause | Notified (by) | Status | Admitted (by Attendant Mock C) | Compartment, tag | Police |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MB-01 | Asha Mockpatient, MOCK-3001, F, 71 | D 06:50 | H | Congestive heart failure | D 07:10 (Nurse Mock B) | awaiting | — | — | — |
| MB-02 | Kassim Mockpatient, MOCK-3002, M, 38 | D 09:40 | B | — | D 09:55 (Clinician Mock A) | awaiting | — | — | — |
| MB-03 | Fatuma Mockpatient, MOCK-3003, F, 84 | D−1 20:30 | H | Pneumonia | D−1 20:45 (Nurse Mock B) | admitted | D−1 22:15 | MC-01, T-1203 | no |
| MB-04 | Joseph Mockpatient, MOCK-3004, M, 59 | D−2 11:05 | H | Stroke | D−2 11:20 (Nurse Mock B) | admitted | D−2 12:40 | MC-01, T-1198 | no |
| MB-05 | Grace Mockpatient, MOCK-3005, F, 45 | D−5 03:20 | H | Cervical cancer | D−5 03:40 (Nurse Mock B) | admitted | D−5 05:00 | MC-02, T-1187 | no |
| MB-06 | Daudi Mockpatient, MOCK-3006, M, 27 | D−9 23:10 | B | — | D−9 23:30 (Clinician Mock A) | admitted | D−8 00:30 | MC-03, T-1160 | yes, "OB/112/2026" |
| MB-07 | Halima Mockpatient, MOCK-3007, F, 63 | D−3 16:00 | Hm | — | D−3 17:30 (Clinician Mock A) | admitted | D−3 18:20 | MC-02, T-1195 | no |
| MB-08 | Peter Mockpatient, MOCK-3008, M, 70 | D−1 02:15 | H | Chronic kidney disease | D−1 02:30 (Nurse Mock B) | admitted | D−1 04:00 | MC-04, T-1200 | no |
| MB-09 | Mary Mockpatient, MOCK-3009, F, 52 | D−1 13:30 | H | Sepsis | D−1 13:50 (Nurse Mock B) | admitted | D−1 15:00 | MC-04, T-1201 | no |
| MB-10 | Omari Mockpatient, MOCK-3010, M, 66 | D 01:40 | H | Myocardial infarction | D 01:55 (Nurse Mock B) | admitted | D 03:10 | MC-04, T-1202 | no |
| MB-11 | Rose Mockpatient, MOCK-3011, F, 77 | D−4 08:00 | H | Breast cancer | D−4 08:15 (Nurse Mock B) | released | D−4 09:30 | MC-03, T-1190 | no |
| MB-12 | Samuel Mockpatient, MOCK-3012, M, 48 | D−12 19:00 | Hm | — | D−12 20:00 (Clinician Mock A) | released | D−12 21:00 | MC-01, T-1150 | yes, "OB/098/2026" |

Every admission note is `null`. The releases, both by Attendant Mock C:

| Id | Released | Collected by (made up) | Relationship | Identity document | Phone | Burial permit | Police cleared | Note |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MB-11 | D−1 14:00 | Mwajuma Mockrelative | Child (1528) | MOCKID-55012 | 0700 000 111 | BP-MOCK-0091 | — (`null`) | `null` |
| MB-12 | D−8 10:00 | Esther Mockrelative | Partner or spouse (5617) | MOCKID-40877 | +254700000222 | BP-MOCK-0088 | yes | "Police inquiry closed." |

The next new body is MB-13. The seeds are not held to A2 or R1.

So at load (Mon 21 Dec 2026, 10:30): **awaiting 2** (MB-01, MB-02); **held 8**; **places 12, free 4**; **released in the last 7 days 1** (MB-11; MB-12 was released on Sun 13 Dec, 8 days before). Compartment 1 holds 2 of 3 (MB-04, MB-03); Compartment 2, 2 of 3 (MB-05, MB-07); Compartment 3, 1 of 3 (MB-06); Compartment 4, 3 of 3, **Full** (MB-08, MB-09, MB-10). Days held: MB-04 day 3, MB-03 day 2 (short); MB-05 day 6, MB-07 day 4 (medium); MB-06 day 9 (long); MB-08 and MB-09 day 2, MB-10 day 1. MB-11 was held 4 days, MB-12 5. MB-01 has waited 3 h 20 min, MB-02 35 min.

### Settings

O3's settings system, under `@o4-modules/morgue`. Every setting has a default, so no site sees a missing-settings page in this version. Concept ids are CIEL's, padded with "A"s to 36 characters.

| Setting | What | Default |
| --- | --- | --- |
| `compartments` | `[{ "id", "name", "capacity" }]`, in display order; capacity a whole number from 0 | `MC-01` "Compartment 1", `MC-02` "Compartment 2", `MC-03` "Compartment 3", `MC-04` "Compartment 4", each 3 |
| `placesOfDeath` | `[{ "id", "label" }]`, A2, item 8 | In this hospital (1589), Brought in dead (142934), Home (1536), En route to a health facility (1601), Other (5622), Unknown (1067) |
| `relationships` | `[{ "id", "label" }]`, R1 | Partner or spouse (5617), Parent (1527), Child (1528), Sibling (972), Grandparent (973), Grandchild (1529), Other family member (5620), Friend (5618), Other (5622) |
| `otherRelationship` | the relationship that needs words | `5622AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` |
| `requireBurialPermit` | R1 | `true` |

The labels come from the settings, not the backend: the module reads nothing of the dictionary in this version.

### The concepts it names

Searched on 19 Dec 2026 on CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, candidates read with their answers and sets), then SNOMED CT (SNOMED International's Global Patient Set source on Open Concept Lab, `/orgs/SNOMED-International/sources/SNOMED-GPS/`) where CIEL had nothing; and in the Docker test backend's dictionary by CIEL uuid. They name the settings and what production would save; in this version nothing is saved under them.

| Use | Concept | In the test backend? | Searched with; turned down |
| --- | --- | --- | --- |
| Admission to the mortuary (the event) | **none in CIEL**; SCT 305398007 "Admission to the mortuary" (procedure) | — | "morgue", "mortuary", "body storage", "corpse", "cadaver" (CIEL: nothing about a mortuary) |
| The mortuary (a place) | SCT 225737007 "Morgue" (environment); in production a **location** with a tag | — | also found SCT 464591002 "Morgue refrigerator", 1255578000 "Mortuary freezer", 464628008 "Mortuary rack" (physical objects), not used |
| Compartment | **none found**; in production a bed of the bed management module | — | "compartment", "storage", "refrigeration" |
| Admitted at; released at | CIEL 1640 "Admission date-time", 1641 "Discharge date-time" (Datetime) | **No** | "date of admission", "date of discharge" |
| Tag number | **none found** | — | "tag", "body tag", "identification number" (163084 is a national identity number, turned down) |
| Place of death (question) | CIEL 1541 "Location of death"; answers 1589 "Hospital", 1536 "Home", 1601 "En route to health facility", 5622 "Other", 1067 "Unknown" | 1541 **no**; 1589, 5622, 1067 yes; 1536, 1601 **no** | "place of death"; 166969 "Location of death (text)" turned down; 164151, 164152, 1588 (other answers of 1541) left out |
| Brought in dead | CIEL 142934 "Dead on arrival at hospital" (a diagnosis, not an answer of 1541) | **No** | "brought in dead", "dead on arrival" |
| Death date; cause of death | the person's own `deathDate` and `causeOfDeath`/`causeOfDeathNonCoded` in the backend, not concepts; CIEL 1543 "Date of death" not used | 1543 no | "date of death", "cause of death" (1814, 160218 and others not used: the cause is read from the person) |
| Police case | **none found**; CIEL 133480 "Natural death reportable to medicolegal authority" is a diagnosis, turned down | — | "police", "medico-legal", "coroner" |
| Police reference (OB number) | **none found** | — | "occurrence book", "police" |
| Body released (the event) | CIEL 162705 "Body removed by family" (Finding) | **No** | "body released", "removed by family", "collection of body"; SCT: nothing for a release from a mortuary |
| Collector's name | CIEL 162729 "Next of kin name (text)", in the set 162730 "Next of kin details" (with 162725 address, 159635 phone, 1824 type of phone) | **No** | "next of kin" |
| Relationship to the deceased (question) | CIEL 1530 "Relationship to deceased"; answers 1527 Parent, 1528 Child, 972 Sibling, 5617 Partner or spouse, 973 Grandparent, 1529 Grandchild, 5620 Other family member, 1107 None, 1067 Unknown | 1530 **no**; of the answers, none of 1527, 1528, 972, 5617, 973, 1529, 5620 | "relationship to patient" (164352, no answers listed, turned down), "relationship to deceased". 1107 None and 1067 Unknown left out: a collector has a relationship |
| Relationship: friend; other | CIEL 5618 "Friend", 5622 "Other" | 5618 **no**; 5622 yes | "friend" |
| Identity document number | CIEL 163084 "National identification number" (Text); KenyaEMR uses the same for the police number | **No** | "identification number", "national identity"; 167906 "Passport number" turned down (one kind of document) |
| Phone | CIEL 159635 "Contact phone number" (Text) | **No** | "telephone number", "contact phone" |
| Burial permit number | **none found** | — | "burial permit", "death certificate number" (1584 "Death certificate issued" is another document) |
| Police clearance | **none found** | — | "police" |

**New concepts production would need:** a tag number, a compartment if not a bed, a police case flag and reference, a police clearance, a burial permit number; or a site's agreed way of recording them. SNOMED's 305398007 could stand for the admission event if a site maps it.

## Backend assumptions, tried

On 19 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0, started on this machine for this spec), with short scripts through the REST API, on three made-up patients ("Morguetrial Mockpatient", "Morguetrialtwo Mockpatient", "Morguetrialthree Mockpatient"). What was made there (the patients, a location tag and location "Mortuary (trial)", a bed type, three beds, two encounter types, a visit type and a queue, all named "(trial)") stays on that local backend only. Only the first five rows are calls the module makes; the rest are what production would use, and why the mock is needed.

| Assumption | Result |
| --- | --- |
| A patient can be recorded as deceased through REST (`POST /person/<uuid>` with `dead`, `deathDate`). | **Tried and true**, with a cause: without `causeOfDeath` or `causeOfDeathNonCoded` it is **refused**, HTTP 400 "Cause of Death or Cause of Death (non coded) is required for people marked as deceased." A coded cause (CIEL 142917) and a non-coded one were both kept. |
| The death's time of day is kept. | **Tried and true:** 22:40 sent, 22:40 read back. |
| A death date in the future, or before the birth date, is refused. | **Tried and true** (`error.date.future`; "Death date must be after birth date"). |
| `dead: true` with no death date is accepted. | **Tried and true:** `deathDate` reads back `null`. Hence "Time of death not recorded". |
| A person recorded as deceased can be set back to not dead (`dead: false`). | **Tried and true** (scenario 21 uses it), but the non-coded cause **stays** in the record; hence the chart shows no cause unless `dead` is true. |
| `GET /person/<uuid>?v=custom:(dead,deathDate,causeOfDeath:(display),causeOfDeathNonCoded)` gives the death. | **Tried and true** (the module's one call). The FHIR `Patient` read gives `deceasedDateTime` but no cause. |
| The deceased can be listed (`/ws/fhir2/R4/Patient?deceased=true`). | **Tried and true:** exactly the two trial patients recorded dead. Not used in this version (see "What production would need"). |
| The backend has a mortuary resource (`/morgue`). | **Tried and false:** HTTP 404. KenyaEMR's mortuary relies on the bed management, queue and cashier modules and its own `palladiumemr` resources. |
| The backend has a mortuary location, a mortuary location tag, a mortuary encounter type or visit type. | **Tried and false:** locations are wards, clinics, pharmacy, store and "Site 1" to "Site 50"; none of its 19 encounter types or 5 visit types is for a mortuary. |
| The bed management module is there. | **Tried and true:** `bedmanagement` 7.2.0; no bed and no bed type on the backend. |
| A mortuary location with a tag, and compartments as beds of a bed type, can be made through REST. | **Tried and true** (tags given by uuid); a bed type's `displayName` is **refused above 10 characters** (HTTP 400; "Compartment" is 11). `admissionLocation/<uuid>` then lists the location with its beds. |
| A body can be put in a compartment: an encounter in a new visit of a mortuary visit type, then `POST /beds/<id>` with the patient and the encounter. | **Tried and true** for a patient recorded dead. Without an encounter: **refused**, HTTP 500 (a null pointer, not a message). |
| The bed module refuses a second body in a compartment, or keeps a capacity. | **Tried and false:** a second patient in the same bed was accepted (the bed lists both, "OCCUPIED"); a bed has no capacity. |
| The bed module refuses a living patient in a mortuary bed. | **Tried and false:** accepted. So is an encounter dated before the patient's death. |
| Putting a body in another bed moves it. | **Tried and true:** the first bed was released. `GET /beds?patientUuid=` gives the body's bed; `GET /bedPatientAssignment?patientUuid=` gave nothing. |
| A body can be taken out of its compartment (`DELETE /beds/<id>?patientUuid=`). | **Tried and true** (HTTP 204). |
| The visit can be ended after the body is taken out. | **Tried: true at the time of taking out or later;** a stop time earlier than that is refused, HTTP 400 "Bed assignment's endDatetime cannot be after visit stopDatetime". |
| An awaiting list can be held in the queue module, as KenyaEMR does. | **Tried and true** for a queue at the trial mortuary, with a service from the backend's queue services (with CIEL 5622 as service: refused, "should be a member of configured queue service conceptSet"); a deceased patient was added without a visit and listed as not ended. |
| The backend can hold who collected the body. | **Tried and false as it stands:** no person attribute type or relationship type for a next of kin, and none of CIEL 162729, 1530, 163084, 159635 in the dictionary (see the concepts table). A site would import them. |
| The concepts named above are in the test backend's dictionary. | **Tried:** most are not (see the table). |
| A link in `app-menu-slot` opens a module's own screen; a page in `patient-chart-dashboard-slot` opens in the chart. | **Not tried here:** the theatre scheduling module in this repository uses both slots, with its checks run. |
| The framework gives the chart's patient (with birth date and identifiers) and the logged-in user without a call by the module. | **Not tried here:** `usePatient` and `useSession` are used so by modules here (theatre scheduling, the HIV care panel). |
| The chart opens for a patient recorded as deceased. | **Not tried:** nothing is built. O3's chart is known to open with a deceased tag on the banner; the checks will show it. |
| `sessionStorage` keeps the mock across a reload and a move between the two pages. | **Not tried here:** the theatre scheduling module does the same, and its checks pass. |

## Rules (the module's own)

1. Clinical and mortuary logic is pure functions in `src/clinical/`: T1, T2, I1, M1 to M5, A1, A2, R1, H1, H2, U1, U2, L1 to L3, C1 to C4. The transitions are one table in the code, each line naming its rule; `STAY_BANDS` is a table too.
2. Only `src/data/` calls the backend, and only `readDeath`. The mock lives in `src/data/mock/` and `src/data/mortuary.ts` and nowhere else; no screen imports from `src/data/mock/`.
3. No executed strings. Every text through translations. Synthetic data only: the made-up list names no real person, and the band says the data is mocked in every state of both pages.
4. Nothing is saved to the backend in this version, and neither page says or implies that it was.

## Scenarios

Unless a scenario says otherwise, the browser's clock is fixed to **Monday 21 Dec 2026, 10:30**, the browser's time zone is **UTC** (so the backend's death times read as written), each check starts in a fresh browser context (so `sessionStorage` is empty and the mock is made at that time), and the list is as in the table above. "The logged-in user" is the test backend's admin. A chart scenario makes its own made-up patient in the backend and, where it says so, records them as deceased through REST (`POST /person/<uuid>` with `dead: true`, the `deathDate` given in UTC, and `causeOfDeathNonCoded` "Made-up cause for a check") before opening the chart.

1. **The entries are there.** The app menu holds "Mortuary"; choosing it opens `/openmrs/spa/mortuary` on the Awaiting admission tab. A patient's chart has "Mortuary" in its left menu, opening the module's chart page.
2. **The mocked band.** On the mortuary page, on the chart page (in each chart state scenarios 15 to 21 reach, and when the death could not be read), and with each side panel open, the band reads "Mocked data." with the rest of item 1's (or item 12's) text, and holds "Reset mocked list".
3. **The totals.** Awaiting admission 2, Held 8, Free places 4 of 12, Released in the last 7 days 1. Tab counts: 2, 8, 2.
4. **The compartments.** In order Compartment 1 (2 of 3; T-1198, T-1203), Compartment 2 (2 of 3; T-1187, T-1195), Compartment 3 (1 of 3; T-1160), Compartment 4 (3 of 3, "Full"; T-1200, T-1201, T-1202).
5. **Awaiting admission.** Rows MB-01 then MB-02 (L1). MB-01: Asha Mockpatient, MOCK-3001, F, 71; died Mon 21 Dec 2026, 06:50; In this hospital; Congestive heart failure; waiting since 07:10, "3 h 20 min". MB-02: Brought in dead; cause "Not recorded"; "35 min". Each offers Admit and View.
6. **Admitted.** Rows in the order MB-04, MB-03, MB-05, MB-07, MB-06, MB-08, MB-09, MB-10 (L2). Days and bands: MB-04 3 short, MB-03 2 short, MB-05 6 medium, MB-07 4 medium, MB-06 9 long, MB-08 2, MB-09 2, MB-10 1, all short. MB-06 shows "Police case" and "OB/112/2026". Each offers Release and View.
7. **Released.** Rows MB-11 then MB-12 (L3). MB-11: released Sun 20 Dec 2026, 14:00, 4 days, collected by Mwajuma Mockrelative, Child. MB-12: Sun 13 Dec 2026, 10:00, 5 days, Esther Mockrelative, Partner or spouse. Each offers only View.
8. **Admit.** Admit on MB-01: the panel names Asha Mockpatient; *Admitted at* starts as 2026-12-21T10:30; *Place of death* starts as "In this hospital"; no compartment is chosen and Compartment 4's button is disabled and says "Full"; compartment and tag number are each refused `required`; Admit is off. With Compartment 3 and tag "T-1204": Admit on. After Admit: MB-01 is in the Admitted tab in Compartment 3 (after MB-06), tag T-1204, Day 1, short; totals Awaiting 1, Held 9, Free places 3 of 12; Compartment 3 holds 2 of 3.
9. **Admit: answers refused.** Admit on MB-02 (died 09:40): *Admitted at* 2026-12-21T09:39 is refused `beforeDeath`; 09:40 is accepted; 10:31 is refused `future`; 10:30 is accepted. Tag " t-1203 " is refused `duplicate` with MB-03 ("Tag T-1203 is already on Fatuma Mockpatient's body."); "T-1190" (MB-11's, released) is accepted. Ticking *Police case* with an empty reference: refused `required`; with "OB/120/2026": accepted. Admit stays off while any refusal shows.
10. **Release.** Release on MB-03: *Released at* starts as 2026-12-21T10:30; with nothing typed, collector name, relationship, identity document, phone and burial permit are each refused `required`, and no police clearance is asked. *Released at* 2026-12-20T22:14 is refused `beforeAdmission`; 22:15 is accepted; 2026-12-21T10:31 is refused `future`. With "Other" and no words: `relationshipOther` refused `required`; with "Cousin": accepted. Phone "07000000" refused `invalid`; "0700 000 333" accepted. With name "Zuhura Mockrelative", identity "MOCKID-61203" and permit "BP-MOCK-0102", "Release body" is on. After it: MB-03 is the first row of Released, 2 days, collected by Zuhura Mockrelative, "Other: Cousin"; totals Held 7, Free places 5 of 12, Released in the last 7 days 2; Compartment 1 holds 1 of 3.
11. **Release a police case.** Release on MB-06 shows "OB/112/2026" and the clearance checkbox, refused `required` until ticked. With all other answers given and the box ticked, "Release body" is on; after it, View on MB-06 shows "Police case OB/112/2026, cleared".
12. **Phone, pure.** `releaseRefusals` accepts "0700 000 333", "0700000333" and "+254700000333" and refuses `invalid` "07000000", "07OO000333", "0700-000-333" and "+2547000003331234"; an empty phone is `required`, not `invalid`.
13. **View.** View on MB-12 shows Samuel Mockpatient, MOCK-3012; home; notified Wed 9 Dec 2026, 20:00 by Clinician Mock A; admitted Wed 9 Dec 2026, 21:00 by Attendant Mock C, Compartment 1, T-1150; police case OB/098/2026, cleared; 5 days held; released Sun 13 Dec 2026, 10:00 by Attendant Mock C; Esther Mockrelative, Partner or spouse, MOCKID-40877, +254700000222; burial permit BP-MOCK-0088; "Police inquiry closed.". It offers no Admit or Release. View on MB-01 offers Admit; on MB-04, Release.
14. **No burial permit asked.** With `requireBurialPermit` set to `false` in the site's settings, the release panel has no permit field, and a release with every other answer given is saved with `permitNumber` `null`.
15. **Chart: not recorded as deceased.** For a new made-up patient not recorded as deceased: "This patient is not recorded as deceased. …", the death part reads "Not recorded as deceased." with no time or cause, and neither "Admit to mortuary" nor "Release body" is there.
16. **Chart: deceased, admit.** For a made-up patient recorded deceased at 2026-12-18T22:40 (UTC): the chart reads "Died Fri 18 Dec 2026, 22:40", "Cause: Made-up cause for a check", "Not in the mortuary." and offers "Admit to mortuary". Its panel starts with no place of death (refused `required`). *Admitted at* 2026-12-18T22:39 is refused `beforeDeath`, 22:40 accepted. With Compartment 2, 2026-12-21T10:30, tag "T-1300" and "In this hospital", after Admit the chart shows Compartment 2, T-1300, admitted Mon 21 Dec 2026, 10:30 by the logged-in user, Day 1, and offers "Release body".
17. **From the chart to the list.** After scenario 16, choosing "Mortuary" in the app menu shows on the Admitted tab MB-13 in Compartment 2 (after MB-07) with the chart patient's name and identifier; Compartment 2 holds 3 of 3, "Full"; Held 9.
18. **Chart: release.** After scenario 16, "Release body" with released at 10:30, "Neema Mockrelative", "Sibling", "MOCKID-70001", "0711 000 444", "BP-MOCK-0200": the chart shows Released, Mon 21 Dec 2026, 10:30, 1 day held, Neema Mockrelative, Sibling, MOCKID-70001, 0711 000 444, BP-MOCK-0200, and offers nothing.
19. **Chart: no time of death.** For a made-up patient recorded deceased with no death date: the chart reads "Time of death not recorded"; "Admit to mortuary" with *Admitted at* 2026-12-01T00:00 is not refused for the time.
20. **Chart: the death cannot be read.** With the check making the backend's answer to the person read fail (HTTP 500, by intercepting the request): "Could not read this patient's record of death. …", the band, and nothing offered.
21. **Chart: record held, death no longer recorded.** After scenario 16, the check sets the patient back to `dead: false` through REST; on reload the chart shows the admitted record, the amber notice "This patient's record no longer says they have died. …" and still offers "Release body".
22. **Kept, and reset.** After scenario 8, reloading the page shows MB-01 still admitted; "Reset mocked list" shows the starting list again (MB-01 awaiting) and closes any open panel.
23. **Refused transitions.** Pure tests on `TRANSITIONS` and `nextStatus`: M3 to M5 give `null`; M1 and M2 give the statuses written; `actionsFor` gives A1's lists; `chartActions` gives C3's. The data folder rejects: `admit` on `MB-99` (`NotFound`); `admit` on MB-03 (`M4`) and MB-11 (`M5`); `release` on MB-01 (`M3`) and MB-12 (`M5`); `admitFromChart` with `death.dead` false (`D1`), and a second time for the same patient (`D2`) even when the first record is released; each before any refusal of A2 or R1 (an empty candidate gives the transition's rejection, not `AdmissionRefused`).
24. **Edges, pure.** `daysHeld('2026-12-21T00:00', '2026-12-21T23:59')` is 1 and `daysHeld('2026-12-20T23:59', '2026-12-21T00:00')` is 2; `stayBand` gives `short` for 3, `medium` for 4 and 7, `long` for 8. `totals` counts a release dated today − 6 days and not one dated today − 7. `occupancy` gives `over` for 4 held in a compartment of 3 and `full` for 0 held of 0. `ageInYears('1955-12-21', '2026-12-21')` is 71 and `ageInYears('1955-12-22', '2026-12-21')` is 70. `formatDuration` gives "35 min", "1 h 0 min", "3 h 20 min" and "1 d 0 h" for 35, 60, 200 and 1440. `admissionRefusals` lists refusals in field order and gives the compartment `full` when it is full, even though the screen disables it.

### Check plan

| Scenarios | Kind |
| --- | --- |
| T1, T2, I1, M1 to M5, A1, A2, R1, H1, H2, U1, U2, L1 to L3, C1 to C4; 12, 23, 24, the pure edges of 8 to 11 | Tests of the pure functions of `src/clinical/` and of `src/data/mortuary.ts` against the mock (in memory). No browser, no backend. `readDeath` is tried only in the browser. |
| 1 to 11, 13 to 22 | Browser scenarios against the full site with the module's site settings, the browser's clock fixed (Playwright's `page.clock`) and its time zone UTC. The backend is needed for the login and, in chart scenarios, for the made-up patient and their death. |

## The interface a checks session needs

Fixed by this spec. A builder that must change a name says so in a section "Built: what the builder states" at the end of this file; a builder that finds a scenario contradicting a rule says so there, and the rule wins.

- **Module:** folder `morgue`, package `@o4-modules/morgue`, `"o4Contract": 1`.
- **Routes** (`src/routes.json`):
  - `o4Routes`: `[{ "path": "mortuary", "component": "mortuaryPage" }]`.
  - `extensions`: `{ "name": "morgue-app-menu-link", "slot": "app-menu-slot", "component": "mortuaryAppMenuLink" }`, link text **"Mortuary"**; `{ "name": "morgue-chart-entry", "slot": "patient-chart-dashboard-slot", "component": "mortuaryChartEntry", "meta": { "slot": "patient-chart-mortuary-dashboard-slot", "path": "mortuary" } }`, link text **"Mortuary"**; `{ "name": "morgue-chart-page", "slot": "patient-chart-mortuary-dashboard-slot", "component": "mortuaryChartPage" }`.
- **Addresses:** `/openmrs/spa/mortuary`; the chart page at `/openmrs/spa/patient/<uuid>/chart/mortuary`.
- **Settings:** under `@o4-modules/morgue`: `compartments`, `placesOfDeath`, `relationships`, `otherRelationship`, `requireBurialPermit`.
- **The site's settings file:** `morgue/test-backend/site-settings.json` (amendment 1), keyed by `@o4-modules/morgue`, holding the defaults; named in `package.json` as `"o4Check": { "siteSettings": "test-backend/site-settings.json" }`. No set-up script.
- **Button and link texts the scenarios press:** "Mortuary" (menu and chart link), "Reset mocked list", the tabs "Awaiting admission", "Admitted", "Released", the row actions "Admit", "Release", "View", the chart's "Admit to mortuary" and "Release body", the panels' save buttons "Admit" (admit) and "Release body" (release), and "Close".
- **On both pages.** Everything inside `[data-mg]`, with `data-page` `list` or `chart` and `data-state` `loading`, `ready` or `error` (`error` only on the chart, when the death could not be read).
  - `[data-mg-mocked]`: the band, in every state; `[data-mg-reset]`: its button.
- **The mortuary page** (`data-page="list"`):
  - `[data-mg-total="awaiting|held|free|places|released7"]`, each with `data-value` (a whole number).
  - `[data-mg-compartment="<id>"]` in the settings' order, each with `data-held`, `data-capacity`, `data-free`, `data-state` (`empty`, `available`, `full`, `over`), `data-body-ids` (ids separated by single spaces, in L2's order, or empty).
  - Tabs `[data-mg-tab="awaiting|admitted|released"]` with `data-count` and `aria-selected`; the shown table `table[data-mg-list="awaiting|admitted|released"]`, or `[data-mg-empty="<tab>"]` when it has no row.
- **Rows** on both pages: `tr[data-mg-body]`, each with `data-id`, `data-status`, `data-patient-key`, `data-death-at` (`YYYY-MM-DDTHH:MM` or empty), `data-place` (the place's id or empty), `data-notified-at`, `data-admitted-at`, `data-released-at` (date-times or empty), `data-compartment` (id or empty), `data-tag` (or empty), `data-police` (`true`/`false`), `data-days` (H1, or empty for awaiting), `data-band` (`short`, `medium`, `long`, or empty for awaiting and released), `data-waited-minutes` (awaiting only, else empty), `data-collector` (the collector's name or empty). In each row of the mortuary page the actions `[data-mg-admit]`, `[data-mg-release]`, `[data-mg-view]`, present only where A1 offers them; the chart's row has no action of its own.
- **The chart page** (`data-page="chart"`): `[data-mg-death]` with `data-dead` (`true`/`false`), `data-death-at` (or empty) and `data-cause` (or empty); `[data-mg-chart-state]` with `data-state` (`notDeceased`, `notInMortuary`, `awaiting`, `admitted`, `released`); `[data-mg-death-mismatch]`, present only when C2 says so; `[data-mg-chart-error]` when the death could not be read; the patient's record as one `tr[data-mg-body]` inside `table[data-mg-list="patient"]` when there is one; outside that table, the buttons `[data-mg-admit-to-mortuary]` and `[data-mg-release]`, present only where C3 offers them (`admit` from C3 shows as `[data-mg-admit]`).
- **The side panel** (inside `[data-mg]`): `[data-mg-panel="admit|release|view"]` with `data-id` (the body's id; for an admission from the chart, empty).
  - `admit`: `[data-mg-field="compartment"]`, a fieldset of radio buttons with values the compartments' ids (a full or over-capacity one `disabled`); `[data-mg-field="admittedAt"]` (`datetime-local`); `[data-mg-field="tagNumber"]` (text); `[data-mg-field="placeOfDeath"]` (a `select`, option values the settings' ids, with an empty first option); `[data-mg-field="policeCase"]` (checkbox); `[data-mg-field="policeReference"]` (text, present only when the box is ticked); `[data-mg-field="note"]` (a `textarea`).
  - `release`: `[data-mg-field="releasedAt"]` (`datetime-local`), `[data-mg-field="collectorName"]`, `[data-mg-field="relationship"]` (a `select`, with an empty first option), `[data-mg-field="relationshipOther"]` (present only for `otherRelationship`), `[data-mg-field="idNumber"]`, `[data-mg-field="phone"]` (text), `[data-mg-field="permitNumber"]` (present only when `requireBurialPermit`), `[data-mg-field="policeCleared"]` (checkbox, present only for a police case), `[data-mg-field="note"]`.
  - `view`: `[data-mg-view-field="deceased|death|place|notified|admission|police|days|release|collector|permit|note"]`, present where item 10 shows them, and `[data-mg-admit]` or `[data-mg-release]` where A1 offers them.
  - Every panel but `view`: `[data-mg-save]`, `[data-mg-close]`; `[data-mg-field-error="<field>"]` with `data-reason` (`required`, `full`, `beforeDeath`, `future`, `duplicate`, `beforeAdmission`, `invalid`) and, for `duplicate`, `data-with`; `[data-mg-refused]` when the data folder rejects (with `data-name`, the error's name). The field names in `data-mg-field-error` are those of A2 and R1 (`compartment`, `admittedAt`, `tagNumber`, `placeOfDeath`, `policeReference`; `releasedAt`, `collectorName`, `relationship`, `relationshipOther`, `idNumber`, `phone`, `permitNumber`, `policeCleared`). `view` has `[data-mg-close]` only.
- **The clinical folder.** Nothing reads the clock inside.
  - `src/clinical/time.ts`: `addMinutes(dateTime, minutes)`, `minutesBetween(from, to)`, `daysBetweenDates(a, b)` (T1), `formatDuration(minutes)` (T2).
  - `src/clinical/identity.ts`: `ageInYears(birthDate: string | null, onDate: string): number | null` (I1).
  - `src/clinical/status.ts`: `TRANSITIONS`, one line per row of the table: `{ rule: 'M1', from: 'awaiting', action: 'admit', to: 'admitted' }`, `to: null` for a refusal; `nextStatus(from, action)` returning the status or `null`; `ruleFor(from, action)` returning the line's rule; `actionsFor(body)` returning A1's list as `('admit' | 'release' | 'view')[]`.
  - `src/clinical/admission.ts`: `admissionRefusals(candidate, { body: { id: string | null; deathAt: string | null }, bodies, compartments, now })` returning `Refusal[]` (A2).
  - `src/clinical/release.ts`: `releaseRefusals(candidate, { body: { admittedAt: string; policeCase: boolean }, otherRelationship, requireBurialPermit, now })` returning `Refusal[]` (R1); `isValidPhone(text)` (R1's phone rule alone, `true`/`false` for a non-empty text).
  - `src/clinical/stay.ts`: `daysHeld(admittedAt, until)` (H1); `STAY_BANDS` as `[{ band: 'short', from: 1, to: 3 }, { band: 'medium', from: 4, to: 7 }, { band: 'long', from: 8, to: null }]`; `stayBand(days)` (H2).
  - `src/clinical/compartments.ts`: `occupancy(bodies, compartments)` (U1) and `totals(bodies, compartments, today)` returning `{ awaiting, held, places, free, releasedLast7Days }` (U2).
  - `src/clinical/lists.ts`: `awaitingList(bodies)`, `admittedList(bodies, compartments)`, `releasedList(bodies)` (L1 to L3), each returning bodies.
  - `src/clinical/chart.ts`: `chartState(death, body | null)` returning `{ state, deathMismatch }` (C2); `chartActions(state)` returning `('admitToMortuary' | 'admit' | 'release')[]` (C3).
- **The data folder.** `src/data/death.ts` exports `readDeath`; `src/data/mortuary.ts` exports `listBodies`, `bodyOfPatient`, `admit`, `admitFromChart`, `release` and `resetMock` as in "What is read and what is saved"; `src/data/mock/bodies.ts` exports `seedBodies(load)` returning the starting list dated from `load`.

## Test set-up

**Nothing is added to the test backend.** The module's one call reads a person; the backend is needed for the login and for the made-up patients the chart scenarios make and record as deceased through REST, as the other modules' checks here do. The `test-backend/` folder (amendment 1) holds only `site-settings.json` with the defaults, so a check can change one (scenario 14).

## What production would need

Everything the mock stands in for. The calls named were tried on the test backend (above).

- **A mortuary as a location** with a mortuary tag, and **its compartments as beds** of the bed management module (made through REST, tried), with **a capacity per compartment** kept somewhere the backend checks: the bed module keeps none and accepts any number of bodies in one bed (tried). Either the bed module grows a capacity, or a bed stands for one tray (one body), which the bed module also does not enforce.
- **The checks on the server:** that the patient is recorded dead before a body is admitted (the bed module accepts a living patient, tried), the compartment's capacity, the unique tag among bodies held, and the order admitted → released, so that two attendants at once cannot both win.
- **An encounter type for mortuary admission and one for release, and a visit type for a mortuary stay**, as KenyaEMR uses; the visit ended at the release (tried: only at or after the bed is freed).
- **An awaiting list:** either the deceased with no mortuary admission, read from `Patient?deceased=true` (tried), or a mortuary queue in the queue module as KenyaEMR does (tried; its service must be one of the configured queue services). A site chooses.
- **What is recorded as clinical data:** the admission and release times (CIEL 1640, 1641), the place of death (CIEL 1541 and its answers; 142934), the collector's name, relationship, identity document and phone (CIEL 162729, 1530 with its answers, 163084, 159635), as observations of the release encounter, not as attributes of the deceased person; the new concepts named above for the tag number, police case and reference, police clearance and burial permit. The concepts the test backend lacks imported from CIEL.
- **Who may do what:** a privilege for the mortuary page and for admitting and releasing (KenyaEMR names ten and checks one).
- **The clinical choices K2, K5, K6, K7 and K8** set by the site's mortuary staff and, for K5 and K6, against the country's law on the release of bodies and on police inquiries.


## Checks set aside

- **Browser scenario 21** (`checks/browser/3-chart.scenario.ts`, "Chart: a record held, the death no longer recorded"), left as written, **fails against the Docker test backend**: its helper `setNotDead` (`checks/browser/support.ts`) sends `POST /person/<uuid>` with `{ "dead": false }` alone, and the backend answers 200 but keeps the person dead (`dead: true`, the same death date), so the chart rightly shows `data-dead="true"` and no mismatch notice. Sent with `{ "dead": false, "deathDate": null }` the person reads not dead (tried on 19 Dec 2026, 3.8.0), and the module, run by hand through the same steps, shows the admitted record, `[data-mg-death-mismatch]` and "Release body" (screenshot `docs/screens/17-chart-record-no-death.png`). The spec's own "Backend assumptions, tried" row said `dead: false` works; it does not without the date.

## What it leaves out

- **Billing:** fees, bills raised at admission, and a release refused on an unpaid bill (KenyaEMR's). A site with mortuary fees needs them.
- **Moving a body between compartments.** A body stays in the compartment it was admitted to.
- **Transfer to another mortuary and disposal** of an unclaimed body (KenyaEMR's "transfer" and "dispose" with a court order). The only way out is release to a person.
- **Registering a body brought in from outside** who is not a patient (AMPATH's "admit brought-in body"); in production it would be registered as a patient and recorded as deceased.
- **Post-mortem** (request, permission, report), **death certification** (the WHO form, ICD-11), embalming or other preservation, the attending clinician and remarks, the police officer's name and number.
- **Printing** a gate pass or a release form; attachments.
- **Editing** an admission or a release once saved; undoing a release.
- **Search and filters** on the lists; more than one mortuary.

## What I do not know

- **Whether the defaults fit any mortuary:** four compartments of three places (K2) are placeholders. **A mortuary attendant should read K2, K3 and K8 first; the records officer K5, K6 and K7**, against the country's law.
- **Whether a police case's release needs more than a confirmation** (a document number, the officer's name), and whether the collector must be the next of kin or anyone the family names.
- **What AMPATH runs:** its published package has no working part; whatever AMPATH uses for its mortuary was not found.
- **Whether `usePatient` gives the birth date and every identifier** in O4's shell as the chart needs them; it does in O3.
- **Time zones:** the backend's death time is turned into the browser's time zone; a clinic whose browsers are set to another zone than the server's would see other times.

## Notes for `docs/backend-friction.md`

- Recording a person as deceased needs a cause (coded or not); the death date may be left empty.
- The bed module accepts any number of patients in one bed and a living patient in a mortuary bed; it has no capacity.
- `POST /beds/<id>` without an encounter fails with HTTP 500 (a null pointer), not a message.
- A bed type's display name is limited to 10 characters.
- A visit cannot be ended before the time its bed assignment ended; deleting the assignment ends it at "now", so a release recorded for an earlier time cannot end the visit at that time.
- `GET /bedPatientAssignment?patientUuid=` answered nothing for a patient in a bed; `GET /beds?patientUuid=` did.
- A queue's service must be a member of the configured queue service set; nothing says which set without reading the settings.

## Built: what the builder states

Built on 19 Dec 2026 from this spec. No name of the interface was changed. Choices the spec left open:

- **Tests of the pure functions and the data folder** are in `src/clinical/clinical.test.ts` and `src/data/mortuary.test.ts` (Vitest, 14 tests); the checks session's files are in `checks/`.
- **Totals:** "Free places" shows `data-mg-total="free"` on the whole tile and the places figure inside it as `[data-mg-total="places"]` (its own `data-value`), so the tile reads "4 of 12".
- **Chart, error state:** when the death could not be read, the page has `data-state="error"`, the band and `[data-mg-chart-error]`, and no `[data-mg-death]` or `[data-mg-chart-state]`.
- **Chart, record awaiting admission** (not reachable from the chart, but possible if a made-up record carries the patient's uuid): C3 gives `admit`, shown as a button `[data-mg-admit]` that opens the admit panel for that record.
- **Relationship in words:** kept trimmed, or `null` when empty, whatever the relationship chosen; the panel asks for it only for `otherRelationship`.
- **Collector's relationship in lists and the view:** "Other: Cousin" (the label, a colon and the words) for the setting `otherRelationship`, the label alone otherwise.
- **Days held in the chart:** "Day <n>" in its colour while admitted, "<n> days held" ("1 day held") once released. In the view panel always "<n> days held".
- **Panel titles:** "Admit to the mortuary", "Release: <id>", "Body: <id>". The admit and release panels show a summary of the body above the fields.
- **Reading the clock:** the data folder takes "now" as the browser's clock when the screens save; the pure functions are handed it.
- **A body admitted from the chart** has `placeOfDeathId` from the panel's answer and `notifiedAt` = `admittedAt`. Its age is by I1 at the date of death, else at the date of "now".
- **Scenario 21's REST call:** see "Checks set aside" and `docs/backend-friction.md`.

Nothing was found that contradicts a rule.
