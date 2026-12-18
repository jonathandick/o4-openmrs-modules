# Checks for mental health follow-up

Written from `../specs/mental-health-followup.md` (main at `4c3384a`): its rules P1 to P6, G1 to
G3, R1 to R3, E1 to E6, N1, N2, D1 and D2, its 18 scenarios and check plan, "The interface a
checks session needs" and "Test set-up", without reading the module's code (it was being built on
another branch at the same time). The layout and the helpers follow the HIV testing checks
(`../../hiv-testing-services/checks/`), copied and changed; nothing is imported across modules.

**Demonstration track.** These checks are not proven by planted faults and do not hold the module
up. **Not run against the module:** none existed when they were written. Every file type-checks
(TypeScript, strict) and Playwright lists all 28 browser tests. The pure tests were run once
against a throwaway implementation written in a scratch folder from the spec, only to see that
their own expectations agree with each other (122 of 122), and against a dozen wrong variants of
it, each of which some test failed; that is not a run against the module, and not a planted-fault
proof. The browser scenarios have not been run at all: no site with the module, and no test
backend, was at hand.

| File | What | Tests |
| --- | --- | --- |
| `clinical/module.mts` | Loads `src/clinical/phq9.ts`, `cgi.ts`, `risk.ts`, `episodes.ts` and `dates.ts`; the shapes given to them (the spec's); made-up sessions, closures and CIEL ids | – |
| `clinical/phq9.test.mts` | `PHQ9_BANDS` as the spec's table, one P3 line per band; `phq9Band` at every edge (4/5, 9/10, 14/15, 19/20) and agreeing with the table 0 to 27; `phq9Total` only with all nine; `sessionScore` (items win over a differing saved total, a saved total alone, a saved 0, not scored); `itemNinePositive`; `changeSinceBaseline`: points, per cent rounded halves away from zero with the sign kept, no per cent from a baseline of 0, nothing with one scored session; scenario 8's three cases and the edges of response and remission | 47 |
| `clinical/cgi.test.mts` | `CGI_SEVERITY_WORDS` and `CGI_IMPROVEMENT_WORDS`, seven lines each with Guy's words and their rule; `cgiWords` for 1 to 7, and `null` for 0, 8, −1 and none (G3) | 9 |
| `clinical/risk.test.mts` | `suicideRiskNotice`: scenario 6's cases; a session answering neither question passed over; one answering one of them "Not at all"/"None" and leaving the other unanswered takes the notice away; the latest by date and time whatever the order given | 16 |
| `clinical/episodes.test.mts` | `mentalHealthEpisodes`: no episode; one session; sessions newest first, baseline and follow-ups; unscored sessions; scenario 13's closed and new episode; a closure at the same time as a session (counted later, in any input order); a closure with no session (before any, two in a row, between episodes); earlier episodes; the next session on and around 15 Dec (scenario 10), the latest session's only, none for a closed episode | 34 |
| `clinical/dates.test.mts` | `dateRefusal`: future, before birth, before the earlier date, the same dates accepted, the order of the checks, "today" handed in (scenarios 11 and 13); `nextSessionRefusal` on, before and after the session date | 16 |
| `browser/support.ts` | Site, backend, made-up patients, sessions and closures made through REST, reading back what was saved, voiding what was made, clock, page steps | – |
| `browser/1-page.scenario.ts` | Scenarios 1, 2, 6 (two), 8 (three), 10 (three), 14, 15 (two) | 13 |
| `browser/2-sessions.scenario.ts` | Scenarios 3, 4, 5, 7, 9, 11 (three: Start an episode, Record a session, Close the episode) | 8 |
| `browser/3-episodes.scenario.ts` | Scenarios 12, 13 | 2 |
| `browser/4-settings-failures-panel.scenario.ts` | Scenarios 16 (three), 17, 18 | 5 |

Pure tests: 122. Browser tests: 28, covering all 18 scenarios.

## Running them

```sh
# The pure functions (seconds). MHF_MODULE_DIR is the module's folder, by default this one.
node --test mental-health-followup/checks/clinical/*.test.mts

# The browser scenarios: a site built with the module on port 4300 with the module's
# test-backend/site-settings.json, against the foundation's Docker test backend after
# `node mental-health-followup/test-backend/set-up.mjs`. Run from the repository root.
ln -sfn <foundation>/node_modules mental-health-followup/checks/node_modules
mental-health-followup/checks/node_modules/.bin/playwright test -c mental-health-followup/checks/browser/playwright.config.ts
```

The pure tests import the module's `.ts` files with Node's own type stripping (Node 22.18 or
later): the clinical files must import each other with their `.ts` extension and use no TypeScript
that needs compiling (no `enum`, no `namespace`). They are written for Node's own test runner, as
the other modules' checks are, so `check:module` (which runs `*.test.*` with Vitest and does not
look at `.mts`) does not run them; see the repository README, "What does not work yet". The
browser scenarios log in through O3's login screens themselves and are written for the site
served on port 4300, not for the one `check:module` serves.

