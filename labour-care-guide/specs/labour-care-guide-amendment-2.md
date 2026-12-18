# Labour care: amendment 2

**Status: approved by the project owner on 18 Dec 2026:** its scenarios 44 to 60, with both questions at its end answered as recommended, and the patient of the chart added to contract 1's allowed list. It changes two things the project owner decided on 18 Dec 2026 after looking at the built module. Nothing here is built. No check has been written or edited for it.

## Why

1. **"Labour care" was in every patient's chart menu,** a man's included. Decided: it is hidden for a patient recorded as male and shown for every woman, with or without a visit; a site can change the rule. What that gives up was accepted with it: a woman registered as male by mistake has no entry until her registration is corrected.
2. **A half-typed entry was lost on leaving the page.** "Record observations" opened in the module's own panel. Decided: it opens in the chart's own side panel (O3 calls it a workspace), which stays open while the user moves around the chart and warns before a half-typed form is thrown away.

## What was tried first

Both were tried on 18 Dec 2026 on a scratch copy of the module, built into the foundation's full reference site (O3 framework 11.0.0, patient chart 13.0.1) against the Docker test backend. None of that code is kept.

- **The chart's side panel: it works.** The module declared a workspace and a window in the chart's own group in `routes.json`, and opened it with the framework's public `launchWorkspace2`, with its content inside the public `Workspace2`. The foundation's build passed the declarations on unchanged. Nothing in the foundation or in O3's packages was touched. Seen by a browser driven by script:
  - the panel stayed open, with what was typed, while another page of the chart was opened;
  - "Cancel" and the panel's ✕, with something typed, raised O3's warning, "Discard unsaved changes?", with "Keep editing" and "Discard changes";
  - pressing the page's button again changed nothing;
  - leaving the chart (to the home page, to another patient's chart) raised the same warning; "Keep editing" brought the user back to the first chart with the form as it was; "Discard changes" went on, and the panel was gone;
  - reloading the browser page lost the form with no warning.
- **O3's own way of showing a piece by rule: it works, but it cannot see the patient here.** A rule written in `routes.json` (`displayExpression`) was obeyed for the module's menu entry: one that was true showed it, one that was false hid it. But the chart hands its left menu only the logged-in user, the menu's base address and the current address. The patient is not among them, so a rule that names the patient's sex fails, and O3 then hides the entry for everyone.
- **What did work for the menu:** the entry itself reads the patient of the chart it is drawn in and draws nothing for a man. In the trial it read the patient through the framework's public `usePatient`. The entry was absent from a man's menu and present in a woman's.
- **For the foundation, settled on 18 Dec 2026: the allowed list gains the patient of the chart,** so the entry reads the patient through the framework's public entry. As first written: contract 1's allowed list names what a module may ask the framework for ("settings, translations, the logged-in user and location, and O3's shared parts of the screen"). The patient of the chart is not named. The build does not refuse `usePatient`. Either the list gains it, or the entry reads the patient's sex through the module's data folder, which is inside the contract as written and costs one more call each time a chart is opened.

## 1. The menu entry follows the patient's recorded sex

### What the user sees

- On the chart of a patient recorded as male there is no "Labour care" in the left menu (mockup 14).
- On every other patient's chart it is there, where it was (mockup 15). With no visit, the page still says a visit is needed and offers nothing, as today.

### Rules (the module's own)

- **G1.** For a patient recorded as male the entry is not in the menu. It is not shown for a moment and then taken away.
- **G2.** For a patient recorded as female, other or unknown it is in the menu, whether or not there is an active visit. What the page then offers is unchanged: a record can be started only for a patient recorded as female with an active visit.
- **G3.** If the patient's recorded sex cannot be read, the entry is shown. Hiding is a tidiness, not a safeguard.
- **G4.** A site can change the rule with one setting, `hideChartEntryFor`: a list of recorded sexes for which the entry is hidden, from `male`, `other` and `unknown`. Its default is `male` alone. An empty list shows the entry to everyone. The entry is never hidden for a patient recorded as female, whatever the setting holds.
- **G5.** Hidden is not locked. The page's address, typed or followed from a saved link, still opens for a man and says what it says today: that the record is for a patient recorded as female. Nothing is offered.
- **G6.** The rule is read from the patient each time a chart is opened. After a registration is corrected, the next opening of the chart shows the entry.

### Scenarios

"A man" is a made-up patient recorded as male with an active visit. "A woman" is a made-up patient recorded as female.

44. **A man's chart has no entry.** From the moment his chart opens until its menu has settled, the left menu never holds "Labour care". The chart's other entries are there.
45. **Every woman's chart has it; so has a patient of unknown sex.** A woman with an active visit, a woman with none, and a patient recorded as unknown with an active visit each have "Labour care" in the menu. For the second the page says a visit is needed; for the third it says the record is for a patient recorded as female. Neither is offered a start.
46. **A corrected registration.** A patient recorded as male has no entry. Her record is changed to female in the backend. Her chart is opened again: the entry is there, and with an active visit the page offers "Start labour care record".
47. **A site that shows it to everyone.** With `hideChartEntryFor` set to an empty list, a man's chart has the entry. The page says the record is for a patient recorded as female and offers nothing.
48. **A site that hides it for more.** With `hideChartEntryFor` set to `male`, `other`, `unknown` and (wrongly) `female`: the patient recorded as unknown has no entry; a woman still has it.
49. **The address still answers.** For a man, the Labour care page opened by its address shows that the record is for a patient recorded as female, and no start.

### Planted faults

39. The entry is shown for every patient. (44)
40. The entry is shown on a man's chart until his details have loaded, then removed. (44)
41. The entry is shown only for a patient recorded as female. (45)
42. The entry is hidden when there is no active visit. (45)
43. The sex is remembered from the first chart opened in the session. (46)
44. The setting is ignored. (47)
45. `female` in the setting hides the entry on a woman's chart. (48)
46. For a man the page's address shows "Page not found" or an empty page. (49)

## 2. "Record observations" opens in the chart's side panel

### What the user sees

- The same form, with the same fields, alerts and refusals, in the chart's own side panel at the right (mockup 16). The record moves over beside it and is not covered.
- She can open any other page of this woman's chart, and the form is still there with what she typed (mockup 17).
- Before a half-typed form is thrown away she is asked (mockup 18).

### Rules (the module's own, except where O3 is named)

- **P1.** "Record observations" opens the entry form in the chart's side panel. The form's fields, the alert shown as a value is typed, what is refused and what is saved are as approved; only where the form sits changes.
- **P2.** The form stays open, with every value typed, on every page of this woman's chart. Nothing is saved until "Save".
- **P3.** Pressing "Record observations" while the form is open changes nothing. There is never a second form, and nothing typed is lost.
- **P4.** "Cancel" and the panel's ✕ close an untouched form at once. If any value has been typed, or the time changed by hand, a warning names "Record observations" and offers two answers: keep editing (the form is as it was) or discard (the form closes and nothing is saved). The warning is O3's own, in O3's words.
- **P5.** Leaving this woman's chart with a touched form (the home page, another patient's chart) raises the same warning. Keep editing: she is on this woman's chart again, with the form as it was. Discard: she goes where she was going, and the form is gone. A woman's form is never on screen together with anything of another patient. O3 changes the address before it asks, so while the warning shows the address may already name the second patient; everything on screen is still the first woman's until the user answers, and a save at that moment goes to the first woman or is not made. An untouched form closes without a warning. _(Reworded and approved by the project owner on 18 Dec 2026. As first approved: "A woman's form is never open on another patient's chart.")_
- **P6. The time of observation follows the clock until she starts.** While the form is untouched its time of observation is now, and keeps up with the clock. When the first value is typed it stops at that minute. A time she sets by hand is never moved. (This is question 2 below; as approved, the time is set once, when the form opens.)
- **P7.** After a save the panel closes without a warning. The record shows the new observations the next time it is on screen, without a reload: at once if the Labour care page is open, or when she comes back to it.
- **P8.** A save that is refused or fails leaves the panel open with its values and says so, on whichever page of the chart she is.
- **P9.** If the record has been ended, or ended as started in error, since the form was opened, "Save" saves nothing and the panel says the record has ended. What she typed stays on screen to be read.
- **P10.** The module's other forms (starting, assessment and plan, entered in error, ending) stay in the module's own panel for now (question 1 below). With the entry form open they still open, and neither panel hides the other's fields or buttons.

