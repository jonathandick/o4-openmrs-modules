# Spec: Family and contacts

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 19 Dec 2026 for contract 1 with amendment 1. Nothing is built. A builder builds from it without waiting for approval; the project owner judges the running app afterwards.

## Purpose

A clinician or counsellor seeing a patient needs to know who the patient's family members and other close contacts are: how each is related, how old they are, and whether they are also a patient here, so that their charts can be opened. When the patient has HIV and is in care, they need one thing more, which is the reason most clinics record contacts at all: which partners and children (and, for a child with HIV, which parents and siblings) should be offered an HIV test, which of them have been tested and with what result, and which are due now.

This module is one page in the patient chart, "Family and contacts", listing the patient's current and ended relationships, and two actions in the chart's side panel: add a contact (someone already registered here, found by a search, or someone not registered, saved as a person) and end a relationship. When the patient is in HIV care, the page also works out, for each contact counted for index testing, a testing status read from the contact's own HIV test results, by pure rules.

## What it is modelled on

Two OpenMRS 3 packages, read on 19 Dec 2026 from the npm registry: KenyaEMR's `@kenyaemr/esm-patient-clinical-view-app` 5.4.11 and AMPATH's `@ampath/esm-patient-clinical-view-app` 6.0.1-pre.231. Neither organisation publishes a separate relationships or family package on npm (the scopes `@kenyaemr` and `@ampath` were listed; names such as `esm-patient-relationships-app` do not exist); this work lives in each one's clinical view app. They were read for what they give the user; nothing was copied.

What they have:

- **KenyaEMR:** chart entries "Relationships" (tabs "Family" and "PNS Contacts") and "Contact Listing". The family table shows the listing date, name (a link to the relative's chart), relation, age, sex, alive or dead, cause of death and chronic disease (from the relative's observations), HIV status, "baseline" HIV status, living with the client, the partner notification approach and an intimate partner violence outcome; edit and delete on each row. The contact list adds the phone and a contact-tracing history, with "Trace contact" opening a tracing form. Adding a contact either searches existing patients or creates one, which always makes a full patient (an identifier is generated), then a relationship with start and end dates; extra details are saved as person attributes. "Delete" voids the relationship. Which tab a relationship appears in is decided by a configured list of relationship types, each with a category (family, sexual, partner notification). The HIV status shown is worked out from the relative's HIV programme enrolment and HIV testing encounters (positive, negative, or unknown with no test); the "baseline" status is what the index patient reported, chosen on the form and saved as a person attribute. No rule says who is due for a test, and no part of it hides a contact's status from any user.
- **AMPATH:** a "Contact List" with the same columns (no row actions) and a create-only form that always registers a new patient; a "Family History" table of all relationships (name, relation, age, alive, cause of death, chronic disease). The same HIV status logic. A "Test" button for contacts whose status is unknown or negative exists in the code but is not shown. No privacy handling.

What O4's module keeps: one list of family members and contacts in the chart, with relation, age, sex and a link to the contact's chart; adding a contact by searching existing patients or by entering someone new; a relationship's start and end; the contact's HIV status worked out from their own records. What it adds: an explicit, stated rule for which contacts are counted for index testing and when a test is due; ending a relationship with an end date instead of deleting it; someone not registered saved as a person, not as a patient, so that no patient record and identifier are made for a person never seen here. What it leaves out is under "What it leaves out" (the reported "baseline" status, partner notification approach, intimate partner violence screening and tracing above all).

## Where it lives

- **An entry "Family & contacts" in the patient chart's left menu,** opening the page in the chart's main area: a piece in `patient-chart-dashboard-slot` made with `createDashboard`, path `family-and-contacts`, shown for every patient. The Labour Care Guide's pattern.
- **"Add a contact" and "End a relationship" open in the chart's own side panel** (O3's workspace), as the Labour Care Guide's amendment 2 does: a half-filled form survives moving around the chart, and the chart warns before it is thrown away.

## What the user sees and does

Mockups 1 to 6, drawn from [mockups/mockups.html](mockups/mockups.html). Every person, date and result is made up and belongs to no one; "today" in them is 19 Dec 2026.

| Screen or state | Picture |
| --- | --- |
| 1. No contacts; the patient is not in HIV care | [mockups/1-no-contacts.png](mockups/1-no-contacts.png) |
| 2. Contacts of a patient in HIV care | [mockups/2-contacts-in-care.png](mockups/2-contacts-in-care.png) |
| 3. Adding a contact who is already a patient | [mockups/3-add-registered.png](mockups/3-add-registered.png) |
| 4. Adding someone not registered: not finished, a date refused | [mockups/4-add-not-registered.png](mockups/4-add-not-registered.png) |
| 5. Ending a relationship | [mockups/5-end-relationship.png](mockups/5-end-relationship.png) |
| 6. A setting is missing | [mockups/6-settings-missing.png](mockups/6-settings-missing.png) |

1. **The testing line,** at the top, only when the patient is in HIV care (rule I1):
   - with at least one contact due (amber, mockup 2): "<n> contact(s) due for an HIV test. In HIV care since <date> · <m> contacts counted for testing: partners and children of any age<, and parents and siblings while the patient is under 15>. Offer testing through the site's index testing service."
   - with none due (blue): "No contact due for an HIV test. In HIV care since <date> · <m> contacts counted for testing …" (the same words after the first sentence). With no contact counted, "<m>" is 0.
   - When the patient is not in HIV care: no line, and one grey sentence under the lists: "HIV testing of contacts is shown when this patient is in HIV care (an open enrolment in "<programme name>")." (mockup 1)
2. **Current,** one row per current relationship of a listed type (rules K1 to K5), sorted by the contact's name: *Name* (a link to the contact's chart when the contact is a patient here), *Relationship* (what the contact is to this patient, K3), *Age* (rules A1 to A3: "39 y", "7 mo", "~10 y" when the birth date is estimated, "—" with none; "Died" in place of the age when the contact is dead, rule A1), *Sex* (M, F, O, U; "—" when the backend gives none), *Patient here* ("Yes · <identifier>", "Yes" alone when the patient has no identifier, or a grey "Not registered"), *Since* (the start date, or "—"), and, only when the patient is in HIV care, *HIV testing* (rules X1 to X4 and T1 to T6):
   - a contact not counted: "Not counted for testing", grey;
   - **not registered:** "Due" and "Not registered here · Register to test";
   - **never tested:** "Due" and "Never tested";
   - **negative:** "Negative <date> · Next test from <date>", or "Due" and "Negative <date> · Test due since <date>";
   - **inconclusive:** "Inconclusive <date> · Retest from <date>", or "Due" and "Inconclusive <date> · Retest due since <date>";
   - **positive:** "Positive <date>" with "In HIV care" under it when the contact has an enrolment in the programme, or "In HIV care since <date>" alone when the only evidence is the enrolment.
   - Each row has "End", which opens End a relationship.
   - With no current row: "No family members or contacts recorded." (mockup 1)