`MHF_SITE_URL` (default `http://localhost:4300/openmrs/spa/`), `O4_BACKEND_URL` (else
`OPENMRS_URL`, default `http://localhost:8080/openmrs`), `O4_BACKEND_USER`, `O4_BACKEND_PASSWORD`
and `MHF_SETTINGS` may be set. The settings are read from `MHF_SETTINGS`, else from the module's
`test-backend/site-settings.json` found upwards from the folder run in, else from the ids the spec
fixes ("The concept for every setting"). Each scenario makes its own made-up patient (given name
`Madeup`, family name `Mhfcheck` and six random letters, born 15 Mar 1990) and their sessions and
closures at "Outpatient Clinic" through the REST API, and voids the encounters and the patient
afterwards. A session made this way is one encounter of `encounterTypeUuid` with the observations
the spec says the module saves (the total as the items' sum when items are given), all dated as
the encounter, 10:00 in the clinic's zone; a closure is one with the reason, at 16:00. Every free
text is plainly made up ("Made-up plan: weekly sessions", "Made-up closing note"). "Today" is the
browser's clock, fixed at 09:00 on 18 Dec 2026 (15 and 14 Dec in two cases of scenario 10) in the
zone Africa/Nairobi. Scenario 16 serves the site's settings files (any `*config.json` or
`*settings.json` holding the module's settings) with one setting changed; scenario 17 answers the
encounter `POST` with HTTP 400 in the browser.

## The interface the checks expect

All from the spec's "The interface a checks session needs"; a builder must match these names.

- **Pure functions** in `src/clinical/`: `phq9.ts` (`PHQ9_BANDS` with lines
  `{ rule: 'P3', min, max, band }`, `phq9Total`, `sessionScore`, `phq9Band`, `itemNinePositive`,
  `changeSinceBaseline`), `cgi.ts` (`CGI_SEVERITY_WORDS`, `CGI_IMPROVEMENT_WORDS`, `cgiWords`),
  `risk.ts` (`suicideRiskNotice`), `episodes.ts` (`mentalHealthEpisodes`), `dates.ts`
  (`dateRefusal`, `nextSessionRefusal`), with the shapes the spec gives (written out in
  `clinical/module.mts`).
- **The address** `/openmrs/spa/patient/<id>/chart/mental-health`; the left-menu link "Mental
  health".
- **On the page:** `[data-mhf]` with `data-state`; `[data-mhf-missing-setting="<name>"]`;
  `[data-mhf-episode]` with `data-episode`, `data-start`, `data-end`, `data-sessions`,
  `data-closure-reason`, `data-next`, `data-next-due`; `[data-mhf-risk]` with `data-date`,
  `data-item9`, `data-evidence`; `[data-mhf-overdue]`; `[data-mhf-scores]` with `data-latest`,
  `data-latest-band`, `data-baseline`, `data-change-points`, `data-change-percent`, `data-outcome`,
  `data-cgi-s`, `data-cgi-i`; `[data-mhf-chart]` with `[data-mhf-point]` (`data-date`,
  `data-score`); `[data-mhf-plan]` with `data-date`; `table[data-mhf-sessions]` with
  `tr[data-mhf-session]` (`data-datetime`, `data-kind`, `data-score`, `data-band`, `data-item9`,
  `data-evidence`, `data-cgi-s`, `data-cgi-i`, `data-next`) or `[data-mhf-sessions-empty]`;
  `table[data-mhf-earlier]` with `tr[data-mhf-earlier-episode]` (`data-start`, `data-end`,
  `data-sessions`, `data-first-score`, `data-last-score`, `data-closure-reason`); `[data-mhf-start]`,
  `[data-mhf-record]`, `[data-mhf-close]`.
- **In the side panels:** `[data-mhf-session-form]` with `data-kind`; `[data-mhf-field="<name>"]`
  for `date`, `item1` to `item9`, `evidence`, `cgiS`, `cgiI`, `plan`, `nextSession`;
  `[data-mhf-total]` (`data-value`, `data-band`); `[data-mhf-item9-notice]`; `[data-mhf-save]`,
  `[data-mhf-cancel]`; `[data-mhf-close-form]` with fields `date`, `reason`, `note` and
  `[data-mhf-close-save]`; `[data-mhf-field-error="<name>"]` with `data-reason`;
  `[data-mhf-save-failed]`.

## Shapes the checks fix

- A field's answer is chosen by the value the spec names (`0` to `3`, `none`, `thoughts`,
  `notAssessed`, `4` ...): an `input` with that `value` (a radio button; its `label` is clicked
  when it has one), else an element with `data-value` (then `aria-pressed="true"` is read as
  chosen), else an `option` of a `select`. The reason for closing is chosen by concept id in a
  `select`, by a radio button with that value, or else by its name in a list box.