### Scenarios

"The woman" is a made-up female patient with an active visit and an open labour record. "The clock" is set by the checks.

50. **It opens in the side panel.** "Record observations" opens the form in the chart's side panel, empty, with its time of observation at now. The record's header, its "Record observations" button and the grid's first columns are still in view beside it.
51. **It stays while she moves around the chart.** FHR 140 and contractions 4 are typed. She opens "Vitals & Biometrics": the panel is there with 140 and 4. She opens "Labour care" again: still there. "Save": the backend holds exactly two new observations, and the grid shows 140 and 4.
52. **Saved from another page.** With FHR 140 typed she opens "Vitals & Biometrics" and saves there. The panel closes. The backend holds the observation. She opens "Labour care": the grid shows 140, without a reload.
53. **Cancel asks only when there is something to lose.** On an untouched form "Cancel" closes it with no warning. With FHR 140 typed, "Cancel" raises the warning; "Keep editing" leaves the form with 140 in it. The panel's ✕ raises it again; "Discard changes" closes the form. The backend holds nothing new.
54. **Leaving her chart asks first.** With FHR 140 typed she goes to the home page. The warning shows. "Keep editing": she is on the woman's chart, the form holds 140. She goes again and answers "Discard changes": she is on the home page, there is no panel, and the backend holds nothing new.
55. **Never beside another patient.** _(Reworded and approved by the project owner on 18 Dec 2026.)_ With FHR 140 typed she opens a second woman's chart. While the warning shows, the screen holds the first woman's name and her form, and nothing of the second woman: not her name, not her record. If "Save" can be pressed at that moment, the observation is saved for the first woman or not at all, never for the second. "Keep editing": she is on the first woman's chart and the form holds 140. She goes again and answers "Discard changes": the screen holds the second woman's name, no entry form and nothing of the first woman. "Record observations" on the second woman's record opens an untouched form. Nothing was saved for either woman.
    - _As first approved:_ "With FHR 140 typed she opens a second woman's chart and answers 'Discard changes'. The second chart shows no entry form. 'Record observations' on the second woman's record opens an untouched form. Nothing was saved for either woman."
    - _Why:_ the check written for it failed whenever anything of the first woman was on screen while the address named the second. O3's own side panel does exactly that with its own forms: the address changes first, and the warning shows over the first patient's whole chart. A module cannot change that order without editing O3.
