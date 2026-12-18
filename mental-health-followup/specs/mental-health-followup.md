# Spec: Mental health follow-up

Demonstration. Its scenarios have not been approved by the project owner. Its checks are not proven by planted faults.

Written on 18 Dec 2026 for contract 1 with amendment 1. Nothing is built. A builder builds from it without waiting for approval; the project owner judges the running app afterwards.

## Purpose

A counsellor, psychologist or mhGAP-trained clinician following one patient in a mental health programme needs, at each contact, to see at a glance how the patient has done since the start of care: the score of a standard questionnaire at every session, how it has changed since the first one, the clinician's own rating of how ill the patient is and how much better or worse, what was planned, and when the patient is next due. Above all, they need to see at once if the patient said at the last session that they had thoughts of being better off dead or of hurting themselves.

This module is one page in the patient chart, "Mental health", that shows the patient's current episode of care (from a baseline assessment to its closure), and three actions in the chart's side panel: start an episode with a baseline assessment, record a follow-up session, and close the episode. The score is the PHQ-9 (Patient Health Questionnaire, nine items), worked out from its items by a pure rule, never typed. The clinician's rating is the Clinical Global Impression: severity (CGI-S) and improvement (CGI-I).

## What it is modelled on

MSF's LIME EMR for OpenMRS 3 (`MSF-OCG/LIME-EMR` on GitHub, read at commit `f1f32c8`, 18 Dec 2026): its mental health forms in `distro/configs/openmrs/initializer_config/ampathforms/` (`F29-MHPSS_Baseline_v2`, `F30-MHPSS_Follow-up_v2`, `F33-MHPSS_Closure_v2`, `F35-MH-PHQ-9_v2`), the "Mental Health" encounter type and appointment service in its configuration, and the "Mental Health" dashboard of `@madiro/esm-mental-health-app` 1.1.1-pre.164, which that repository's frontend assembly installs. It was read for what it gives the user; nothing was copied.

What it has: a baseline form (file information, referral, history, a current suicidal risk Yes/No and a risk of harming others, symptoms by group, the MHOS, CGI-S, PHQ-9 and GAD-7 scales with the last score of each carried over by hand, diagnosis, precipitating events, a clinical summary, up to three goals, interventions, homework, the next session date, referral); a follow-up form (session number, a missed session and its reason, evolution, diagnosis, medication, the same risk questions, new events, the same scales with CGI-I added, progress on each goal, interventions, the next session date, referral); a closure form (opening and closure dates, number of sessions, type of closure from a list, referral, the last scores copied in, goals' final status); and a stand-alone PHQ-9 form. The dashboard in the patient chart is, as installed, an empty placeholder that shows "Mental Health" and no data; the chart entry is shown only to users with the privilege "View Mental Health". Every score's band and every "last score" is a field the user fills in; nothing is worked out across sessions.

What O4's module keeps: the shape of an episode (baseline, follow-up sessions, closure), one depression scale (PHQ-9) at every session, CGI-S and CGI-I, a suicide risk question at every session, the plan and the next session, and a closure with its reason. What it adds: the total and its band worked out from the items; the score over time on one page, with the change since the baseline; the latest suicide risk said at the top of the page; the next session marked overdue. What it leaves out is under "What it leaves out" (the other scales, goals, diagnoses and events above all).

## Where it lives

- **An entry "Mental health" in the patient chart's left menu,** opening the page in the chart's main area: a piece in `patient-chart-dashboard-slot` made with `createDashboard`, path `mental-health`, shown for every patient. The Labour Care Guide's pattern. A site that wants it shown only to some users does so with O3's own display conditions on the entry (privileges), as LIME does; not tried here.
- **"Start an episode", "Record a session" and "Close the episode" open in the chart's own side panel** (O3's workspace), as the Labour Care Guide's amendment 2 does: a half-filled form survives moving around the chart, and the chart warns before it is thrown away.

## What the user sees and does

Mockups 1 to 8, drawn from [mockups/mockups.html](mockups/mockups.html). Every person, date, answer and score is made up and belongs to no one; "today" in them is 18 Dec 2026.

| Screen or state | Picture |
| --- | --- |
| 1. No episode | [mockups/1-no-episode.png](mockups/1-no-episode.png) |
| 2. An open episode, improving | [mockups/2-open-episode.png](mockups/2-open-episode.png) |
| 3. Suicide risk to review; next session overdue | [mockups/3-risk-overdue.png](mockups/3-risk-overdue.png) |
| 4. Recording a session: item 9 above "Not at all" | [mockups/4-record-session.png](mockups/4-record-session.png) |
| 5. Starting an episode: not finished, a date refused | [mockups/5-start-incomplete.png](mockups/5-start-incomplete.png) |
| 6. Closing the episode | [mockups/6-close-episode.png](mockups/6-close-episode.png) |
| 7. A closed episode, and an earlier one | [mockups/7-closed.png](mockups/7-closed.png) |
| 8. A setting is missing | [mockups/8-settings-missing.png](mockups/8-settings-missing.png) |

1. **Suicide risk to review** (red, mockup 3), at the very top when rule R2 says so: "Suicide risk to review. At the latest session (<date>): item 9 "<answer>"; suicide risk: <none | suicidal thoughts | suicidal behaviour>. Ask about it at every contact and follow the site's suicide risk protocol." A part not recorded at that session is left out of the sentence. The page alerts no one, sets no flag and offers no way to dismiss the notice.
2. **The episode line,** one of three (rules E1 to E6):
   - **No episode:** "No mental health follow-up recorded." (mockup 1)
   - **Open:** "Episode open since <baseline date> · <n> sessions · next session <date>", or "· no next session planned" (mockup 2). When the next session is overdue (rule N2), an amber line above it: "Next session overdue. It was planned for <date>; no session has been recorded since." (mockup 3). When it is today, "next session today".
   - **Closed:** "Episode closed <baseline date> to <closure date> · <reason> · <n> sessions" (mockup 7).