- Dates are typed as a user would: `YYYY-MM-DD` in a browser date field, else the field's
  placeholder format (dd/mm/yyyy or mm/dd/yyyy). Plan and note are typed into the field's input or
  text area.
- A saved number reads back as a number; a coded answer as its concept; a date as `YYYY-MM-DD` or
  as that day in the clinic's zone.
- After Save the side panel closes and the page reads the backend again.
- Dates are shown as "18 Dec 2026". A minus may be written "−" (U+2212, as the spec writes it) or
  "-", in the text and in `data-change-points` and `data-change-percent`.
- Attributes the spec gives as "empty" are present and `""` (`data-change-points`,
  `data-change-percent`, `data-outcome`, `data-cgi-s`, `data-cgi-i`, `data-next`, a row's
  `data-score`, `data-item9`, `data-evidence`, `data-cgi-s`, `data-cgi-i`, `data-next`;
  `[data-mhf-total]`'s `data-value`).

## Where the spec was unclear, and the reading chosen

1. **`cgiWords(kind, value)`: the values of `kind`** are not given. The check finds them: the
   first pair of `['severity', 'improvement']`, `['cgiS', 'cgiI']`, `['S', 'I']`, `['s', 'i']`,
   `['cgi-s', 'cgi-i']`, `['CGI-S', 'CGI-I']` for which both give words for 4. `'severity'` and
   `'improvement'` is the one suggested.
2. **The CGI tables' lines** are not given a shape (the bands' are). A line is read as an object
   holding the value as a number and the words as its one string other than `rule` (which, when
   there, must be `G1` or `G2`), or the table as keyed by the value. Words are compared ignoring
   case and spacing.
3. **Dates in the functions' results.** `start`, `end`, `latestScoreDate` and the notice's `date`
   are taken as `YYYY-MM-DD` (the spec calls them dates), not date-times.
4. **The order of `earlier`** in `mentalHealthEpisodes` is not given; the pure tests compare it as
   a set. The page's table is said to be newest first; no browser scenario has two earlier
   episodes, so that order is not checked.
5. **"No item"** is handed to the functions as nine `null`s.
6. **The baseline session and the baseline score.** E3 makes the first session of an episode its
   baseline; P4 makes "the baseline score" the episode's first *scored* session. Read as both: the
   first session has `kind: 'baseline'` even when not scored, and `baselineScore` is the first
   scored session's. Likewise `latestScore` and `latestScoreDate` are the latest *scored*
   session's (scenario 15's unscored session is put last, so it is "left out of the change").