56. **The button twice.** With FHR 140 typed, "Record observations" is pressed again: one form, still holding 140, and no warning.
57. **The time of observation is when she started, not when the form opened.** The form is opened at 08:42 and left untouched. At 08:55 its time of observation reads 08:55. FHR 140 is typed at 08:55. At 09:10 the time still reads 08:55, and the saved observation is in the 08:30 column with 08:55 as its time. In a second form the time is set by hand to 08:20 before anything is typed; at 08:40 it still reads 08:20.
58. **A failed save on another page loses nothing.** With the backend made to refuse and FHR 140 typed, "Save" on the "Vitals & Biometrics" page leaves the panel open with 140 and says the entry was not saved.
59. **The record was ended meanwhile.** With FHR 140 typed, a second user ends the record. "Save" in the first user's panel adds nothing to the backend, and the panel says the record has ended.
60. **Another form beside it.** With FHR 140 typed, "Assessment and plan" is opened from the record: its text boxes and buttons can be used, the entry form still holds 140, and its "Save" can still be reached.

### Planted faults

47. What is typed is lost when another page of the chart is opened. (51)
48. After a save from another page the record shows the old values until a reload. (52)
49. "Cancel" throws away a touched form without asking. (53)
50. An untouched form asks before closing. (53)
51. "Keep editing" returns an empty form. (53)
52. Leaving the chart throws away a touched form without asking. (54)
53. The form, with the first woman's values, is open on the second woman's chart. (55)
61. A save pressed while the warning shows is made for the patient the address names. (55) _(Added with the rewording of scenario 55, approved 18 Dec 2026.)_
54. A second press of the button opens a fresh, empty form. (56)
55. The time of observation stays at the minute the form was opened. (57)
56. The time of observation keeps following the clock after a value is typed, so the time saved is the time of saving. (57)
57. A time set by hand is moved by the clock. (57)
58. A save that fails on another page closes the panel. (58)
59. An entry is saved into a record that has been ended. (59)
60. With the entry form open, another form's "Save" is covered. (60)

## Built: what the builder states

Stated by the builder of amendment 2, as the checks' README asks. Nothing here changes what was approved.