3. **Three figures** under the episode line, when the episode has a scored session: the latest PHQ-9 total with its band and date, and the baseline's ("Baseline <score> · <band>"); the change since the baseline in points and per cent, with "Response" or "Remission" when rule P5 says so ("—" with one scored session); the latest CGI-S and CGI-I with their words ("Not assessed" when none).
4. **PHQ-9 over time:** one line, one point per scored session of the episode, its value written above it, the dates below, the five bands marked on the right (mockups 2 and 7). Shown when the episode has at least one scored session.
5. **The plan:** the latest session's plan, with its date; nothing when it had none.
6. **Sessions,** every session of the episode, newest first: date and time, "Baseline" or "Follow-up", PHQ-9 total ("Not scored" when rule P2 gives none), band, item 9's answer (red when above "Not at all"), suicide risk (red for thoughts or behaviour), CGI-S, CGI-I ("—" when not recorded), next session.
7. **Earlier episodes** (mockup 7), when there are any: one line each, oldest last: from, to, number of sessions, first and last PHQ-9 total, reason closed.
8. **Start an episode** (mockup 5), offered when there is no episode or the latest is closed. The side panel, titled "Start an episode: baseline assessment":
   - *Date of session* (starts as today; not in the future; not before the patient's birth date; not before the latest closure).
   - *PHQ-9:* the nine items, each "Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"; the total and its band worked out once all nine are answered (rules P1 to P3), "Shown when all nine items are answered (<n> of 9)" until then. When item 9 is answered above "Not at all", a red notice at once, under the items (rule R1).
   - *Evidence of suicide risk:* None / Suicidal thoughts / Suicidal behaviour.
   - *CGI-S:* "Not assessed" or 1 to 7 with its words (rule G1).
   - *Plan* (free text, optional) and *Next session* (a date, optional; after the date of session).
   - Every question is required except CGI-S, the plan and the next session. Save is off while one is unanswered or a date is refused, and the panel says which.
9. **Record a session** (mockup 4), offered when the latest episode is open: the same panel, titled "Record a session", with *CGI-I* added after CGI-S ("Not assessed" or 1 to 7, "compared with the start of this episode"). Its date may not be before the latest session of the episode.
10. **Close the episode** (mockup 6), offered when the latest episode is open: the panel first repeats the episode's start, its number of sessions and its baseline and latest PHQ-9, CGI-S and CGI-I; then *Date of closure* (not in the future; not before the latest session of the episode), *Reason for closing* (from the site's list, required) and *Note* (free text, optional).
11. **A setting missing** (mockup 8): the Labour Care Guide's missing-settings page, reused: each missing setting by name; nothing read, nothing offered.
12. **A failed read or save** says so in one line, keeps a half-filled form as it was, and shows nothing it has not read back from the backend.

**Nothing on any screen is mocked:** everything it shows is read from the standard backend, and the page carries no mocked-data band. See "What production would need" for why.

## The clinical rules

**Not verified by the project owner.** See "Clinical choices made for the demonstration" for the sources and what was chosen where they leave room.

### PHQ-9 (`src/clinical/phq9.ts`)