3. **Ended relationships,** when there are any: the same columns without HIV testing and End, with *Ended* (the end date), newest end first (mockup 2).
4. **Other relationships:** when the patient has relationships of types not in `relationshipTypes` (a doctor, a supervisor), one grey line: "<n> other relationship(s) of this patient (<their labels, as in K3, comma-separated>) not listed here." Nothing else is shown about them.
5. **Add a contact** (mockups 3 and 4), always offered when the settings are complete. The side panel, titled "Add a contact", has two modes, "Registered here" (first) and "Not registered":
   - *Registered here:* a search box ("Search by name or identifier"); from two characters on, the matching patients (at most 10), each with name, sex, age and identifier; "Type at least two characters" before that. This patient is never offered. A patient already listed with a current relationship shows "Already listed: <label>" under the name and can still be chosen. Then *This person is this patient's* (rule F1, required), and *Since* (a date, optional).
   - *Not registered:* *Given name* and *Family name* (required), *Sex* (Female, Male, Other, Unknown; required), *Birth date, or age in years if the date is not known* (a choice of "Birth date" or "Age"; either may be left empty), with "Saved as born about <date> (estimated)." under an age (rule A4); *This person is this patient's* (required); *Since* (optional).
   - Save is off while a required answer is missing or an answer is refused (rules F2 to F5), and the panel says which, under the field.
6. **End a relationship** (mockup 5): the panel repeats the contact's name, the relationship and its start; *Ended on* (starts as today; rule F6). "End relationship" saves. A line says the relationship is kept with its end date and is not deleted.
7. **A setting missing** (mockup 6): the Labour Care Guide's missing-settings page, reused: each missing setting by name; nothing read, nothing offered.
8. **A failed read or save** says so in one line, keeps a half-filled form as it was, and shows nothing it has not read back from the backend.

**Nothing on any screen is mocked:** everything it shows is read from the standard backend, and the page carries no mocked-data band. See "What production would need" for why.

## The clinical rules

**Not verified by the project owner.** See "Clinical choices made for the demonstration" for the sources and what was chosen where they leave room.

### Contacts (`src/clinical/contacts.ts`)

| # | Rule |
| --- | --- |
| K1 | The patient's relationships are those the backend lists for the patient that are not voided. The **contact** of a relationship is its other person. |
| K2 | A relationship whose type is in `relationshipTypes` is **listed**. Any other is counted under "other relationships" only (with its label, K3). |
| K3 | The **label** is what the contact is to the patient: the type's `aIsToB` when the contact is person A, its `bIsToA` when the contact is person B. |
| K4 | A relationship is **ended** when it has an end date on or before today; otherwise (no end date, or one after today) it is **current**. |
| K5 | Current rows are sorted by the contact's name (as the backend gives the preferred name, compared without regard to case), then by label; ended rows by end date, newest first, then by name. A person in two listed relationships has two rows. |

### Age (`src/clinical/age.ts`)

| # | Rule |
| --- | --- |
| A1 | Age is worked out on today from the birth date: whole years when 1 year or more ("39 y"), otherwise whole months ("7 mo"; "0 mo" under a month). A contact marked dead shows "Died" instead of an age. |
| A2 | When the birth date is estimated, the age is shown with "~" before it. |
| A3 | With no birth date, the age is "—" and **unknown**. |
| A4 | An age in years typed in "Not registered" (a whole number from 0 to 120) is saved as an estimated birth date: today's day and month that many years ago (29 February becomes 28 February). Any other value is refused (`invalidAge`). |

### Index testing (`src/clinical/testing.ts`)

| # | Rule |
| --- | --- |
| I1 | The patient is **in HIV care** when they have an enrolment in `programUuid` that has started on or before today and has no completion date or one after today. "In HIV care since" is the earliest such enrolment's start. With no enrolment, the patient is not in care and no testing is worked out or shown. |
| R1 | A contact's **role**, from the relationship: **partner** when its type is in `partnerRelationshipTypes`; **child** when its type is `parentChildRelationshipType` and the contact is person B; **parent** when that type and the contact is person A; **sibling** when its type is `siblingRelationshipType`; **other** otherwise. |

The table `ELIGIBILITY`: is a current contact **counted** for index testing?

| # | Role | Patient's age (A1, in years, on today) | Counted |
| --- | --- | --- | --- |
| X1 | partner | any, or unknown | yes |
| X2 | child | any, or unknown | yes |
| X3 | parent or sibling | under 15 | yes |
| X3 | parent or sibling | 15 or more, or unknown | no |
| X4 | other | any | no |

A contact marked dead, and every ended relationship, is not counted, whatever the table says. A contact's own age does not matter.