- **`hideChartEntryFor`** takes the words `male`, `other` and `unknown`, in any letter case. `female`, and any other word, is ignored: the entry is never hidden for a patient recorded as female. The chart gives the entry the patient's recorded sex as the framework's public `usePatient` reads it (`male`, `female`, `other`, `unknown`; the backend's `O` and `U` arrive as `other` and `unknown`, tried 18 Dec 2026). The rule is the pure function `entryHidden` in `src/clinical/chart-entry.ts`, with its own tests. Until the patient has been read the entry draws nothing (G1); if it cannot be read the entry is shown (G3).
- **How soon an untouched form's time follows the clock:** within 5 seconds. The form looks at the clock every 5 seconds until the first value is typed or the time is changed by hand; from then on it keeps that minute (P6).
- **The names in `routes.json`:** the workspace is `labour-care-entry-workspace` and its window `labour-care-entry`, in the chart's group `patient-chart`. The page opens it with `launchWorkspace2('labour-care-entry-workspace', { patientUuid })`; the same call again, with the same props, changes nothing (P3). Its content is inside the framework's `Workspace2`, which reports to O3 whether the form has unsaved changes, and that is what makes O3 ask (P4, P5). The form saves for the woman it was opened for, never the one the address names (P5).
- **"Assessment and plan" is offered whether or not there is an alert.** It is offered on every open record.
- **Where the module's other forms sit while the entry form is open (P10):** they stay in the module's own panel, which is drawn to the left of O3's side panel while the entry form is open. The form measures its own left edge and passes the distance to the module's panel as a style variable, `--lcg-side-panel-width`; nothing is read from inside O3.
- **A save from any page** tells the Labour care page through a window event, `labour-care:saved`; a page that is open reads the record again, and one opened later reads it as it opens (P7).
- **Before it saves** the form reads the record again; if it has ended (or was marked started in error) nothing is saved and `[data-labour-care-save-ended]` is shown (P9).

## Mockups

Drawn before anything is built. Every person and value is made up. The chart around the module is a rough stand-in for O3's.

| Screen                                                         | Picture                                                                    |
| -------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 14. A man's chart: no "Labour care" in the menu                | [mockups/14-man-no-entry.png](mockups/14-man-no-entry.png)                 |
| 15. A woman's chart: the entry, with no visit                  | [mockups/15-woman-entry.png](mockups/15-woman-entry.png)                   |
| 16. The entry form in the chart's side panel, empty            | [mockups/16-side-panel-empty.png](mockups/16-side-panel-empty.png)         |
| 17. Half typed, while another part of her chart is open        | [mockups/17-side-panel-half-typed.png](mockups/17-side-panel-half-typed.png) |
| 18. The warning before a half-typed form is thrown away        | [mockups/18-discard-warning.png](mockups/18-discard-warning.png)           |

The page they were drawn from is [mockups/mockups-amendment-2.html](mockups/mockups-amendment-2.html). Mockup 5 of the approved spec (the entry form in the module's own panel) is replaced by mockup 16.

## Check plan

| Scenarios        | Kind                                                                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 44, 45, 49       | Browser scenarios on the built site against the Docker backend, each with made-up patients of its own. 44 watches the menu from the chart's first drawing, not only once it has settled. |
| 46               | A browser scenario that changes the patient's recorded sex through the backend between two openings of the chart.                            |
| 47, 48           | Browser scenarios on a site given a different value for the setting. A site's settings are a file it loads as it starts, so the same build serves. |
| 50 to 56, 58, 60 | Browser scenarios that also read the backend afterwards, to see that exactly what was saved is there and nothing else.                       |
| 57               | A browser scenario with the clock set and moved by the check.                                                                                |
| 59               | A browser scenario with a second logged-in user in a second browser.                                                                         |
| Faults 39 to 60  | Each caught by the scenario named beside it.                                                                                                  |

There are no new pure functions that must exist, so no new pure tests are asked for; if the builder puts rule G4 or P6 in `src/clinical/`, its author tests them there. Nothing is compared with O3. A check asks whether the warning is shown, what it names and what each answer does; it does not ask that the words match O3's.

## What this changes in the approved spec

Each change below stands only when this amendment is approved. A check already written from the old words is looked at again by a checks session, at the project owner's word, not on its own.

- **"Where it lives", second line** ("It is offered only for a patient recorded as female with an active visit") gains: "The entry is in the menu for every patient not recorded as male (rules G1 to G6)."
- **"What the user sees", item 5:** "opens a side panel" becomes "opens in the chart's own side panel, which stays open on every page of her chart (rules P1 to P10)". "The time of observation is set to now and can be changed" becomes rule P6, if question 2 is answered that way.
- **Scenarios 1 and 2** are unchanged.
- **Scenarios 5 to 8, 12, 13 and every later scenario that makes an entry** are unchanged in what they ask. They now make the entry in the chart's side panel.
- **Scenario 8** ("A failed save loses nothing") is unchanged; scenario 58 adds the same on another page.
- **The slice's interface** (in the approved spec), for the checks session:
  - "The entry panel … is the module's own panel at the right of the window, not O3's side panel" is replaced. `[data-labour-care-panel]` is now the form's content inside the chart's side panel. It is **not** inside `[data-labour-care]`, and it can be on screen when `[data-labour-care]` is not.
  - Kept, with their meaning: `[data-labour-care-record]`, `[data-labour-care-field="<name>"]`, `data-alert`, `[data-labour-care-field-alert]`, `[data-labour-care-field-error]`, `[data-labour-care-panel-alerts]`, `[data-labour-care-save]`, `[data-labour-care-cancel]`, `[data-labour-care-save-refused]`, `[data-labour-care-save-failed]`.
  - Changed: `[data-labour-care-cancel]` on a touched form no longer closes it; it raises the warning. One existing check presses it (`checks/browser/2-recording.scenario.ts`).
  - New: `[data-labour-care-save-ended]`, shown in the panel when rule P9 refuses a save.
  - Not the module's: the panel's ✕ and the warning are O3's. On framework 11.0.0 the warning is a dialog headed "Discard unsaved changes?" with the buttons "Keep editing" and "Discard changes".
  - "'Now' is … read when a form opens" no longer holds for the entry form's time of observation (rule P6).
  - New setting: `hideChartEntryFor`, as in rule G4.
  - The menu entry is still the link reading "Labour care" in the chart's left menu. Hidden means no such link.
  - The builder states the names of the workspace and its window in `routes.json` when they exist. In the trial they were a workspace and a window in the chart's group, `patient-chart`.

## What it gives up

1. **A woman registered as male by mistake has no "Labour care" in her menu** until her registration is corrected. Accepted with the decision. Rule G5 leaves the address working, but nobody at a bedside types an address.
2. **A site changes the rule through the module's setting, not through O3's general setting for showing a piece.** O3's setting still works for rules about the logged-in user. It cannot see the patient in the chart's menu.
3. **Reloading the browser page, or closing its tab, loses a half-typed form with no warning.** That is as it was before this amendment.
4. **The record is narrower while the form is open.** The side panel takes its width from the chart. The grid already scrolls sideways.
5. **The module has two kinds of panel** until its other forms move (question 1).
6. **The warning's words are O3's.** An O3 upgrade can change them without the module changing.

## What I do not know

- **What is behind the warning when she is leaving for another patient's chart.** In the trial the address had already changed to the other patient's when the warning appeared, and the first woman's form was still at the side. Whether the other patient's chart is drawn beside it, under the dimmed layer, was not looked at then. Looked at since, by the checks session, on O3's own "Record vitals" panel on the reference site: the warning shows over the first patient's whole chart (her name, her banner, her half-typed form) and nothing of the second patient is drawn. Not yet seen on the built module, which does not exist; scenario 55 is its check.
- **Tablets.** The module is meant for a tablet. How O3 draws its side panel at tablet width, and whether another page of the chart can be read with it open there, was not tried. The trial was at 1400 px wide.
- **Pushing begins while the form is open.** In the second stage the cervix is not recorded. Whether an open form should lose its cervix field is not said here.
- **Two browser tabs, a session that times out, and logging out** with a touched form: not tried.
- **Whether reading the patient for the menu entry costs a second call** to the backend or shares the chart's own: not measured.
- **Hiding the panel without closing it.** O3 offers that for panels with a button in the chart's right-hand rail. This form has none, and none is asked for here.
- **How the checks give a site a different setting** (scenarios 47 and 48) under the foundation's one command for checking a module.

## Two questions for the project owner

**Both answered on 18 Dec 2026 as recommended:** only the entry form moves to the side panel now; the time of observation follows the clock until the first value is typed, then stays (rule P6, scenario 57).

### 1. Do the module's other forms move to the chart's side panel too?

Starting a record, assessment and plan, entered in error and ending the record open in the module's own panel. After this amendment the entry form does not.

- **Only the entry form, now (recommended).** It is the form opened dozens of times in a labour and the one where a half-typed loss was seen. The others are short and are filled in at one go. The cost is two kinds of panel on one page (rule P10 and scenario 60 keep them from covering each other).
- **All of them, in this amendment.** One kind of panel, and every form is kept on moving around the chart. The cost is more to build and check before anything is seen, and how O3 behaves with a second form asked for while one is half typed has not been tried.

### 2. What time does an observation get when the form has been sitting open?

As approved, the time of observation is set when the form opens. A form that can now sit open while she walks around can be twenty minutes old when she types into it, and the observation would be placed twenty minutes early on the grid.

- **The time follows the clock until she types the first value, then stays (recommended; rule P6, scenario 57).** She measures, she types, and the time is the minute she began. She can still change it.
- **The time is set when the form opens, as approved, and the form says how old it is.** Nothing moves by itself, which some will find easier to trust; the cost is that a midwife who does not look at the top of the form records a wrong time.

Answering the second way removes rule P6, scenario 57 and faults 55 to 57, and adds a scenario for the note that says how old the time is.