| # | Rule |
| --- | --- |
| P1 | Each item scores 0 "Not at all", 1 "Several days", 2 "More than half the days", 3 "Nearly every day". |
| P2 | A session's total is the sum of its nine item scores when all nine are answered (0 to 27). Otherwise its saved total (`concepts.phq9Total`, which another form may have saved without items) if it has one. Otherwise it is **not scored**. When all nine items and a saved total are both present and differ, the sum of the items counts. |
| P3 | The band, from the table `PHQ9_BANDS`: 0–4 **None–minimal**, 5–9 **Mild**, 10–14 **Moderate**, 15–19 **Moderately severe**, 20–27 **Severe**. |
| P4 | **Change since baseline**, for an episode with at least two scored sessions: the latest score minus the baseline score (the episode's first scored session), in points; and, when the baseline score is above 0, in per cent of the baseline, rounded to the nearest whole number with halves away from zero, the sign kept. |
| P5 | Only when the baseline score is 10 or more and there are at least two scored sessions: **Remission** when the latest score is below 5; otherwise **Response** when the latest score is at most half the baseline score; otherwise nothing. |
| P6 | Item 9 is **positive** when it is answered 1, 2 or 3. |

### Clinical Global Impression (`src/clinical/cgi.ts`)

| # | Rule |
| --- | --- |
| G1 | CGI-S: 1 Normal, not at all ill; 2 Borderline mentally ill; 3 Mildly ill; 4 Moderately ill; 5 Markedly ill; 6 Severely ill; 7 Among the most extremely ill. "Not assessed" saves nothing. |
| G2 | CGI-I, compared with the patient's state at the start of the episode: 1 Very much improved; 2 Much improved; 3 Minimally improved; 4 No change; 5 Minimally worse; 6 Much worse; 7 Very much worse. "Not assessed" saves nothing. Not asked at the baseline. |
| G3 | The page shows the values it reads; a value outside 1 to 7 is shown as the number with no words. Nothing is worked out from either. |

### Suicide risk (`src/clinical/risk.ts`)

| # | Rule |
| --- | --- |
| R1 | **In the panel:** while item 9 is positive (P6), a red notice: "Item 9 is above "Not at all". Before the patient leaves, ask directly about thoughts, plans and acts of self-harm, and follow the site's suicide risk protocol. Record what you find below." It goes when item 9 is changed to "Not at all". It does not stop saving, and does not decide the answer to "Evidence of suicide risk", which is required at every session whatever item 9 says. |
| R2 | **On the page:** take the latest session of all the patient's sessions, of any episode, that answered item 9 or "Evidence of suicide risk". The red notice is shown when that session has item 9 positive, or evidence "Suicidal thoughts" or "Suicidal behaviour". Otherwise, or with no such session, it is not. |
| R3 | Nothing else: no alert, message, patient flag, referral or risk level. The notice cannot be dismissed; only a later session that answers item 9 "Not at all" and evidence "None" (or answers one of them that way and leaves the other unanswered) takes it away. |

### Episodes and the next session (`src/clinical/episodes.ts`)

| # | Rule |
| --- | --- |
| E1 | The patient's encounters of `encounterTypeUuid`, ordered by date and time. At the same date and time a closure counts as later than a session. |
| E2 | An encounter with an observation of `concepts.closureReason` is a **closure**. Any other is a **session**, whichever form saved it. |
| E3 | An episode begins with the first session after the previous closure (or the first session of all); that session is its **baseline**. It ends with the next closure, which belongs to it. |
| E4 | A closure with no session since the previous closure (or since the start) belongs to no episode and is not shown. |
| E5 | The **current episode** is the latest. It is **open** when it has no closure, **closed** when it has. With no session at all: **no episode**. |
| E6 | Earlier episodes are every episode but the current one. |
| N1 | For an open episode, the **next session** is the next-session date of its latest session; when that session has none, there is **no next session planned**. A closed episode has no next session. |
| N2 | With today handed in: **upcoming** when the next session is after today, **today** when it is today, **overdue** when it is before today. |

### Dates (`src/clinical/dates.ts`)

| # | Rule |
| --- | --- |
| D1 | The date of a session or a closure is refused, checked in this order: in the future (`future`); before the patient's birth date (`beforeBirth`); before a given earlier date (`beforeEarlier`): for a baseline, the latest closure's date; for a follow-up session or a closure, the date of the episode's latest session. The same date is accepted. |
| D2 | The next session is refused when it is on or before the date of the session (`notAfterSession`). |

Dates are `YYYY-MM-DD` on the clinic's calendar, date-times `YYYY-MM-DDTHH:MM`. "Today" is handed in; nothing inside reads the clock.

## Clinical choices made for the demonstration

Made by the spec's author so the builder need not stop for them. **Each is not verified by the project owner.** They were read from the publications' abstracts and the questionnaires as published, and from LIME's forms; not checked line by line against the full texts. That is the first thing a physician should check.

Sources:
- **[Kroenke-2001]** Kroenke K, Spitzer RL, Williams JBW. The PHQ-9: validity of a brief depression severity measure. J Gen Intern Med. 2001;16(9):606–613.
- **[Kroenke-2002]** Kroenke K, Spitzer RL. The PHQ-9: a new depression diagnostic and severity measure. Psychiatr Ann. 2002;32(9):509–515.
- **[Guy-1976]** Guy W. ECDEU Assessment Manual for Psychopharmacology. Rockville, MD: US Department of Health, Education, and Welfare; 1976. Clinical Global Impressions, pp. 218–222.
- **[mhGAP-IG]** WHO. mhGAP Intervention Guide for mental, neurological and substance use disorders in non-specialized health settings, version 2.0. Geneva: WHO; 2016. Module "Self-harm/suicide" (SUI).
- **[LIME]** MSF's LIME EMR forms, as read above.

| # | Choice | Source |
| --- | --- | --- |
| C1 | **PHQ-9 as the one severity score,** scored 0 to 3 per item and 0 to 27 in total. | Kroenke-2001. LIME uses the same items and scoring. |
| C2 | **The bands 0–4, 5–9, 10–14, 15–19, 20–27,** named None–minimal, Mild, Moderate, Moderately severe, Severe. | Kroenke-2001 (cut-offs 5, 10, 15, 20 for mild, moderate, moderately severe and severe). **LIME names the same bands differently** ("No depression", "Minimal symptoms", "Mild depression or chronic depression", "Major depression", "Severe depression"); this module keeps Kroenke's words. |
| C3 | **No total unless all nine items are answered;** no prorating of a missing item. | The module's own, to keep one rule. Some users prorate a total with one or two items missing; this module does not, and Save is off until all nine are answered. |
| C4 | **Response is a fall to at most half the baseline; remission is a score below 5;** both judged only when the baseline was 10 or more. | Kroenke-2002 (response as a 50% fall, remission as a score below 5). Requiring a baseline of 10 or more (Kroenke-2001's usual cut-off for major depression) is the module's own, so that a patient who started with mild symptoms is not called "in remission". |
| C5 | **CGI-S and CGI-I on Guy's 1 to 7 scales,** "Not assessed" saved as nothing. CGI-I compared with the start of the episode. | Guy-1976. Guy's CGI-I compares with admission to the study, which the module reads as the start of the episode. LIME scores "0 - Not assessed" and words CGI-S 2 as "Suspected mentally ill"; this module keeps Guy's "Borderline mentally ill" and does not save 0. |
| C6 | **On a positive item 9, the panel tells the clinician to ask directly and follow the site's protocol, and asks "Evidence of suicide risk" (None / thoughts / behaviour) at every session; the page keeps a red notice from the latest answers.** It does not alert anyone, refer, rate the risk or block saving. | mhGAP-IG's SUI module: ask about self-harm directly, assess, and follow the site's protocol; the PHQ-9's own instructions say a positive item 9 needs further assessment. LIME asks "Does the patient have a current suicidal risk?" Yes/No at every session. Not blocking, alerting or rating is the module's own: the clinician decides, and the site's protocol, not this page, says what follows. |
| C7 | **An episode runs from a baseline to a closure;** a new baseline starts a new one, and the change since the baseline is within one episode. | LIME's three forms (baseline, follow-up, closure). Working it out from the encounters, not from a programme enrolment, is the module's own (see "What production would need"). |
| C8 | **A next session in the past with no session since is "overdue",** the day after it; no grace period, no count of missed sessions. | The module's own. LIME records a missed session in the follow-up form; this module leaves that out. |
| C10 | **The page's CGI figure is the latest recorded value of each rating,** from whichever session recorded it, not only the latest session's. Rating ties and tie-breaks: sessions at the same minute keep the backend's order; a closure at the same minute is later (E1). `cgiWords` accepts the kind as `severity`/`improvement` or `cgiS`/`cgiI` (any case). | The builder's, where the spec left room. Not verified by the project owner. |
| C9 | **The reasons for closing** offered on the test backend: Completed, Transferred out, Lost to followup, Refusal of treatment by patient, Died, Other (a site's list). | A short version of LIME's types of closure (end of care, referred, moved, lost to follow-up, cannot access, deceased), in CIEL's words. |

## What is read and what is saved

All through the OpenMRS REST API, by files in `src/data/` only.

**Read,** when the page opens and after each save:

- `GET /encounter?patient=<id>&encounterType=<encounterTypeUuid>&v=custom:(uuid,encounterDatetime,obs:(uuid,concept:(uuid),value,obsDatetime))`: every session and closure with its observations. Voided ones are not returned (tried).
- `GET /concept/<id>?v=custom:(uuid,display)` for each id in `closureReasons`, for the names in the list; the names of saved answers come with the observations.
- The patient's birth date from the patient the chart hands the page; the session's location and provider from the framework's session.

The data folder hands the clinical functions each encounter as plain values: its id, date and time, each item's score (0 to 3, or none), the saved total, the evidence of suicide risk, CGI-S, CGI-I, the plan, the next session, the closure reason and note. An answer to an item that is not one of the four answers is treated as unanswered.

**Saved:**

- **"Save" in Start an episode and Record a session:** one encounter of `encounterTypeUuid`, `encounterDatetime` the date of session (the current time if the date is today, 12:00 on the clinic's clock otherwise), location the session's location, the logged-in user's provider under `encounterRoleUuid`, no visit, no form. Its observations, each with `obsDatetime` equal to the encounter's:
  - each of `concepts.phq9Items` (nine): `concepts.notAtAll`, `concepts.severalDays`, `concepts.moreThanHalfTheDays` or `concepts.nearlyEveryDay`;
  - `concepts.phq9Total`: the total (P2), a whole number 0 to 27;
  - `concepts.suicideRiskEvidence`: `concepts.noSuicideRisk`, `concepts.suicidalThoughts` or `concepts.suicidalBehaviour`;
  - `concepts.cgiSeverity`: 1 to 7, only when assessed;
  - `concepts.cgiImprovement`: 1 to 7, only in Record a session and only when assessed;
  - `concepts.plan`: the text, only when given;
  - `concepts.nextSession`: the date, only when given.
- **"Close the episode":** one encounter of the same type and the same fields, with `concepts.closureReason` (the chosen answer) and, when given, `concepts.closureNote` (the text). No score.
- Nothing else is written: no programme enrolment, no appointment, no visit, no flag. An observation is never changed or voided.

### Settings

O3's settings system, under `@o4-modules/mental-health-followup`. Labour Care's shape. A site that has not set one marked "required" sees the missing-settings page with its name.

| Setting | What | Default |
| --- | --- | --- |
| `encounterTypeUuid` | The encounter type of a session and a closure | none; required |
| `encounterRoleUuid` | The role of the person recording | `a0b03050-c99b-11e0-9572-0800200c9a66`, the role "Unknown" every OpenMRS ships with |
| `closureReasons` | The answers offered for the reason for closing, a list of concept ids | none; required, at least one |
| `concepts.phq9Items` | The nine PHQ-9 item questions, in the questionnaire's order | none; required, exactly nine |
| `concepts.<name>` | One for each other concept below | none; required |

### The concept for every setting

Searched on 18 Dec 2026 in this order: the Docker test backend's dictionary (by CIEL id, and its encounter types and forms); CIEL on Open Concept Lab (`GET /orgs/CIEL/sources/CIEL/concepts/?q=<words>&limit=20`, candidates read with their answers and set members); Open Concept Lab across every source, for what CIEL lacks. "CIEL n": its id in an OpenMRS dictionary is n padded with "A"s to 36 characters.

| Setting | Uses | In the test backend? | Searched with; turned down |
| --- | --- | --- | --- |
| `encounterTypeUuid` | "Mental Health Assessment", `36db5123-0ad5-41c0-9037-625b46e0ceef` | **Yes**, with the reference application's "Mental Health Assessment Form" (PHQ-2 then PHQ-9, total, notes) on it | `GET /encountertype`. Encounter types are a site's metadata; CIEL has none |
| `concepts.phq9Items` | CIEL 167006, 167007, 167068, 167069, 167070, 167071, 167072, 167073, 167074, the members of CIEL 168589 "Patient health questionnaire-9 set", each Coded | Yes, each with the four answers below | "PHQ-9", "patient health questionnaire", "little interest or pleasure" |
| `concepts.notAtAll` | CIEL 160215 "Not at all" | Yes | answer of the items |
| `concepts.severalDays` | CIEL 167000 "Several days" | Yes | answer of the items |
| `concepts.moreThanHalfTheDays` | CIEL 167001 "More than half the days" | Yes | answer of the items |
| `concepts.nearlyEveryDay` | CIEL 167002 "Nearly every day" | Yes | answer of the items |
| `concepts.phq9Total` | CIEL 165137 "Patient health questionnaire nine item score", Numeric 0–27, no decimals | Yes, with that range | "PHQ-9". 168196 is the version for teenagers |
| `concepts.cgiSeverity` | CIEL 163222 "Clinical Global Impressions Severity Score", Numeric 0–7, no decimals | **No**: the set-up adds it | "clinical global impression". The coded set 167800 (Normal, Borderline ill … Extremely ill) turned down: a number keeps the scale's order and matches CIEL's scale set 163221 |
| `concepts.cgiImprovement` | CIEL 163223 "Clinical Global Impressions Improvement Score", Numeric 0–7, no decimals | **No**: the set-up adds it | as above |
| `concepts.suicideRiskEvidence` | CIEL 167839 "Evidence for suicide risk", Coded: 112412, 125562, 1107 | **No** (its answers yes): the set-up adds it | "suicide risk", "suicidal ideation", "suicidal thoughts", "self harm", "suicide risk assessment". CIEL 165529 "History of suicidal thoughts" turned down: history, not now; 166676 "Behavioral risk assessment outcome" (high/low) turned down: it rates the risk, which this module does not. Across Open Concept Lab: MSF's own "Does the patient have a current suicidal risk?" (Yes/No, the one LIME uses) is not in a standard dictionary |
| `concepts.noSuicideRisk` | CIEL 1107 "None" | Yes | answer of 167839 |
| `concepts.suicidalThoughts` | CIEL 125562 "Suicidal thoughts" | Yes | answer of 167839 |
| `concepts.suicidalBehaviour` | CIEL 112412 "Suicidal behavior" | Yes | answer of 167839 |
| `concepts.plan` | CIEL 163104 "Treatment plan (text)", Text | **No**: the set-up adds it | "plan of care", "treatment plan". 165095 "General patient note" (in the test backend, the reference form's "Clinician Notes") turned down: a note is not a plan; 162749 "Clinical management plan comment" not in the test backend either and less plain |
| `concepts.nextSession` | CIEL 5096 "Return visit date", Date | Yes | "return visit date" |
| `concepts.closureReason` | CIEL 161555 "Reason for discontinuation of program", Coded | **No**: the set-up adds it, with the answers below | "reason for exiting care", "reason for discharge", "discharge outcome", "lost to follow up". 160433 "Patient outcome status" turned down: its answers are about inpatients (discharged, ran away, critical condition). Across Open Concept Lab, "type of closure": nothing standard |
| `closureReasons` | CIEL 1267 "Completed", 159492 "Transferred out", 5240 "Lost to followup", 127750 "Refusal of treatment by patient", 160034 "Died", 5622 "Other" | 1267, 127750, 5622 yes; **159492, 5240, 160034 no**: the set-up adds them | CIEL's answers of 161555 are 1067, 5622, 160034, 159492, 819; 1267, 5240 and 127750 are added as answers by the set-up, and 1067 "Unknown" and 819 "Cannot afford treatment" left out |
| `concepts.closureNote` | CIEL 161011 "Free text comment", Text | Yes | "comment" |

**Also found, not used:** CIEL has the PHQ-2 score (170436), the PHQ-9 for teenagers (168196), the CGI efficacy score (163224), and "Mental health crisis plan" (163321); the test backend's "Mental Health Assessment Form" also uses CIEL 160753 "Date of event" and 165095 "General patient note".

**Not found:** a CIEL question "current suicide risk" answered Yes or No (CIEL 167839, used, asks for the evidence instead); a CIEL question for the type of closure of an episode of psychological care (CIEL 161555, used, is about leaving a programme).

## Backend assumptions, tried

On 18 Dec 2026, on the foundation's pre-filled Docker test backend (OpenMRS reference application 3.8.0), with two short scripts through the REST API, on two made-up patients, both voided afterwards with every encounter they had. A made-up numeric concept made to try ranges could not be purged (HTTP 500: its voided observations still point at it) and was retired instead; it stays, retired, on that one backend.

| Assumption | Result |
| --- | --- |
| The test backend has an encounter type for mental health. | **Tried and true:** "Mental Health Assessment", `36db5123-0ad5-41c0-9037-625b46e0ceef`, with the reference application's PHQ form on it. |
| The PHQ-9 items, their answers, the total and the return visit date are in the test backend. | **Tried and true** (table above). CGI-S, CGI-I, 167839, 163104 and 161555 are not. |
| An encounter can be saved with no visit, a location, a provider under the role "Unknown", and the nine coded items, the total and a date observation in one `POST`. | **Tried and true.** |
| The backend refuses a PHQ-9 total outside 0 to 27, or with a decimal. | **Tried and true:** 28, −1 and 12.5 each HTTP 400 "Invalid Submission". The module never sends one. |
| A numeric concept made through REST with a fixed id keeps an absolute range, and the backend refuses a value outside it. | **Tried and true** on a made-up concept with 0 to 7 (8 refused with HTTP 400; 0 and 7 accepted). A second `POST` of the same concept fails with HTTP 500, as Labour Care found, so the set-up looks first. |
| The backend refuses an encounter dated in the future. | **Tried and true** (HTTP 400). |
| The backend refuses an encounter dated before the patient's birth. | **Tried and false: it accepts it.** The module refuses it (D1). |
| A coded answer not on the question's list is refused (CIEL 1065 "Yes" for item 9). | **Tried and false: accepted.** The module reads an item only as one of the four answers; any other is treated as unanswered (so the session may be "not scored"). |
| An observation whose concept is not a question with a datatype (CIEL 1065 as a question) is refused. | **Tried and true** (HTTP 400). |
| An encounter saved with the reference application's PHQ form named is listed with the others of the type. | **Tried and true.** The module counts it as a session (E2). |
| A date observation reads back as a date only. | **Tried and true** for 5096 (`2026-12-04`). |
| A numeric observation reads back as a number; a coded one as its concept. | **Tried and true.** |
| Encounters of a type for a patient are listed with their observations in one call, oldest first. | **Tried and true.** The data folder sorts; it does not rely on the order. |
| A voided encounter is not listed. | **Tried and true.** |
| An observation can be added later to an existing encounter, with its own `obsDatetime`. | **Tried and true.** The module does not do this; noted for a later version. |
| The logged-in user has a provider. | **Tried and true** for the test backend's admin. A user with none: not tried; the module then saves the encounter with no provider. |
| Coded concepts and their answers can be made through REST with fixed ids and SAME-AS mappings. | **Not tried here:** tried and true for the HIV care panel's set-up on the same backend image. |
| The chart's side panel and left-menu entry work for this module. | **Not tried here;** tried for the Labour Care Guide (its slice and amendment 2) the same way. |
| O3's display conditions can hide the chart entry from users without a privilege. | **Not tried:** the module does not rely on it; LIME's configuration does it this way. |

## Rules (the module's own)

1. Clinical logic is pure functions in `src/clinical/`: rules P1 to P6, G1 to G3, R1 to R3, E1 to E6, N1, N2, D1 and D2. The PHQ-9 bands and the CGI words are tables in the code, each line naming its rule.
2. Only `src/data/` calls the backend.
3. No executed strings. Every text through translations. Synthetic data only: no check, mockup or test writes anything that reads as a real person's mental health record.
4. The module never changes or voids an observation, never hides the suicide risk notice by any means but a later session's answers, and never decides a risk level.

## Scenarios

"The patient" is a made-up patient each check makes, born 15 Mar 1990. "Today" is 18 Dec 2026 unless the check says otherwise. Sessions and closures are added through the REST API before the page is opened unless the scenario records them; "items a,b,…" gives the nine item scores in order.

1. **The entry is there.** On any patient's chart the left menu holds "Mental health"; choosing it opens the page at `.../chart/mental-health`.
2. **No episode.** For a patient with no encounter of the type, the page reads "No mental health follow-up recorded", says no session is recorded, offers "Start an episode" and neither "Record a session" nor "Close the episode"; no suicide risk notice.
3. **Starting an episode.** Start an episode today with items 2,2,2,2,1,2,2,1,0, evidence "None", CGI-S 4, plan "Weekly sessions" (made up), next session 1 Jan 2027: the panel shows the total 14, "Moderate", and no CGI-I field. After Save the backend holds one encounter of the type dated today with exactly these observations: the nine items as 167001, 167001, 167001, 167001, 167000, 167001, 167001, 167000, 160215; 165137 = 14; 167839 = 1107; 163222 = 4; 163104 the text; 5096 = 2027-01-01. The page reads "Episode open since 18 Dec 2026 · 1 session · next session 1 Jan 2027", the change since baseline "—", and lists one "Baseline" session.
4. **No total until all nine are answered.** With eight items answered, the panel says "Shown when all nine items are answered (8 of 9)", Save is off and the unanswered item is named; answering it shows the total and turns Save on (with the other required questions answered).
5. **Item 9 in the panel.** Answering item 9 "Several days" shows the red notice at once; changing it to "Not at all" removes it. Either way "Evidence of suicide risk" left unanswered keeps Save off and is named; with item 9 "Several days" and evidence "None", Save is on and the session saves.
6. **The suicide risk notice on the page.** Sessions on 20 Nov 2026 (item 9 "Several days", evidence "Suicidal thoughts") and 4 Dec 2026 (item 9 "Not at all", evidence "None"): no notice. Add a session on 11 Dec 2026 with item 9 "Not at all" and evidence "Suicidal thoughts": the notice names 11 Dec 2026 and suicidal thoughts. Add instead one on 11 Dec 2026 with item 9 "Several days" and evidence "None": the notice names item 9. A later session saved by the reference form with all nine items, item 9 "Not at all", and no evidence answer: no notice.
7. **A follow-up session and the change.** Baseline on 20 Nov 2026 with total 16 (items 2,2,2,2,1,2,2,1,2); Record a session on 4 Dec 2026 with items 1,1,1,1,1,1,1,2,0 (9), evidence "None", CGI-S 3, CGI-I 2: after Save the backend holds 163223 = 2 on the new encounter; the page lists two sessions newest first ("Follow-up", then "Baseline"), and reads "−7 (−44%)" with neither "Response" nor "Remission".
8. **Response and remission.** Baseline 16, latest 8: "−8 (−50%)" and "Response". Baseline 16, latest 4: "Remission". Baseline 9, latest 2: "−7 (−78%)" and neither.
9. **Not assessed saves nothing.** A session with CGI-S and CGI-I "Not assessed" and no plan or next session: the backend holds no 163222, 163223, 163104 or 5096 observation for it; the page shows "Not assessed" for the ratings and "no next session planned".
10. **The next session.** An open episode whose latest session planned the next for 15 Dec 2026: on 18 Dec 2026 the amber "Next session overdue" names 15 Dec 2026; with "today" 15 Dec 2026 the line reads "next session today" and nothing is overdue; with "today" 14 Dec 2026 it is upcoming.
11. **Dates refused as typed.** In Start an episode: the date tomorrow, and the day before the birth date, are each refused with the reason and Save is off; the birth date itself is accepted. In Record a session, for an episode whose latest session is 11 Dec 2026: 10 Dec 2026 is refused, 11 Dec 2026 accepted. A next session on the date of session is refused, the day after accepted. In Close the episode: a date before 11 Dec 2026 is refused.
12. **Closing the episode.** Close an open episode today with reason "Completed" and a made-up note: the backend holds a new encounter of the type with 161555 = 1267 and 161011 the text, and no PHQ-9 or CGI observation. The page reads "Episode closed <baseline date> to 18 Dec 2026 · Completed · <n> sessions", offers "Start an episode" and neither "Record a session" nor "Close the episode", and shows no next session.
13. **A new episode after a closure.** Sessions on 3 Feb 2025 (total 14) and 14 Apr 2025 (total 6), closed on 14 Apr 2025 with "Completed"; then Start an episode today with total 12: the page shows the open episode since 18 Dec 2026 with one session and baseline 12 (not 14), and "Earlier episodes" lists 3 Feb 2025 to 14 Apr 2025, 2 sessions, 14 → 6, Completed. In Start an episode a date of 13 Apr 2025 is refused.
14. **A session from the reference form counts.** An encounter saved with the test backend's "Mental Health Assessment Form" named, with the nine items and a total and nothing else, is the baseline of a new episode: its total and band are shown, the ratings read "Not assessed", and suicide risk "—".
15. **Only a saved total.** A session with 165137 = 11 and no item: PHQ-9 11, "Moderate", item 9 "—". A session with no item and no total: "Not scored", left out of the chart and of the change.
16. **A setting is missing.** On a site without `concepts.cgiSeverity`, on one with `closureReasons` empty, and on one with eight `concepts.phq9Items`, the page names that setting and offers no action and no list.
17. **A failed save loses nothing.** With the backend made to refuse, Save leaves the side panel open with its values and says the session was not saved; the page is unchanged.
18. **The side panel keeps a half-filled session.** With the date and five items answered, "Vitals & Biometrics" opened and "Mental health" opened again, the panel still holds them; "Cancel" raises O3's warning before they are thrown away.

### Check plan

| Scenarios | Kind |
| --- | --- |
| P1 to P6 (the band edges 4/5, 9/10, 14/15, 19/20; the per cent rounding; 8's three cases), G1 to G3, R2 and R3 (6's cases), E1 to E6 (13; a closure at the same time as a session; a closure with no session), N1, N2 (10's edges), D1 and D2 (11's edges) | Tests of the pure functions of `src/clinical/`. No browser, no backend. |
| 1 to 18 | Browser scenarios against the Docker backend, reading the backend afterwards where they say what is saved. 10 as a browser scenario only where "today" can be set; otherwise by the pure tests. |

## The interface a checks session needs

Fixed by this spec. A builder that must change a name says so in a section "Built: what the builder states" at the end of this file.

- **Module:** folder `mental-health-followup`, package `@o4-modules/mental-health-followup`, `"o4Contract": 1`, `"o4Check": { "setUp": "test-backend/set-up.mjs", "siteSettings": "test-backend/site-settings.json" }`.
- **Pieces** (`src/routes.json`, `extensions`): `mental-health-followup-chart-entry` in `patient-chart-dashboard-slot`, made with `createDashboard`, link text "Mental health", `"meta": { "slot": "patient-chart-mental-health-followup-dashboard-slot", "path": "mental-health" }`; `mental-health-followup-page` in `patient-chart-mental-health-followup-dashboard-slot`. Two workspaces in the chart's group `patient-chart`, `mental-health-followup-session` (Start an episode and Record a session, told which by its props) and `mental-health-followup-close`, opened with the framework's public `launchWorkspace2`.
- **Address:** `/openmrs/spa/patient/<patient's id>/chart/mental-health`.
- **Settings:** under `@o4-modules/mental-health-followup`: `encounterTypeUuid`, `encounterRoleUuid`, `closureReasons`, `concepts.phq9Items`, `concepts.notAtAll`, `concepts.severalDays`, `concepts.moreThanHalfTheDays`, `concepts.nearlyEveryDay`, `concepts.phq9Total`, `concepts.cgiSeverity`, `concepts.cgiImprovement`, `concepts.suicideRiskEvidence`, `concepts.noSuicideRisk`, `concepts.suicidalThoughts`, `concepts.suicidalBehaviour`, `concepts.plan`, `concepts.nextSession`, `concepts.closureReason`, `concepts.closureNote`. Missing means an empty `encounterTypeUuid` or `concepts.*`, an empty `closureReasons`, or `concepts.phq9Items` not of nine.
- **On the page.** Everything inside `[data-mhf]`, whose `data-state` is `loading`, `settings-missing`, `failed` or `ready`.
  - `settings-missing`: one `[data-mhf-missing-setting="<name>"]` per missing setting, named as above.
  - `ready`: `[data-mhf-episode]` with `data-episode` `none`, `open` or `closed`, and where they apply `data-start` (the baseline's date), `data-end` (the closure's date), `data-sessions` (a number), `data-closure-reason` (the concept id), `data-next` (`YYYY-MM-DD` or empty) and `data-next-due` (`none`, `upcoming`, `today`, `overdue`).
  - `[data-mhf-risk]` when R2 shows the notice, with `data-date`, `data-item9` (0 to 3 or empty) and `data-evidence` (`none`, `thoughts`, `behaviour` or empty). `[data-mhf-overdue]` when the next session is overdue.
  - `[data-mhf-scores]` when the episode has a scored session, with `data-latest`, `data-latest-band` and `data-baseline` (numbers; band one of `minimal`, `mild`, `moderate`, `moderatelySevere`, `severe`), `data-change-points` and `data-change-percent` (empty when P4 gives none), `data-outcome` (`response`, `remission` or empty), `data-cgi-s` and `data-cgi-i` (1 to 7 or empty).
  - `[data-mhf-chart]` with one `[data-mhf-point]` per scored session, `data-date` and `data-score`.
  - `[data-mhf-plan]` with `data-date`, when the latest session has a plan.
  - `table[data-mhf-sessions]` with rows `tr[data-mhf-session]`, newest first, each with `data-datetime` (`YYYY-MM-DDTHH:MM`), `data-kind` (`baseline`, `followUp`), `data-score` (empty when not scored), `data-band`, `data-item9`, `data-evidence`, `data-cgi-s`, `data-cgi-i`, `data-next` (each empty when not recorded). With none, `[data-mhf-sessions-empty]` instead.
  - `table[data-mhf-earlier]` with rows `tr[data-mhf-earlier-episode]`, newest first, each with `data-start`, `data-end`, `data-sessions`, `data-first-score`, `data-last-score`, `data-closure-reason`.
  - `[data-mhf-start]`, `[data-mhf-record]`, `[data-mhf-close]`: the three actions, each present only when offered.
- **The side panels** (not inside `[data-mhf]`):
  - `[data-mhf-session-form]` with `data-kind` `baseline` or `followUp`, and `[data-mhf-field="<name>"]` for `date`, `item1` to `item9` (values `0`, `1`, `2`, `3`), `evidence` (`none`, `thoughts`, `behaviour`), `cgiS` and `cgiI` (`notAssessed`, `1` to `7`; `cgiI` absent at a baseline), `plan`, `nextSession`. `[data-mhf-total]` with `data-value` (empty until all nine) and `data-band`; `[data-mhf-item9-notice]` while item 9 is positive. `[data-mhf-save]`, `[data-mhf-cancel]`.
  - `[data-mhf-close-form]` with fields `date`, `reason` (concept ids), `note`, and `[data-mhf-close-save]`.
  - In both: `[data-mhf-field-error="<name>"]` with `data-reason` `future`, `beforeBirth`, `beforeEarlier`, `notAfterSession` or `required`; `[data-mhf-save-failed]` when the backend refused.
- **The clinical folder.** Dates `YYYY-MM-DD`, date-times `YYYY-MM-DDTHH:MM`, on the clinic's calendar; nothing reads the clock inside. An item score is `0 | 1 | 2 | 3 | null`.
  - `src/clinical/phq9.ts` exports `PHQ9_BANDS`, one line per band: `{ rule: 'P3', min: 0, max: 4, band: 'minimal' }` and so on; `phq9Total(items)` (nine scores; the sum, or `null` unless all nine are given); `sessionScore({ items, savedTotal })` (P2); `phq9Band(score)`; `itemNinePositive(score)` (P6); and `changeSinceBaseline({ baseline, latest, scoredSessions })` returning `null` or `{ points: number; percent: number | null; outcome: 'response' | 'remission' | null }` (P4, P5).
  - `src/clinical/cgi.ts` exports `CGI_SEVERITY_WORDS` and `CGI_IMPROVEMENT_WORDS` (one line per value, 1 to 7) and `cgiWords(kind, value)` returning the words or `null` (G3).
  - `src/clinical/risk.ts` exports `suicideRiskNotice(sessions)`, given every session as `{ datetime: string; item9: 0 | 1 | 2 | 3 | null; evidence: 'none' | 'thoughts' | 'behaviour' | null }`, returning `null` or `{ date: string; item9: 0 | 1 | 2 | 3 | null; evidence: 'none' | 'thoughts' | 'behaviour' | null }` (R2).
  - `src/clinical/episodes.ts` exports `mentalHealthEpisodes({ encounters, today })`, where `encounters` is `Array<{ id: string; datetime: string; items: Array<0 | 1 | 2 | 3 | null>; savedTotal: number | null; evidence: 'none' | 'thoughts' | 'behaviour' | null; cgiS: number | null; cgiI: number | null; plan: string | null; nextSession: string | null; closureReason: string | null }>`, returning `{ current: Episode | null; earlier: Episode[] }` with `Episode` `{ state: 'open' | 'closed'; start: string; end: string | null; closureReason: string | null; sessions: Array<{ id: string; datetime: string; kind: 'baseline' | 'followUp'; score: number | null }> (newest first); baselineScore: number | null; latestScore: number | null; latestScoreDate: string | null; next: { date: string | null; due: 'none' | 'upcoming' | 'today' | 'overdue' } }` (E1 to E6, N1, N2; a closed episode's `next` is `{ date: null, due: 'none' }`).
  - `src/clinical/dates.ts` exports `dateRefusal(date, { today, birthDate, notBefore })` returning `null`, `'future'`, `'beforeBirth'` or `'beforeEarlier'` (D1; `notBefore` may be `null`), and `nextSessionRefusal(next, sessionDate)` returning `null` or `'notAfterSession'` (D2).

## Test set-up

The module's own `test-backend/` folder (amendment 1), named in `o4Check`: `set-up.mjs` and `site-settings.json`. The script reads `O4_BACKEND_URL`, `O4_BACKEND_USER` and `O4_BACKEND_PASSWORD`, works through the REST API, looks first and leaves alone what is there (a second `POST` of a concept fails with HTTP 500, tried), and is safe to run twice:

- Adds under their CIEL ids, with CIEL's name, datatype and class and a SAME-AS mapping to the CIEL number: 163222 and 163223 (Numeric, Finding, absolute range 0 to 7, no decimals); 167839 (Coded, Question, answers 112412, 125562, 1107); 163104 (Text, Question); 159492 "Transferred out", 5240 "Lost to followup" and 160034 "Died" (Misc, N/A, used here only as answers); 161555 (Coded, Misc, answers 1267, 159492, 5240, 127750, 160034, 5622).
- Adds no encounter type (it uses "Mental Health Assessment", already there), no programme, patient, encounter or observation.
- `site-settings.json` names every setting with those ids and `closureReasons` [1267, 159492, 5240, 127750, 160034, 5622].
- Checks make their own patients, sessions and closures (encounters of the type, with observations) at the test backend's "Outpatient Clinic", and void them afterwards. Every free text a check writes is plainly made up ("Made-up plan").

## What production would need

**Nothing the Docker test backend lacks, so nothing is mocked.** The module uses only the core REST API (encounters, observations, concepts). The test backend has an encounter type for mental health, the PHQ-9 concepts and the next-visit date; what it lacks are dictionary entries, which the test set-up adds as any site would import them.

A real site would need:

- **The dictionary entries:** the eight CIEL concepts the set-up adds (a site with CIEL has them, except the answers 1267, 5240 and 127750 on 161555, which it would add or replace with its own list), and its own encounter type for mental health sessions if it has no "Mental Health Assessment".
- **Who may see it.** Mental health notes are among the most sensitive in a record. LIME shows its chart entry only to users with "View Mental Health"; a site would do the same with O3's display conditions on this module's entry, and with privileges on the encounter type ("View" and "Edit" privileges on the encounter type, as LIME's encounter type has) so the REST API also refuses other users. Neither was tried here.
- **The next session as an appointment.** LIME books the next session in the appointments module ("Mental Health" service). The test backend has the appointments module (2.1.0) but no mental health service. A later version would book through `POST /appointment` as well as, or instead of, saving 5096, and read missed appointments from it.
- **A caseload list** (patients with a session overdue, patients whose latest session showed suicide risk, open episodes by clinician). It needs every patient's encounters at once; a backend report (the reporting module is installed) would do it, not this page.
- **A programme enrolment for the episode,** if a site counts mental health care as a programme (start and end dates, outcome): then the episode could be read from the enrolment rather than worked out from encounters (E3). The test backend has no mental health programme.
- **The site's suicide risk protocol and who to call,** which the notice refers to but does not name. A site might want its own words in a setting.

## Checks set aside

None so far.

## Built: what the builder states

- No name of the interface was changed.
- `Episode.earlier` is newest first; `cgiWords(kind, value)` takes `'severity'` or `'improvement'` (and `cgiS`, `cgiI`).
- The backend answers at most 100 encounters at a time ("absolute limit"); the data folder reads page after page.
- Screens: `docs/screens/` holds one picture of each state (mockups 1 to 8), taken at device scale 2 on the built site against the Docker backend with made-up patients, the clock fixed at 18 Dec 2026.
- Run by the builder: the module's own tests (`npx vitest run src`, 14), `lint:module`, the build, the screenshots, and the checks: 122 of 122 pure tests and 28 of 28 browser tests pass against the Docker backend. The first browser run had 27 of 28: scenario 4 expects each unanswered PHQ-9 item named by `[data-mhf-field-error="itemN"]`, which the panel lacked; it was fixed in the module, not in the check.

## What it leaves out

- **The other scales LIME uses:** GAD-7 (anxiety), MHOS (adult and child versions), and a PHQ-9 for adolescents. Each would be another table like `PHQ9_BANDS` and another section of the form.
- **Goals and their progress, interventions and homework, symptoms by group, precipitating events, diagnosis, medication, referral, file information** (type of intervention and consultation, location, number in a family consultation, referral source).
- **Risk of harming others,** which LIME asks next to suicide risk.
- **A missed session** and its reason, and the count of missed sessions; a session not held is simply not recorded, and the next session shows as overdue.
- **Editing or voiding a saved session.** A wrong session stays; a correction is a new session.
- **Reopening a closed episode.** A new baseline starts a new episode.
- **Children and adolescents:** the PHQ-9's bands are for adults; the page does not change by age.
- **A visit.** Sessions are saved outside any visit, so they do not appear in O3's visit list.
- **Group sessions,** and one session recorded for several patients.

## What I do not know

- **Whether the bands, response and remission are read right** (C2, C4). They come from the papers' abstracts and the questionnaire as published, not a reading of the full texts. **A physician should look at C6 (what the page does on a positive item 9) first, then C4 and C5.**
- **Whether "Evidence for suicide risk" (CIEL 167839) is the right question** for a clinician's judgment after a positive item 9, or whether a site wants LIME's plain Yes/No, or a risk level.
- **Whether the CGI-I should compare with the start of the episode or with the previous session.** Guy's scale compares with the start of treatment; some services use the previous visit.
- **Whether O3's own PHQ form should be offered next to this panel.** The page counts its encounters (scenario 14); a site with both may see sessions with no suicide risk answer.
- **What O3 does with an encounter outside a visit** on its other pages. Not tried.
- **A user with no provider record.** Not tried; the encounter would be saved with no provider.
- **Time zones.** A past date is saved at 12:00 on the clinic's clock; a clinic far from the server's zone may read a different date. Not tried here.

## Notes for `docs/backend-friction.md`

- The backend accepts an encounter dated before the patient's birth, and a coded answer not on the question's list. The module guards the first; the second it reads as unanswered.
- An episode of care is worked out in the browser from encounters, because nothing in the core API groups encounters into an episode; a programme enrolment could, but the test backend has no mental health programme.
- A made-up concept with voided observations cannot be purged through REST (HTTP 500), only retired, so trying a concept leaves it on the backend.
- "Overdue" and "suicide risk to review" are worked out for one patient at a time; a clinic's list would have to repeat this for every patient. This is logic the backend could own.