| # | Rule |
| --- | --- |
| T0 | The status is worked out only for a counted contact. The data folder reads results and enrolments only for counted contacts who are patients here. |
| T1 | A contact who is not a patient here is **not registered**, and **due**. |
| T2 | A contact with any result Positive, or any enrolment in `programUuid` (open or completed), is **positive**, dated by the earliest Positive result; with no Positive result, by the earliest enrolment's start ("In HIV care since"). Never due. |
| T3 | Otherwise, with no result: **never tested**, and due. |
| T4 | Otherwise the latest result decides. Negative: **negative**, with the next test from its date plus `retestIntervalMonths` calendar months (a day the month lacks becomes that month's last day). Due on and after that date. |
| T5 | Inconclusive: **inconclusive**, with a retest from its date plus 14 days. Due on and after that date. |
| T6 | A result is an observation of `concepts.hivTestResult` on the contact whose answer is `concepts.positive`, `concepts.negative` or `concepts.inconclusive`, dated on or before today. Any other answer, and a result dated after today, is ignored. Two results at the same date and time: Positive counts as later than Inconclusive, Inconclusive later than Negative. |

### Forms (`src/clinical/forms.ts` and `src/clinical/dates.ts`)

| # | Rule |
| --- | --- |
| F1 | The relationships offered: for each type in `relationshipTypes`, in that order, its `aIsToB` (the contact will be person A) then its `bIsToA` (the contact will be person B); a type whose two labels are the same is offered once, the contact as person A. A type in `relationshipTypes` that the backend does not return (or that is retired) is not offered. |
| F2 | Adding is refused (`alreadyListed`) when the patient already has a current relationship with the same person, of the same type, with the contact on the same side. |
| F3 | The search never offers the patient themselves, and searches only from two characters on. |
| F4 | *Since* may be empty (saved with no start date). A date after today is refused (`future`). |
| F5 | In "Not registered", given name, family name, sex and the relationship are required (`required`); a birth date after today is refused (`future`); with neither a birth date nor an age, the person is saved with no birth date. |
| F6 | *Ended on* is required (`required`); refused after today (`future`) and before the relationship's start date (`beforeStart`); the start date itself is accepted. With no start date, any date up to today is accepted. |

Dates are `YYYY-MM-DD` on the clinic's calendar, date-times `YYYY-MM-DDTHH:MM`. "Today" is handed in; nothing inside reads the clock.

## Clinical choices made for the demonstration

Made by the spec's author so the builder need not stop for them. **Each is not verified by the project owner.** They were read from the guidelines' recommendations and summaries, not checked line by line against the full texts. That is the first thing a physician should check.

Sources:
- **[WHO-2016-PN]** WHO. Guidelines on HIV self-testing and partner notification: supplement to consolidated guidelines on HIV testing services. Geneva: WHO; 2016.
- **[WHO-2019]** WHO. Consolidated guidelines on HIV testing services, 2019. Geneva: WHO; 2020.
- **[KenyaEMR]**, **[AMPATH]**: the packages as read above.

| # | Choice | Source |
| --- | --- | --- |
| C1 | **Partners and biological children of any age are counted** for index testing of a patient with HIV. | WHO-2016-PN recommends offering voluntary assisted partner notification to people with HIV; WHO-2019 recommends index (family) testing of partners and biological children of people with HIV. Not limiting children by age is the module's own (some programmes count only children under 15, or under 19); the guidelines speak of children whose status is unknown, at any age. |
| C2 | **While the patient is under 15, parents and siblings are counted too.** | WHO-2019's family testing: for a child with HIV, test the mother (parents) and siblings. The age of 15 is the module's own cut-off for "a child", the one WHO's HIV guidance commonly uses. With the patient's age unknown, parents and siblings are not counted. |
| C3 | **The parent–child relationship counts as biological.** OpenMRS's "Parent/Child" type does not say whether a child is biological, adopted or fostered. | The module's own. A site that records adoptive or foster parents under another type keeps them out of the count. |
| C4 | **Who is a partner is the site's list of relationship types** (`partnerRelationshipTypes`). The test backend has no such type, so the test set-up adds one, "Partner". | KenyaEMR lists "Spouse", "Partner" and "Injectable-drug-user" types; the module leaves the list to the site. |
| C5 | **A contact not registered here is "due".** Nothing is known here about their testing; the page says "Register to test", because a test is recorded on a patient. | The module's own. KenyaEMR records the index patient's report of the contact's status ("baseline"); this module leaves that out (see "What it leaves out"), so a contact known positive elsewhere still reads "due" until registered. |
| C6 | **A positive result, or any enrolment in the HIV programme, makes the contact "positive"** for good; a later negative or inconclusive result does not change it. Never due. | WHO-2019 warns against retesting people on treatment. KenyaEMR and AMPATH count programme enrolment as positive. The same rule as `hiv-testing-services`'s S2. |
| C7 | **After a negative result, the next test is due after `retestIntervalMonths` (12) months;** after an inconclusive one, after 14 days. | WHO-2019: people at ongoing risk, which includes partners of people with HIV, should be retested at least every year; an inconclusive result is retested after 14 days. The same numbers as `hiv-testing-services` (its C2 and C4). That a child of an index patient tested negative years ago is "due" again after 12 months is the module's simplification: WHO does not ask for yearly retesting of every child. |
| C8 | **What is shown about a contact's result, and to whom.** The result's word (Positive, Negative, Inconclusive) and date are shown, **to every user who can open the patient's chart**, but only for contacts counted for testing, and only while the patient is in HIV care. Contacts not counted have no status shown, and their results are not read. | The module's own, for the demonstration. KenyaEMR and AMPATH show every relative's HIV status to every user with no restriction. **The demonstration shows a third person's HIV result in another person's chart. Production must not:** see "What production would need". WHO-2016-PN says the provider does not tell the index patient a partner's result, nor the partner the index patient's. |
| C9 | **Someone not registered is saved as a person, not a patient.** | The module's own: a person never seen here gets no identifier and no patient record. KenyaEMR and AMPATH make a full patient. Registering them later turns the same person into a patient (tried), and the relationship stays. |
| C10 | **Ending, not deleting.** "End" saves an end date; the relationship stays listed under "Ended". Nothing is ever voided. | The module's own. KenyaEMR's "Delete" voids the relationship; this module offers no delete. |

## What is read and what is saved

All through the OpenMRS REST API, by files in `src/data/` only.

**Read,** when the page opens and after each save:

- `GET /relationship?person=<patient>&v=custom:(uuid,startDate,endDate,relationshipType:(uuid,aIsToB,bIsToA),personA:(uuid,preferredName:(display),gender,birthdate,birthdateEstimated,dead,deathDate,isPatient),personB:(…the same…))`: every relationship with both people, in one call. It answers at most 50 at a time (tried); the data folder reads page after page (`startIndex`). Voided relationships are not returned (tried). The name is read from `preferredName`, because a patient's `display` here starts with their identifier (tried: "10001MJ - Madeup Indexcase").
- `GET /relationshiptype/<id>?v=custom:(uuid,aIsToB,bIsToA,retired)` for each id in `relationshipTypes`, for the form's choices.
- `GET /patient/<contact>?v=custom:(uuid,identifiers:(identifier,preferred))` for each contact who is a patient, for the identifier shown.
- `GET /programenrollment?patient=<patient>&v=custom:(uuid,program:(uuid),dateEnrolled,dateCompleted,voided)`: the patient's enrolments, kept when in `programUuid` and not voided (I1).
- Only when the patient is in HIV care, for each counted contact who is a patient here: `GET /obs?patient=<contact>&concept=<concepts.hivTestResult>&v=custom:(uuid,obsDatetime,value:(uuid))` and `GET /programenrollment?patient=<contact>&v=…` as above.
- `GET /program/<programUuid>?v=custom:(display)`, for its name in the sentence of item 1.
- `GET /patient?q=<text>&v=custom:(uuid,identifiers:(identifier,preferred),person:(preferredName:(display),gender,birthdate,birthdateEstimated))&limit=10`: the search, by name or identifier (both tried).

The data folder hands the clinical functions each relationship as plain values (`RelationshipIn`, below), and each result as its date-time and one of `positive`, `negative`, `inconclusive` or none.

**Saved:**

- **"Save" in Add a contact, Registered here:** `POST /relationship` with `personA`, `personB` (the contact on the side the chosen label gives, F1; the patient on the other), `relationshipType`, and `startDate` only when given.
- **"Save" in Add a contact, Not registered:** first `POST /person` with `names: [{ givenName, familyName }]`, `gender` (`F`, `M`, `O`, `U`), and, when given, `birthdate` with `birthdateEstimated` (`true` for an age, `false` for a date); then `POST /relationship` as above. When the person is saved and the relationship is refused, the module voids the person it has just made (`DELETE /person/<id>`) and says nothing was saved; if that also fails, it says the person was saved without a relationship, with their name.
- **"End relationship":** `POST /relationship/<id>` with `endDate`. Nothing else.
- Nothing else is written: no patient, identifier, encounter, observation, enrolment, attribute or flag. A relationship is never voided or deleted.

### Settings

O3's settings system, under `@o4-modules/family-and-contacts`. Labour Care's shape. A site that has not set one marked "required" sees the missing-settings page with its name.

| Setting | What | Default |
| --- | --- | --- |
| `relationshipTypes` | The relationship types listed and offered, a list of ids, in the order offered | none; required, at least one |
| `partnerRelationshipTypes` | The types whose contact is a partner (R1), a list of ids | none; required, at least one |
| `parentChildRelationshipType` | The type whose person A is the parent of person B | `8d91a210-c2cc-11de-8d13-0010c6dffd0f`, the "Parent/Child" type every OpenMRS ships with |
| `siblingRelationshipType` | The sibling type | `8d91a01c-c2cc-11de-8d13-0010c6dffd0f`, the "Sibling" type every OpenMRS ships with |
| `programUuid` | The site's HIV programme (I1, T2) | none; required |
| `retestIntervalMonths` | T4 | `12` |
| `concepts.hivTestResult` | The question of an HIV test's result | none; required |
| `concepts.positive`, `concepts.negative`, `concepts.inconclusive` | Its three answers | none; required |

A type in `partnerRelationshipTypes` that is not also in `relationshipTypes` is never listed (K2) and so never counted; the module does not check this.

### The concept for every setting

Searched on 19 Dec 2026 in this order: the Docker test backend's dictionary (by CIEL id, and its relationship types and programmes); CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, candidates read with their answers); Open Concept Lab across every source, for what CIEL lacks. "CIEL n": its id in an OpenMRS dictionary is n padded with "A"s to 36 characters.

| Setting | Uses | In the test backend? | Searched with; turned down |
| --- | --- | --- | --- |
| `concepts.hivTestResult` | CIEL 159427 "Result of HIV test", Coded: 703, 1138, 664. **The one `hiv-testing-services` saves as its final result** (its `concepts.finalResult`) | **No**: the set-up adds it, as `hiv-testing-services`'s does | "HIV test result", "result of HIV test", "contact HIV status". 164848 is "Received HIV test result"; 1356 "HIV Test" is Boolean; 1040 and 1326 are each rapid test, not the result they add up to. CIEL 170166 "Contact HIV status" (703, 664, 1138, 1067) turned down: it is a status reported about a contact, saved on the index patient, not a test of the contact; noted for the reported status this module leaves out |
| `concepts.positive` | CIEL 703 "Positive" | Yes | answer of 159427 |
| `concepts.negative` | CIEL 664 "Negative" | Yes | answer of 159427 |
| `concepts.inconclusive` | CIEL 1138 "Indeterminate" | Yes | answer of 159427 |
| `programUuid` | "HIV Care and Treatment", `64f950e6-1b07-4ac0-8e7e-f3e148f3463f`, as the HIV care panel and HIV testing services | Yes | `GET /program`. Programmes are a site's metadata; CIEL has none |
| `relationshipTypes` | The set-up's "Partner" (below), "Parent/Child" `8d91a210-…`, "Sibling" `8d91a01c-…`, "Aunt/Uncle" `8d91a3dc-c2cc-11de-8d13-0010c6dffd0f`, "Other" `057de23f-3d9c-4314-9391-4452970739c6` | Yes, except "Partner" | `GET /relationshiptype`: the test backend has Doctor/Patient, Sibling, Parent/Child, Aunt/Uncle (Niece/Nephew), Supervisor/Supervisee, Clinician/Patient, Community Health Worker/Patient, Other, Friend, Uncle/Nephew. The care-giver types and Friend left out; "Uncle/Nephew" left out as a duplicate of Aunt/Uncle |
| `partnerRelationshipTypes` | A new relationship type "Partner" / "Partner", id `5e3c8f1a-2b7d-4f60-9c1e-8a4d3b2f6c07` | **No**: the set-up adds it | Relationship types are a site's metadata, not concepts: CIEL has none. Across Open Concept Lab the nearest standard term is SNOMED CT 262043009 "Partner in relationship"; Malawi's MaHIS has a local "Sexual Partner". CIEL 166570 "Relationship to index case" and 164352 "Relationship to patient" (Coded) turned down: the relationship lives in the relationship record, not in an observation |

**Also found, not used:** CIEL 167146 "Eligible for testing" (Yes/No/Unknown), 169427 "Partner notification services referral approach", 170048 "Contact outcome", 169487 "Final tracing outcome", 166541 "Reason for failed contact tracing", 1436 "Partner's HIV status" (KenyaEMR's list for the reported status). See "What it leaves out".

**Not found:** a CIEL or other standard concept for a relationship type; this module's "Partner" is the test set-up's own.

## Backend assumptions, tried

On 19 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0), with short scripts through the REST API, on made-up people only ("Madeup Indexcase", "Madeup Partnerone", "Madeup Childnotreg" and a few more, each plainly made up). Every person, patient, relationship, observation, encounter and enrolment made was voided afterwards; a search for them then finds none. **Not removed:** one made-up relationship type, "Partner (probe)", could not be purged (HTTP 500: its voided relationships still point at it) and was retired instead; it stays, retired, on that one backend.

| Assumption | Result |
| --- | --- |
| The test backend has relationship types for family members. | **Tried and true:** Parent/Child, Sibling, Aunt/Uncle (Niece/Nephew), Uncle/Nephew, Other, Friend, and four for carers (Doctor, Clinician, Community Health Worker, Supervisor). |
| The test backend has a relationship type for sexual partners. | **Tried and false: it has none** (no Spouse, no Partner). The test set-up adds one. |
| A relationship type can be made through REST. | **Tried and true** (HTTP 201). Once used, it cannot be purged (HTTP 500), only retired. Making one with a fixed id: **not tried**; the set-up looks for it by its id and makes it with that id, as the concept set-ups do. |
| A relationship can be made between two patients with a start date, and read back with both people. | **Tried and true.** |
| A relationship can be made to a person who is not a patient, with no start date. | **Tried and true**; its start date reads back as `null`. |
| A person who is not a patient can be made with names, sex, an estimated birth date and an attribute. | **Tried and true.** `GET /patient/<that person>` answers HTTP 404; `isPatient` reads `false` in a custom view (it is not in `v=full`). |
| A person can be made with no birth date. | **Tried and true;** age and birth date read back `null`. |
| A person can be made with no sex. | **Tried and false: refused** (HTTP 400, "gender" required). The form requires it. |
| A birth date in the future is refused. | **Tried and true** (HTTP 400). |
| A start date in the future is refused. | **Tried and true** (HTTP 400). |
| Ending a relationship: `POST /relationship/<id>` with `endDate`. | **Tried and true;** it is still listed, with its end date. An end date before the start: **refused** (HTTP 400, "Please Select valid End Date which after Start Date"). The same day as the start: **accepted.** |
| An end date in the future is refused. | **Tried and false: accepted.** The module refuses it (F6) and treats a future end date it reads as current (K4). An end date can also be cleared by sending `null` (tried); the module never does. |
| A second relationship of the same type between the same two people is refused. | **Tried and false: accepted.** The module refuses it (F2). |
| A relationship of a person to themselves is refused. | **Tried and true,** but as HTTP 500 ("Person A and Person B can't be the same"), not 400. The module never offers it (F3). |
| A voided relationship (`DELETE /relationship/<id>`) is not listed. | **Tried and true.** The module never voids one. |
| One call lists a person's relationships with both people's sex, birth date, estimated flag, death, `isPatient` and preferred name. | **Tried and true.** At most 50 per answer, with a `next` link (tried with 55). A patient's `display` there starts with their identifier; `preferredName:(display)` does not. |
| The relationships of a person who later becomes a patient stay. | **Tried and true:** `POST /patient` with that person's id and an identifier made them a patient; both relationships stayed; `isPatient` then read `true`. |
| Patient search by name finds patients, not persons who are not patients. | **Tried and true** (`/patient?q=`; `/person?q=` finds both). Two letters find patients; one letter finds none. |
| Patient search by identifier. | **Tried and true.** |
| A patient's enrolment in "HIV Care and Treatment" can be made and read with its dates. | **Tried and true.** |
| A contact's test results are read with `GET /obs?patient=<contact>&concept=<id>`, with their date and coded answer. | **Tried and true** with CIEL 1040 (159427 is not in the test backend; the set-up adds it). For a person who is not a patient, the same call answers an empty list. |
| An observation can be saved on a patient, or on a person who is not a patient, with no encounter. | **Tried and true** for both. The module saves none; the checks use it to give a contact a result. |
| The backend refuses a result dated in the future, or an answer not on the question's list. | **Tried and false: both accepted** (1040 dated 2027, and 5622 "Other" as its answer). The module ignores both (T6). |
| The chart's side panel and left-menu entry work for this module. | **Not tried here;** tried for the Labour Care Guide (its slice and amendment 2) the same way. |
| O3's display conditions can hide a column or the page from users without a privilege. | **Not tried:** the module does not rely on it (C8). |

## Rules (the module's own)

1. Clinical logic is pure functions in `src/clinical/`: rules K1 to K5, A1 to A4, I1, R1, X1 to X4, T0 to T6 and F1 to F6. The eligibility rule is a table in the code, `ELIGIBILITY`, each line naming its rule.
2. Only `src/data/` calls the backend.
3. No executed strings. Every text through translations. Synthetic data only: no check, mockup or test writes anything that reads as a real person's family or HIV status.
4. The module never voids or deletes a relationship or a person, except the person it has just made when the relationship to it is refused (the failed half of one save); never makes a patient; and never reads the HIV results of a contact who is not counted (T0).

## Scenarios

"The patient" is a made-up patient each check makes, female, born 15 Mar 1990 (36 on 19 Dec 2026). "Today" is 19 Dec 2026 unless the check says otherwise. Relationships, people, results (observations of 159427 on the contact, with no encounter) and enrolments are added through the REST API before the page is opened unless the scenario makes them. The test site's settings are the set-up's (see "Test set-up"). Names are plainly made up.

1. **The entry is there.** On any patient's chart the left menu holds "Family & contacts"; choosing it opens the page at `.../chart/family-and-contacts`.
2. **No contacts, not in HIV care.** For a patient with no relationship, the page reads "No family members or contacts recorded", offers "Add a contact", shows no testing line and no HIV testing column, and says that testing is shown when the patient is in HIV care, naming "HIV Care and Treatment".
3. **The list.** A partner who is a patient (male, born 2 Jun 1987, the patient as person B, since 1 May 2020), a child not registered (female, estimated birth date 1 Jan 2016, the patient as person A of Parent/Child, no start date) and a sibling who is a patient (no start date): three rows sorted by name; the labels "Partner", "Child", "Sibling"; ages "39 y", "~10 y" and the sibling's; "Yes · <identifier>" for the two patients and "Not registered" for the child; "1 May 2020" and "—"; the partner's and sibling's names link to their charts, the child's does not.
4. **The relationship's side.** A made-up patient as person A of Parent/Child with the patient as person B reads "Parent"; the same type the other way round reads "Child".
5. **Other types are not listed.** A Doctor/Patient relationship (the patient as person B): not in either table; the line reads "1 other relationship of this patient (Doctor) not listed here".
6. **Ended and current.** A relationship with end date 30 Jun 2019 is under "Ended relationships" with "30 Jun 2019" and not under "Current"; one with end date 1 Mar 2027 is under "Current". A contact marked dead shows "Died" in place of the age.
7. **Not in care: no testing.** The patient with an enrolment in HIV Care and Treatment from 3 Mar 2025 completed on 1 Dec 2026, and a partner who is a patient: no testing line, no HIV testing column, and the grey sentence of scenario 2.
8. **In care: who is counted and their status** (mockup 2). The patient enrolled on 3 Mar 2025, open. Contacts: partner A, a patient, result Negative 4 Sep 2026; child B, not registered; child C, a patient with no result; partner E, a patient, result Positive 10 Jan 2024 and enrolled 1 Feb 2024; sibling F, a patient with a Negative result; partner G, ended 30 Jun 2019. The testing line reads "2 contacts due for an HIV test" and "In HIV care since 3 Mar 2025 · 4 contacts counted"; A reads "Negative 4 Sep 2026 · Next test from 4 Sep 2027", not due; B "Due", "Not registered here"; C "Due", "Never tested"; E "Positive 10 Jan 2024", "In HIV care"; F "Not counted for testing", and no request for F's results is made; G has no testing status.
9. **The next test, and its edge.** A partner with one Negative result on 19 Dec 2025: "Test due since 19 Dec 2026", due. With it on 20 Dec 2025 instead: "Next test from 20 Dec 2026", not due. (Pure tests: a Negative on 31 Aug 2026 with `retestIntervalMonths` 6 is next tested from 28 Feb 2027.)
10. **Inconclusive, positive first, and results ignored.** A partner with Negative on 1 Feb 2026 then Inconclusive on 10 Dec 2026: "Inconclusive 10 Dec 2026 · Retest from 24 Dec 2026", not due (pure test: due with today 24 Dec 2026). A child with Positive on 2 Jan 2025 then Negative on 1 Jun 2026: "Positive 2 Jan 2025". A child enrolled in the programme on 5 May 2025 with no result: "In HIV care since 5 May 2025", not due. A partner whose only result is answered 1067 "Unknown", or is dated 1 Jan 2027: "Never tested", due.
11. **A child as the patient.** A patient born 1 Jun 2014 (12), in care: a parent (person A of Parent/Child) and a sibling are counted, with their statuses; an aunt is not. (Pure tests: with the patient 15 that day, born 19 Dec 2011, the parent and sibling are not counted; with the patient's birth date unknown, neither; a dead child is not counted.)
12. **Adding a registered patient.** Add a contact, Registered here: typing one character lists nothing and says to type at least two; typing a made-up family name lists that patient and never the patient themselves; choose them, "Parent", since 3 Mar 2015; Save: the backend holds one new relationship of Parent/Child with the contact as person A, the patient as person B and start date 2015-03-03, and the page lists them as "Parent".
13. **Already listed.** For a partner already listed (current), the search shows "Already listed: Partner" under them; choosing them with "Partner" is refused (`alreadyListed`) and Save is off; choosing "Other" is accepted and saves a second row.
14. **Adding someone not registered.** Not registered: given and family name made up, sex Female, Age 10, "Child", no since: the panel shows "Saved as born about 19 Dec 2016 (estimated)"; after Save the backend holds a new person (not a patient: `GET /patient/<id>` is 404) with gender F, birth date 2016-12-19, estimated `true`, and a Parent/Child relationship with the patient as person A, the new person as person B, and no start date. The page lists her as "Child", "~10 y", "Not registered", and, with the patient in care, "Due".
15. **Not registered: what is refused** (mockup 4). Each of these keeps Save off and names its field and reason: no family name (`required`); no sex (`required`); no relationship (`required`); birth date tomorrow (`future`); age 121, −1 or 2.5 (`invalidAge`); since tomorrow (`future`). With neither a birth date nor an age, Save is on and the person is saved with no birth date; the row's age reads "—".
16. **Ending a relationship.** "End" on partner A (since 1 May 2020), today: after "End relationship" the backend's relationship has end date 2026-12-19 and is not voided; A moves to "Ended relationships"; the testing line counts one fewer. In the panel: tomorrow is refused (`future`); 30 Apr 2020 is refused (`beforeStart`); 1 May 2020 is accepted. For a relationship with no start date, 1 Jan 2000 is accepted.
17. **A setting is missing.** On a site without `partnerRelationshipTypes`, on one without `concepts.hivTestResult`, and on one with `relationshipTypes` empty, the page names that setting and offers no action and no list.
18. **A failed save loses nothing.** With the backend made to refuse the relationship (the browser check answers that one call with HTTP 500), Save in Registered here leaves the side panel open with its values and says the contact was not added; the page is unchanged. In Not registered, the person the module made is voided afterwards (the backend shows it voided) and the panel says nothing was saved.
19. **The side panel keeps a half-filled form.** With Not registered and both names typed, "Vitals & Biometrics" opened and "Family & contacts" opened again, the panel still holds them; "Cancel" raises O3's warning before they are thrown away.

### Check plan

| Scenarios | Kind |
| --- | --- |
| K1 to K5 (3 to 6), A1 to A4 (the edges 11 and 12 months, a birthday today, 29 February, ages 0 and 120), I1 (a completion today and tomorrow), R1, X1 to X4 (the patient 14 and 15; unknown age; dead; ended), T0 to T6 (9 and 10, and the tie order), F1 to F6 (12 to 16) | Tests of the pure functions of `src/clinical/`. No browser, no backend. |
| 1 to 19 | Browser scenarios against the Docker backend, reading the backend afterwards where they say what is saved. 9 to 11 as browser scenarios with "today" 19 Dec 2026 where it can be set; their other edges by the pure tests. |

## The interface a checks session needs

Fixed by this spec. A builder that must change a name says so in a section "Built: what the builder states" at the end of this file.

- **Module:** folder `family-and-contacts`, package `@o4-modules/family-and-contacts`, `"o4Contract": 1`, `"o4Check": { "setUp": "test-backend/set-up.mjs", "siteSettings": "test-backend/site-settings.json" }`.
- **Pieces** (`src/routes.json`, `extensions`): `family-and-contacts-chart-entry` in `patient-chart-dashboard-slot`, made with `createDashboard`, link text "Family & contacts", `"meta": { "slot": "patient-chart-family-and-contacts-dashboard-slot", "path": "family-and-contacts" }`; `family-and-contacts-page` in `patient-chart-family-and-contacts-dashboard-slot`. Two workspaces in the chart's group `patient-chart`, `family-and-contacts-add` and `family-and-contacts-end` (told which relationship by its props), opened with the framework's public `launchWorkspace2`.
- **Address:** `/openmrs/spa/patient/<patient's id>/chart/family-and-contacts`.
- **Settings:** under `@o4-modules/family-and-contacts`: `relationshipTypes`, `partnerRelationshipTypes`, `parentChildRelationshipType`, `siblingRelationshipType`, `programUuid`, `retestIntervalMonths`, `concepts.hivTestResult`, `concepts.positive`, `concepts.negative`, `concepts.inconclusive`. Missing means an empty `relationshipTypes` or `partnerRelationshipTypes`, or an empty `parentChildRelationshipType`, `siblingRelationshipType`, `programUuid` or `concepts.*`.
- **On the page.** Everything inside `[data-fc]`, whose `data-state` is `loading`, `settings-missing`, `failed` or `ready`.
  - `settings-missing`: one `[data-fc-missing-setting="<name>"]` per missing setting, named as above.
  - `ready`: when the patient is in HIV care, `[data-fc-testing]` with `data-in-care-since` (`YYYY-MM-DD`), `data-counted` and `data-due` (numbers); when not, `[data-fc-testing-off]` (the grey sentence) instead.
  - `table[data-fc-contacts]` with rows `tr[data-fc-contact]` in the order of K5, each with `data-relationship` (its id), `data-person` (the contact's id), `data-type` (the type's id), `data-side` (`A` or `B`, the contact's side), `data-label`, `data-age-value` (a number, or empty), `data-age-unit` (`years`, `months`, or empty), `data-age-estimated` (`true`, `false`), `data-dead` (`true`, `false`), `data-sex` (`M`, `F`, `O`, `U`), `data-patient` (`true`, `false`), `data-identifier` (or empty), `data-start` (`YYYY-MM-DD` or empty), and, when the patient is in HIV care, `data-counted` (`true`, `false`), and for a counted contact `data-status` (`notRegistered`, `neverTested`, `negative`, `inconclusive`, `positive`), `data-result-date` (`YYYY-MM-DD` or empty: the deciding result, or empty when the evidence is an enrolment or there is none), `data-in-care-since` (`YYYY-MM-DD` or empty), `data-due-from` (`YYYY-MM-DD` or empty), `data-due` (`true`, `false`). Each row holds `[data-fc-end-action]`. With no current row, `[data-fc-contacts-empty]` instead of the table.
  - `table[data-fc-ended]` with rows `tr[data-fc-ended-contact]`, the same attributes but the testing ones, and `data-end` (`YYYY-MM-DD`).
  - `[data-fc-others]` with `data-count`, when K2 leaves any out.
  - `[data-fc-add]`: the action, present only in `ready`.
- **The side panels** (not inside `[data-fc]`):
  - `[data-fc-add-form]` with `data-mode` `registered` or `notRegistered`, and `[data-fc-mode="registered"]`, `[data-fc-mode="notRegistered"]` to switch. Fields `[data-fc-field="<name>"]`: `search`, `relationship` (values `<type id>:A` or `<type id>:B`, the contact's side), `since`, `givenName`, `familyName`, `sex` (`F`, `M`, `O`, `U`), `birthMode` (`date`, `age`), `birthdate`, `ageYears`. Search results `[data-fc-result]` with `data-person` and `data-listed` (the label of a current relationship with that person, or empty); the chosen one has `data-selected="true"`; `[data-fc-search-short]` while fewer than two characters are typed. `[data-fc-estimated-birthdate]` with `data-value` (`YYYY-MM-DD`) under an age. `[data-fc-save]`, `[data-fc-cancel]`.
  - `[data-fc-end-form]` with `data-relationship`, field `endDate`, and `[data-fc-end-save]`.
  - In both: `[data-fc-field-error="<name>"]` with `data-reason` `required`, `future`, `beforeStart`, `invalidAge` or `alreadyListed` (the last on `relationship`); `[data-fc-save-failed]` when the backend refused.
- **The clinical folder.** Dates `YYYY-MM-DD`, date-times `YYYY-MM-DDTHH:MM`, on the clinic's calendar; nothing reads the clock inside.
  - `src/clinical/contacts.ts` exports the types `PersonIn` = `{ id: string; name: string; sex: 'M' | 'F' | 'O' | 'U' | null; birthdate: string | null; birthdateEstimated: boolean; dead: boolean; isPatient: boolean }` and `RelationshipIn` = `{ id: string; typeId: string; aIsToB: string; bIsToA: string; personA: PersonIn; personB: PersonIn; startDate: string | null; endDate: string | null }`; `listContacts({ patientId, relationships, relationshipTypes, today })` (`relationshipTypes` a list of type ids) returning `{ current: Contact[]; ended: Contact[]; others: string[] }` (`others`: the labels left out, K2) with `Contact` = `{ relationshipId: string; person: PersonIn; typeId: string; side: 'A' | 'B'; label: string; startDate: string | null; endDate: string | null }` (K1 to K5); and `contactRole(contact, { partnerTypes, parentChildType, siblingType })` returning `'partner' | 'child' | 'parent' | 'sibling' | 'other'` (R1).
  - `src/clinical/age.ts` exports `ageOn({ birthdate, estimated, on })` returning `null` or `{ value: number; unit: 'years' | 'months'; estimated: boolean }` (A1 to A3; it does not look at death: the screen shows "Died" from `dead`), and `birthdateFromAge(years, today)` returning the date or `null` when `years` is not a whole number from 0 to 120 (A4).
  - `src/clinical/testing.ts` exports `ELIGIBILITY`, one line per row of the table: `{ rule: 'X1', role: 'partner', patientUnder15: null, counted: true }`, `{ rule: 'X2', role: 'child', patientUnder15: null, counted: true }`, `{ rule: 'X3', role: 'parent', patientUnder15: true, counted: true }`, `{ rule: 'X3', role: 'parent', patientUnder15: false, counted: false }`, the same two for `sibling`, `{ rule: 'X4', role: 'other', patientUnder15: null, counted: false }` (`null` meaning any, `false` meaning 15 or more or unknown); `inHivCare(enrolments, today)` with `enrolments` `Array<{ dateEnrolled: string; dateCompleted: string | null }>` (the site's programme only) returning `null` or `{ since: string }` (I1); `countedForTesting({ role, patientAgeYears, current, dead })` (`patientAgeYears` a number or `null`) returning a boolean (X1 to X4); and `testingStatus({ isPatient, results, enrolments, today, retestIntervalMonths })` with `results` `Array<{ datetime: string; result: 'positive' | 'negative' | 'inconclusive' | null }>` and `enrolments` as above (the contact's), returning `{ status: 'notRegistered' | 'neverTested' | 'negative' | 'inconclusive' | 'positive'; resultDate: string | null; inCareSince: string | null; dueFrom: string | null; due: boolean }` (T1 to T6; `dueFrom` is today for not registered and never tested, `null` for positive).
  - `src/clinical/forms.ts` exports `relationshipOptions(types)` with `types` `Array<{ id: string; aIsToB: string; bIsToA: string }>`, returning `Array<{ value: string; label: string; typeId: string; side: 'A' | 'B' }>` with `value` `<id>:<side>` (F1), and `alreadyListed(current, { personId, typeId, side })` returning a boolean (F2).
  - `src/clinical/dates.ts` exports `addMonths(date, n)` (calendar months, clamped to the month's last day), `addDays(date, n)`, and `dateRefusal(date, { today, notBefore })` returning `null`, `'future'` or `'beforeStart'` (`notBefore` may be `null`; checked in that order; F4, F5, F6).

## Test set-up

The module's own `test-backend/` folder (amendment 1), named in `o4Check`: `set-up.mjs` and `site-settings.json`. The script reads `O4_BACKEND_URL`, `O4_BACKEND_USER` and `O4_BACKEND_PASSWORD`, works through the REST API, looks first and leaves alone what is there (a second `POST` of a concept fails with HTTP 500, as Labour Care found), and is safe to run twice:

- Adds the relationship type "Partner" / "Partner", id `5e3c8f1a-2b7d-4f60-9c1e-8a4d3b2f6c07`, description "Sexual partner (made up for the O4 test backend)".
- Adds CIEL 159427 "Result of HIV test" under its CIEL id, Coded, class Finding, answers 703, 1138, 664, with a SAME-AS mapping to CIEL 159427: the same entry `hiv-testing-services`'s set-up adds, so the two set-ups may run in either order.
- Adds no programme (it uses "HIV Care and Treatment", already there), and no person, patient, relationship, observation or enrolment.
- `site-settings.json` names `relationshipTypes` [Partner, Parent/Child, Sibling, Aunt/Uncle, Other] as in the concept table, `partnerRelationshipTypes` [Partner], `programUuid` HIV Care and Treatment, and the four concepts.
- Checks make their own made-up patients and persons ("Demo … (made up)" names), relationships, results (observations of 159427 on the contact, with no encounter, tried) and enrolments, and void them afterwards. A check that ends a relationship voids it afterwards too.

## What production would need

**Nothing the Docker test backend lacks, so nothing is mocked.** The module uses only the core REST API (relationships, persons, patients, programme enrolments, observations). What the test backend lacks are a relationship type for partners and one dictionary entry, which the test set-up adds as any site would.

A real site would need:

- **Who may see a contact's HIV status.** The demonstration shows it to every user who can open the chart (C8). Production would need: the HIV testing column and line shown only to users with a privilege for index testing (an HTS counsellor, the HIV clinician), with O3's display conditions or a check of the user's privileges in the page; and, since the REST API would still hand the contact's results to any user who may read observations, a backend that gives this page only what it needs (counted, due, the date) and not the result, or the contact's own consent to share it. Whether the result itself should appear in another person's chart at all is a decision for the site's policy, not for this module.
- **Its own partner relationship types** (Spouse, Partner, injecting partner), and its list of family types, in the settings.
- **The status the patient reports for a contact** not registered here (KenyaEMR's "baseline" status), so that a contact known positive elsewhere is not "due". CIEL 170166 "Contact HIV status" could hold it, saved on the patient; it was left out for size.
- **Screening for intimate partner violence before partner notification,** which WHO-2016-PN requires before assisted notification, and the notification approach and tracing outcomes KenyaEMR records. The page tells the clinician to "offer testing through the site's index testing service"; it does not do the service's work.
- **Registering a contact as a patient,** with O3's registration app (the relationships stay, tried), and a way from the row to it; and recording a contact's test, with `hiv-testing-services` on the contact's chart.
- **A clinic's list of contacts due for testing,** across all index patients: a backend report, not this page.

## Checks set aside

None. All 129 pure tests and all 23 browser tests of `checks/` ran against the built module and the Docker backend and passed (the first browser run had 2 red, both the module's fault: the negative-result line had lost its "·"; fixed in the module, no check touched).

## What it leaves out

- **The reported ("baseline") HIV status, living with the patient, the partner notification approach, intimate partner violence questions, contact tracing and its history,** all of which KenyaEMR records.
- **Phone numbers and addresses** of contacts; the person's attributes are neither saved nor shown.
- **Editing a relationship** (its type or start date) and **deleting** one; a wrong relationship is ended.
- **Cause of death and chronic diseases of relatives** (KenyaEMR's and AMPATH's family history).
- **Registering a contact as a patient** from this page.
- **Recording a test** for a contact from this page, and any list of contacts across patients.
- **Contacts of a patient not in HIV care** get no testing status, even if they would benefit from a test for another reason.

## What I do not know

- **Whether the counting rule is right** (C1 to C3): above all whether children of any age should be counted, whether 15 is the right age for counting parents and siblings, and whether the "Parent/Child" type can be taken as biological. **A physician should read C8 (what is shown about a contact's result, and to whom) first, then C1, C2 and C5.**
- **Whether a negative contact should be "due" again after 12 months** (C7) for every counted contact, or only for partners, or only while the patient is not virally suppressed.
- **Whether "in HIV care" should mean an open enrolment** (I1), or any positive test of the patient, or an enrolment ever.
- **What O3's other pages do with a person who is not a patient** (for example the patient banner's relationships). Not tried.
- **Relationships of more than 50 per patient,** read page after page: the paging was tried on the list, not by a module.
- **Time zones.** Start and end dates are saved as dates; a clinic far from the server's zone may read a different date. Not tried here.

## Notes for `docs/backend-friction.md`

- The backend accepts a relationship's end date in the future, a second identical relationship, a result dated in the future and a coded answer not on the question's list; it refuses a relationship to oneself with HTTP 500, not 400. The module guards or ignores each.
- `isPatient` is in a custom view but not in `v=full`; a patient's `display` inside a relationship starts with their identifier.
- A relationship type, once used, cannot be purged through REST, only retired, so trying one leaves it on the backend.
- The page makes one call for the relationships and then up to two per counted contact (results and enrolments) and one per contact who is a patient (identifier); a patient with many contacts makes many calls. "Due for a test" is worked out for one index patient at a time; a clinic's list would have to repeat this for every patient. This is logic the backend could own.

## Built: what the builder states

- **One backend assumption was false as written.** The relationships call with `preferredName:(display)` inside `personA`/`personB` is refused with HTTP 400 ("Unknown property 'preferredName' on class Patient") as soon as either person is a patient; it works only when both are persons. The data folder reads `display` there instead, and reads each contact who is a patient once from `/patient/<id>?v=custom:(uuid,identifiers:(identifier,preferred),person:(preferredName:(display)))`, which gives the name and the identifier together (the same number of calls as the spec's plan). For a person who is not a patient `display` is the plain name.
- **A relationship type with a fixed id can be made through REST** (the spec had it as not tried): the set-up does so and is safe to run twice.
- **Interface names are as the spec fixes them.** The patient's side panels read the patient's relationships from props handed by the page (the current contacts) and the types from the backend. `[data-fc-field="sex"]` and `[data-fc-field="birthMode"]` are radio groups (the container carries the attribute, each radio its `value`); `relationship` is a `<select>`; `search`, `givenName`, `familyName`, `ageYears` are text inputs; `since`, `birthdate`, `endDate` are date inputs. An age is typed in a text input so that "2.5" and "-1" can be entered and refused.
- **The Add form shows "required" under a missing relationship only in "Not registered";** in "Registered here" Save is simply off until a person is chosen and a relationship picked.