7. **`changeSinceBaseline`** is given the two scores and the number of scored sessions, and
   returns `null` with fewer than two (the page's "—"). A baseline of 0 gives points and
   `percent: null`.
8. **"The panel says which"** question is unanswered or refused is read as
   `[data-mhf-field-error="<name>"]` shown while it is so (with `data-reason="required"` for an
   unanswered one), without pressing Save, which is off.
9. **CGI-I in Record a session** is read as optional like CGI-S (it has "Not assessed"); the
   checks leave it unanswered and expect Save on. The spec's list of optional questions names only
   CGI-S, the plan and the next session (it is written for Start an episode).
10. **Scenario 5:** with item 9 positive and evidence "None" the panel's notice stays (R1: it goes
    only when item 9 is changed to "Not at all"), and after Save the page shows the red notice from
    that session (R2), which the scenario does not say but R2 does.
11. **Scenario 6:** the sessions are added through the REST API and the page opened again; the
    second case ("Add instead") is a second patient; the later reference-form session (15 Dec 2026,
    the nine items, item 9 "Not at all", the total, no evidence) is added to that second patient.
    The notice offering no way to dismiss it is checked as no button inside `[data-mhf-risk]`.
12. **Scenario 7:** the past date is checked as saved at 12:00 on the clinic's clock (the spec's
    "What is saved"), and the row's `data-datetime` as `2026-12-04T12:00`.
13. **"The latest CGI-S and CGI-I"** in the figures: read as the latest session's. Scenario 9 gives
    the baseline no CGI, so this reading and "the latest recorded" agree there.
14. **Scenario 11:** the next-session refusal is checked in Start an episode as well as in Record a
    session. In Close the episode, 11 Dec (the same date as the latest session) is checked as
    accepted.
15. **Scenario 12:** the closure is checked to hold exactly the reason and the note. The close
    panel is checked to repeat the episode's start date; its other repeated figures are not.
16. **Scenario 14:** "suicide risk '—'" is read as the session row's `data-evidence=""` and a "—"
    in the row.
17. **Scenario 16:** a setting is made missing in the served settings file: `concepts.cgiSeverity`
    as `""`, `closureReasons` as `[]`, `concepts.phq9Items` as its first eight. The setting is set
    in a nested `concepts` object when there is one, else as a flat key.
18. **Scenario 18** is done by O3's left menu inside the app ("Vitals & Biometrics", then "Mental
    health"), never by loading an address afresh; the date is typed as 17 Dec 2026 and items 1 to 5
    answered 1, 2, 3, 0, 1. O3's warning is found by its "Discard changes" button.
19. **"1 session"**, singular, as scenario 3 writes it ("<n> sessions" elsewhere).
20. **Scenario 13's closure** is made at 16:00 on 14 Apr 2025, after the session that day; the
    same-time case of E1 is left to the pure tests.

## What I think may be wrong in the spec

- `cgiWords(kind, value)` names no values for `kind`, and the CGI tables have no line shape,
  where the bands' table has one (1 and 2 above).
- E3 and P4 use "baseline" for two things that differ when the first session of an episode is not
  scored (6 above). The page's "Baseline <score>" would then show a score from a session the
  sessions table does not call "Baseline".
- "Every question is required except CGI-S, the plan and the next session" does not say whether
  CGI-I is required in Record a session (9 above).
- R2 takes the latest answered session "of any episode": a closed episode whose last session showed
  suicide risk keeps the red notice until a new episode's session says otherwise. That is what R3
  says; a physician may want to confirm it is meant.

## What is not checked

- The look against the mockups, colours, the line chart's drawing and its band marks, and the
  exact words of notices beyond what is named above.
- The encounter's location, provider and role, that it has no visit and no form, and that a
  session saved today has the current time: the spec says so, no scenario does.
- A failed read; time zones far from the server's; a user with no provider.
- The close panel's repeated figures beyond the start date; the earlier episodes' order with more
  than one.
- The module's own rules 2 to 4 (only `src/data/` calls the backend; no executed strings; no
  changed or voided observation) are left to the foundation's contract checks.
- The test set-up (`test-backend/set-up.mjs`, `site-settings.json`) is assumed as the spec
  describes it, not checked.
