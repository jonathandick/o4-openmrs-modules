# O4 modules

Features for O4, the OpenMRS frontend built as one application per site. Each folder here is one module: a feature with its own spec, code and checks, compiled into a site by the O4 foundation's build.

This repository is an idea shown in a somewhat finished form, for discussion. It is not deployed anywhere. **Synthetic data only**: nothing here has touched a real patient record, and nothing may.

## How the parts fit

- **The foundation** is the O4 repository ([`o4-openmrs`](https://github.com/jonathandick/o4-openmrs) is its public copy). It holds the build, the shell, the page switch, the test backend and the checking tools.
- **A module** is a feature in a folder of its own, in any repository. This repository is one such place.
- **A site** is a list of modules and their settings. The build compiles the whole list into one application. Nothing is loaded or joined in the browser afterwards.
- **The contract** is the list of what a module may use from the foundation and what it must not do. It has a number. The build applies it to every module it compiles, whoever wrote the module.

This is the split OpenMRS 3 already works with (a framework, modules, a distribution), with one difference: the modules are joined when the site is built, so a module that does not fit is refused at the build and never reaches a clinic's browser.

## What is here

| Folder | What |
| --- | --- |
| [`labour-care-guide/`](labour-care-guide/) | Labour monitoring in the patient chart, following the WHO Labour Care Guide (2020). The first real module. Spec, mockups, code, checks and planted faults. |
| [`critical-care-chart/`](critical-care-chart/) | **Demonstration.** An hourly observation chart for a critically ill adult inpatient, on the patient chart, with a running fluid balance; modelled on AMPATH's and KenyaEMR's critical care pages. Built from its spec: code, test set-up, screenshots, checks. Its scenarios have not been approved by the project owner. |
| [`hiv-care-panel/`](hiv-care-panel/) | **Demonstration.** A page in the patient chart summarising a patient's HIV care (enrolment, latest results, viral load history, current ARVs, next appointment), modelled on the care panels AMPATH and KenyaEMR built, read from the standard backend. Spec, mockups, code and a test set-up, with checks written from the spec; its [`checks/README.md`](hiv-care-panel/checks/README.md) says what has been run. Its scenarios are not approved by the project owner. |
| [`hiv-testing-services/`](hiv-testing-services/) | **Demonstration.** Recording an HIV test in the patient chart: pre-test details, a screening and a confirmatory rapid test with the final result worked out by a stated rule, the result given and linkage to care, and a page of the client's past tests saying plainly whether a retest or linkage is due; modelled on AMPATH's HIV testing services app. Spec, mockups, code and a test set-up, with screenshots in `docs/screens/`; checks are written separately from the spec. Its scenarios are not approved by the project owner. |
| [`nutrition-followup/`](nutrition-followup/) | **Demonstration.** A child in an outpatient therapeutic feeding programme, in the patient chart: admission with weight, height, MUAC and oedema, the classification and place of care worked out by a stated rule; weekly visits with the weight change and the ration of therapeutic food; discharge as cured, defaulted, transferred, non-responder or died, with the cured criteria worked out; modelled on the nutrition forms of MSF's LIME EMR. No weight-for-height z-scores (said plainly in its spec). Read from the standard backend; nothing mocked. Spec, mockups, code, a test set-up and screenshots in `docs/screens/`; checks are written separately from the spec and their results are in the module's pull request and `checks/README.md`. Its scenarios are not approved by the project owner. |
| [`procedures-imaging-worklist/`](procedures-imaging-worklist/) | **Demonstration.** A worklist page of ordered procedures and imaging studies (ordered, in progress, done, not done), with a short result or report recorded against each order and stat orders flagged when they wait too long; modelled on KenyaEMR's procedure and imaging orders apps and AMPATH's procedures and radiology apps. Every order is mocked inside the module, and the page says so: the test backend has no order type for procedures or imaging and no imaging system. Spec, mockups, code (a page of its own, reached from the app menu), 24 pure tests and screenshots; checks are written separately and listed in its `checks/README.md`. Its scenarios are not approved by the project owner. |
| [`mental-health-followup/`](mental-health-followup/) | **Demonstration.** A page in the patient chart for a mental health programme's follow-up of one patient: an episode from a baseline assessment to its closure, the PHQ-9 at each session with its band and its change since the baseline, the clinician's global impression (CGI-S and CGI-I), the plan and the next session (marked overdue), and a red notice while the latest session shows a positive answer to the self-harm item or evidence of suicide risk; modelled on the mental health forms of MSF's LIME EMR. Read from the standard backend; nothing mocked. Spec, mockups, code, a test set-up and screenshots in `docs/screens/`; checks are written separately from the spec, and its pull request says what has been run. Its scenarios are not approved by the project owner. |
| [`family-and-contacts/`](family-and-contacts/) | **Demonstration.** A page in the patient chart listing the patient's family members and other contacts (relationship, age, sex, whether each is also a patient here), with side-panel forms to add a contact who is already a patient, to add one who is not registered (saved as a person, not a patient), and to end a relationship; for a patient in HIV care, each partner and child (and, for a child, each parent and sibling) has an HIV testing status read from their own results, with those due for a test said plainly; modelled on the relationships and contact list pages of KenyaEMR's and AMPATH's clinical view apps. Read from the standard backend; nothing mocked. Spec, mockups, code (16 pure tests), a test set-up and screenshots in `docs/screens/`; checks are written separately from the spec and its pull request says what has been run. Its scenarios are not approved by the project owner. |
| [`medication-administration-record/`](medication-administration-record/) | **Demonstration.** A page in an inpatient's chart: a grid of the day by the hour with each active inpatient drug order's doses due, worked out from its frequency by a stated table, and each dose recorded in the side panel as given (time, by the logged-in user), not given or held (with a reason); doses given late and doses missed are marked by stated windows; as-needed orders have no due times. Modelled on KenyaEMR's medication administration and ward packages for OpenMRS 3. The test backend has no medication administration record, so each dose is saved as an encounter with observations linked to its order; nothing is mocked. Spec, mockups, code, a test set-up (`test-backend/`), pure tests and screenshots in `docs/screens/`; checks are written separately from the spec and the module's pull request says what has been run. Its scenarios are not approved by the project owner. |
| [`audit-trail/`](audit-trail/) | **Demonstration.** A page of its own, reached from the app menu, listing who did what and when: who created, changed or voided a patient record, an encounter, an observation or an order, and who logged in or failed to, with filters by user, patient, kind of action and date and a side panel for one event; modelled on PIH's audit app for OpenMRS 3. One tab reads one patient's record from the standard backend (each record's creator, last change and void, and each edit of an observation as old and new value); the other, across all patients and logins, is mocked inside the module and the page says so: the test backend keeps no audit log and no log of logins (tried). Spec, mockups, code, 20 pure tests, a test set-up (`test-backend/`) and screenshots in `docs/screens/`; checks are written separately from the spec and the module's pull request says what has been run. Its scenarios are not approved by the project owner. |
| [`oncology-status/`](oncology-status/) | **Demonstration.** A page in the patient chart for a patient in an oncology programme saying where they stand: the diagnosis with its overall stage (I to IV, with a note), the treatment intent, the current plan (a name, a number of cycles and a cycle length; no drugs or doses) with cycle n of N, the last cycle and when the next is due or overdue, the latest ECOG performance status, and whether the patient is on treatment, in follow-up, in palliative care, lost to follow-up (also worked out by stated rules) or has died; side-panel forms set the diagnosis and the plan, record a cycle given or deferred with a reason, and change the status (a state of the programme's workflow). Modelled on PIH's oncology patient status app and KenyaEMR's oncology app for OpenMRS 3. Read from and saved in the standard backend; nothing mocked. Spec, mockups, code (45 pure tests of its own), a test set-up (`test-backend/`) and screenshots in `docs/screens/`; checks are written separately from the spec (207 pure tests, 24 browser scenarios) and the module's pull request says what has been run. Its scenarios are not approved by the project owner. |
| [`theatre-scheduling/`](theatre-scheduling/) | **Demonstration.** Operating theatre scheduling: a page of its own, reached from the app menu, with one day's theatre list per theatre (bookings by time with the patient, procedure, surgeon and anaesthesia, and how much of each theatre's hours is booked), a case sent into theatre after three sign-in checks and out again, a booking postponed or cancelled with a reason and a postponed one rebooked, and flags for a late start, an overrun and a booking left open; and a page in the patient chart listing the patient's bookings, where a booking is made into a theatre and time slot, refused when it overlaps another in that theatre or of that patient, or (if elective) falls outside the theatre's hours or days. Modelled on KenyaEMR's operation theatre app for OpenMRS 3. The test backend has no theatre module, and its appointments module has no "postponed", no reason with a status and no theatre-clash check (tried), so every booking is mocked inside the module and both pages say so. Spec, mockups, code (pure functions of `src/clinical/` with their tests, a mock data folder), a `try-it.sh` and screenshots in `docs/screens/`; checks are written separately from the spec (322 pure tests, 28 browser tests) and the module's pull request says what has been run. Its scenarios are not approved by the project owner. |
| [`morgue/`](morgue/) | **Demonstration.** Mortuary management: a page of its own, reached from the app menu, with the bodies awaiting admission, admitted (by compartment, with the days held) and released, how many bodies each compartment holds of how many it can, a body admitted to a compartment with its tag number (refused when the compartment is full, the tag is already on a body held, or the time is before the death), and released to the person who collects it (name, relationship, identity document, phone, burial permit; a police case only once the police have cleared it); and a page in the patient chart showing the death as the backend records it and the patient's mortuary record, with admission and release from there. Modelled on KenyaEMR's morgue app for OpenMRS 3 (AMPATH's published morgue app has no working part). The test backend has no mortuary, and its bed management module keeps no capacity and accepts a living patient into a mortuary bed (tried), so every mortuary record is mocked inside the module and both pages say so; only the death is read from the backend. Spec, mockups, code (pure functions of `src/clinical/` with their tests, a mock data folder), a `try-it.sh` and screenshots in `docs/screens/`; checks written separately from the spec (282 pure tests, 23 browser tests). Its scenarios are not approved by the project owner. |
| [`billing/`](billing/) | **Demonstration.** Patient billing, read from and saved in the Docker test backend's billing module: a Cashier page of its own, reached from the app menu (today's bills with five totals, tabs by status, a side panel to open a bill, record a payment and record a waiver with its reason), and a "Bills" page in the patient chart (balance owing, the bills, "New bill" priced by the visit's payer, cash or insurance). The status (pending, partly paid, paid, waived) and every money rule are the module's own, in `src/clinical/`. Spec, mockups, code, a test set-up script and screenshots; its scenarios have not been approved by the project owner. |
| [`billing/`](billing/) | **Demonstration.** Patient billing at the point of care: a page of its own, reached from the app menu, with today's bills (who owes what, paid, waived, the balance), five totals for the day and a filter by status (pending, partly paid, paid, waived, worked out by stated rules from the money, held as whole minor units), a payment of all or part of the balance recorded by mode (refused at 0 and above the balance), and a waiver of the whole balance or part of it with a reason; and a page in the patient chart with the patient's bills and balance owing, where a bill is raised from the price list at the price for the visit's payer (cash, or a made-up insurance scheme with a member number). Modelled on OpenMRS 3's billing app and on the billing apps KenyaEMR and AMPATH publish. Read from and saved in the test backend's billing module (2.5.0, tried); nothing mocked; the backend's own status and money checks are not relied on (tried: it accepts overpayment and leaves a wholly waived bill pending). Spec and mockups only; nothing is built. Its scenarios are not approved by the project owner. |
| [`pharmacy-dispensing/`](pharmacy-dispensing/) | **Demonstration.** Pharmacy dispensing: a page of its own, reached from the app menu, with the prescriptions of the last 90 days (the drug orders of one encounter) to dispense, paused, or all, a search by patient, and a side panel to open a prescription with the patient's allergies and each order's dosage, quantity ordered with its refills, dispensed and left; an order dispensed in full or in part (refused above what is left), as another formulation of the same drug with a type and a reason of substitution, paused or declined with a reason (CIEL's sets), each act kept as a record of who, where and when; and a read-only page in the patient chart with the patient's drug orders, what became of each, and the record of dispensing. Modelled on OpenMRS 3's dispensing app (and AMPATH's copy of it). Read from and saved in the test backend through FHIR (MedicationRequest, MedicationDispense, the order's fulfiller status), tried; nothing mocked; the backend's own checks are not relied on (tried: it accepts a dispense of 0, above the order, of another drug, or after a decline). No stock management. Spec, mockups, a trial script, code (16 pure tests of its own, in `src/clinical/`), a `try-it.sh`, `test-backend/site-settings.json` (nothing needs adding to the test backend) and screenshots in `docs/screens/`; checks are written separately from the spec (372 pure tests, 22 browser tests) and the module's pull request says what has been run. Its scenarios are not approved by the project owner. |
| [`test-backend/`](test-backend/) | What the labour care, HIV care and critical care modules need added to the test backend to be tried: made-up dictionary entries and a site's settings. Kept here from before amendment 1 of the contract, which now lets a module keep these in a `test-backend/` folder of its own (see [Contract 1](#contract-1-with-amendment-1)). None of them has moved them yet. |

## Contract 1 (with amendment 1)

This is a reader's summary. The contract itself is the foundation's reader's copy, [`specs/o4-modules.md` in the public copy](https://github.com/jonathandick/o4-openmrs/blob/main/specs/o4-modules.md): contract 1 and its amendment 1 (a module's own `test-backend/` folder). The authority behind both is the foundation's build, which applies the rules to every module it compiles and names the module, the file and the fault when it refuses one. The build refuses the faults listed under "must not" below; it does not check everything this section says (see [What the rules do not check](#what-the-rules-do-not-check-said-plainly)).

**A module is** a folder with a `package.json`, a `src/routes.json` and a start file. Its `package.json` says which contract it was written for: `"o4Contract": 1`.

**A module may use:**

- React, and react-router's own functions for links, moves and the address.
- OpenMRS 3's framework through its public entry, `@openmrs/esm-framework`: settings, translations, the logged-in user and location, the patient of the chart, and the shared parts of the screen.
- Carbon, the design library OpenMRS 3 uses.
- The foundation's one function for calling the backend, `callBackend` from `@o4/backend`, **from files in `src/data/` only** (and from the module's own `test-backend/` folder, below).
- Ordinary libraries of its own, pinned.

**A module must not** (each is refused by the build and by `lint:module`):

- Import from the foundation's folders by a relative path that leaves the module's folder (`../`), or from the inside of the framework (`@openmrs/esm-framework/...`, or another `@openmrs/esm-*` package).
- Call the backend from anywhere but `src/data/` (or `test-backend/`), by any means: importing `@o4/backend`, the names `openmrsFetch` or `openmrsObservableFetch`, the browser's `fetch` or `XMLHttpRequest`. A thing of the module's own called `fetch` is refused too: choose another name.
- Run a string as code: `eval`, `new Function(...)` or `Function(...)`, or a string handed to `setTimeout` or `setInterval`.
- Use single-spa, draw a router of its own (`BrowserRouter`, `HashRouter`, `MemoryRouter`, `RouterProvider`, `createBrowserRouter`), write to the browser's history (`.pushState`, `.replaceState`), or export a function called `startupApp`.
- Import from its `test-backend/` folder, from any file outside it, a file of `src/data/` included.
- Name no `o4Contract`, or a number the foundation does not support (only the build checks this; `lint:module` does not read `package.json`).

**Clinical logic lives in `src/clinical/`**, as pure functions with tests. A file there that imports React, react-i18next, react-router, anything under `@openmrs/` or `@o4/`, or a file of `src/data/`, is refused. This keeps every clinical rule in one place that can be read and tested without a screen or a server.

**The rules read** every script file in the module's folder except `node_modules`, folders and files whose name starts with a dot, and the module's tests and browser scenarios (`*.test.*`, `*.spec.*`, `*.scenario.*`).

**A module's `test-backend/` folder (amendment 1).** A module may keep, directly in its own folder, a `test-backend/` folder with what it needs from a test backend to be tried: a set-up script and a site's settings for the module.

- Its files may call the backend; every other rule still applies to them. Only that place is exempt: a folder of the same name elsewhere in the module (`src/screens/test-backend/`) is not.
- Nothing in it reaches a site: a file outside it that imports from it is refused.
- The module names what is in it in its `package.json`, both optional, both inside `test-backend/`:

  ```json
  "o4Check": { "setUp": "test-backend/set-up.mjs", "siteSettings": "test-backend/site-settings.json" }
  ```

  The build does not read `o4Check`; only `check:module` does. It builds the site with the settings file loaded after the site's own (in O3's settings-file form, keyed by the module's name, so the module's values win), and runs the set-up script as `node <module folder>/<setUp>` after the build and before the browser scenarios, telling it the backend in `O4_BACKEND_URL`, `O4_BACKEND_USER` and `O4_BACKEND_PASSWORD`. Exit code 0 is a pass; the script must be safe to run twice.

The modules here do not use this yet. Labour care and the HIV care panel keep their set-up and site settings in this repository's top-level [`test-backend/`](test-backend/) folder, and their `try-it.sh` runs the set-up and builds the site with the settings by hand. Their set-up scripts read `OPENMRS_BACKEND`, `OPENMRS_USER` and `OPENMRS_PASSWORD`, not the `O4_BACKEND_*` names `check:module` gives, so moving them is more than moving the files.

### What the rules do not check, said plainly

As the contract's [own section of that name](https://github.com/jonathandick/o4-openmrs/blob/main/specs/o4-modules.md#what-the-rules-do-not-check-said-plainly) says:

- **The allowed list as a whole.** The build refuses the faults named above; it does not compare every import with the may-use list. An import of some other library is not refused, and nothing checks that a module's libraries are pinned.
- **An import by an absolute path** (`/...`). Only a relative path that climbs out of the module's folder is refused.
- **A call hidden inside a library.** The rule on backend calls reads the module's own files, not the libraries it installs.
- **A test for each clinical function.** `check:module` is red when a module has no test file at all; it does not check that each function in `src/clinical/` has one.
- **Types.** No part of the checks type-checks a module.

Checking someone else's module means running their code: their tests, and their set-up script, run on the computer that runs the checks.

## Building a module

Written for a coding agent and for a person; each step ends in something that can be checked. The smallest complete module is the foundation's made-up one (`harness/fixtures/o4-module-made-up`: one screen, one menu entry, one data file, one clinical function, one test, one browser scenario). `labour-care-guide/` is a full-sized one.

### What you need

- A checkout of the foundation beside this repository: the public copy, `git clone https://github.com/jonathandick/o4-openmrs.git`, supports contract 1 with amendment 1. A module's checks run from the foundation, because the build, the test backend and the browser tests' set-up live there.
- Node (the version in the foundation's `.nvmrc`) and Docker.
- In the foundation, once: `npm ci`, then `npm run site-full:install`. That is all the rules and the build need.
- For anything that runs against the test backend (steps 10 and 11): start it with `docker compose -f openmrs/docker-compose.yml up -d` and wait for it with `scripts/openmrs-wait.sh` (which only waits; it starts nothing). The images are public; the first start downloads about 1 GB. `check:module` starts the backend itself when it is not running.

With these alone (the public copy, this repository, Node 22, Docker), `lint:module` and the build in step 10 pass on `hiv-care-panel/`, and its `try-it.sh` (step 11) sets up the backend and serves the site with the module's page in the patient chart. `check:module` has not been run on the modules here; see [What does not work yet](#what-does-not-work-yet).

### 1. Write the spec first

No code before an approved spec. In `<module>/specs/`, write:

- **What the feature must do for its user**, in plain words. If it follows something OpenMRS 3 or a published guide does, say what that is as a statement of what must be true, not "the same as".
- **Numbered acceptance scenarios**, each one something a browser test or a unit test can decide.
- **Clinical rules as a table**, with the source of each row, and "not verified" where the source does not settle it.
- **What is saved** to the backend and which settings a site must give (concepts, encounter types). A module ships no defaults for a site's dictionary.
- **Planted faults**: for each rule that matters, a small wrong change that the checks must catch.
- **Mockups** of every screen and state a user will see, kept in `specs/mockups/`.

Try each thing the spec assumes about the backend against the test backend before the spec is approved. `labour-care-guide/docs/backend-friction.md` records one assumption that was false and what it cost.

### 2. Lay out the folder

```
<module>/
  package.json            name, "o4Contract": 1, peerDependencies
  src/routes.json         what the module adds to a site
  src/index.ts            the start file: exports what routes.json names
  src/settings.ts         the settings a site gives the module
  src/data/               the only files that call the backend
  src/clinical/           pure functions, with their tests
  src/screens/            React components; no backend calls
  translations/en.json    every text a user reads
  specs/                  the spec, its amendments, mockups
  docs/backend-friction.md  awkward spots met in the backend
  test-backend/           optional: set-up script and site settings for the checks (amendment 1)
```

### 3. `package.json`

```json
{
  "name": "@o4-modules/<name>",
  "version": "0.1.0",
  "private": true,
  "license": "MPL-2.0",
  "type": "module",
  "main": "src/index.ts",
  "browser": "dist/o4-modules-<name>.js",
  "source": true,
  "o4Contract": 1,
  "peerDependencies": {
    "@o4/backend": "*",
    "@openmrs/esm-framework": "11.x",
    "react": "18.x",
    "react-i18next": "16.x"
  }
}
```

The module installs none of the peer dependencies. The build supplies them.

A module with a `test-backend/` folder adds `"o4Check": { "setUp": "test-backend/set-up.mjs", "siteSettings": "test-backend/site-settings.json" }` (either may be left out) so that `check:module` runs its set-up and builds with its settings; see [Contract 1](#contract-1-with-amendment-1).

### 4. `src/routes.json`: what the module adds

- **A screen** is a page of the module's own, at its own address:

  ```json
  { "o4Routes": [{ "path": "my-module", "component": "myScreen" }] }
  ```

  It appears at `/openmrs/spa/my-module`. A screen has the top bar. It has the left menu only if it asks the framework for it (`useLeftNav`), as an OpenMRS 3 page does.

- **A piece** is something added to a page that is not the module's own: a menu entry, a button, a panel in the patient chart. It is declared under `extensions`, exactly as an OpenMRS 3 module declares one, naming the slot it goes in:

  ```json
  { "extensions": [{ "name": "my-entry", "slot": "help-menu-slot", "component": "myEntry" }] }
  ```

  `labour-care-guide/src/routes.json` shows an entry in the patient chart's left menu and the page it opens.

### 5. `src/index.ts`: the start file

It exports each `component` that `routes.json` names. A screen is an ordinary React component. A piece is made with the framework's `getSyncLifecycle` or `getAsyncLifecycle`. It also declares the module's settings (`defineConfigSchema`) and exports `importTranslation`. There is no start function: set-up runs when the file is first loaded. Copy `labour-care-guide/src/index.ts` and change the names.

### 6. `src/data/`: everything the module asks of the backend

```ts
import { callBackend } from '@o4/backend';

export async function loggedInUserName() {
  const session = await callBackend('/ws/rest/v1/session');
  return session?.user?.person?.display;
}
```

`callBackend(path, { method, body, signal })` returns what the backend answered, read as JSON, and throws when the answer is not a success. The data folder knows the backend's shapes; it hands the screens plain values under the module's own names. Write every awkward spot (many calls for one screen, logic the backend should own) in `docs/backend-friction.md`.

### 7. `src/clinical/`: the rules

Pure functions: values in, values out, no clock read inside, no imports from React, the framework or the data folder. Where the spec has a table, keep it as a table in the code (`labour-care-guide/src/clinical/alert-table.ts`), so a clinician can compare the two side by side.

### 8. `src/screens/`

React components using Carbon. They call the data folder and the clinical functions, and never the backend. Every text goes through the translation function.

### 9. Tests and browser scenarios

Write them from the spec, not from the code, and where practical in a different session from the one that writes the code. The foundation's command finds them by name:

- **Tests**: files named `*.test.ts` (or `.js`, `.tsx`, `.jsx`, `.mjs`). They import `describe`, `it` and `expect` from `vitest`. No site, no backend.
- **Browser scenarios**: files named `*.scenario.ts` (or `.js`). They import `test` and `expect` from `@playwright/test`. They run against the full site built with the module and the Docker test backend, starting logged in as its admin; `page.goto('my-module')` opens the module's screen. Each makes its own made-up patient.

A module with no test, or no browser scenario, is red.

### 10. The three commands

All run from the foundation's folder. Use them in this order; each is slower than the one before.

| Command | What it does | Time |
| --- | --- | --- |
| `npm run lint:module -- <module folder>` | The contract's rules on the module's files, with the build's own functions. No site, no build, no backend. It does not read `package.json`, so it does not check the contract number. | about a second |
| `node packages/assemble/bin/o4-assemble.js build --site sites/reference-48 --o4-package "<name>=<module folder>"` | Builds the full reference site with the module into `sites/reference-48/dist`. Refuses a module that breaks the contract, naming the file and the fault, and writes nothing. No backend needed. | under a minute to a few minutes |
| `npm run check:module -- <module folder>` | All of it: the rules, the build (with the module's `o4Check` site settings, if named), the set-up (if named), the smoke test, the module's tests, its browser scenarios. Red when any part is red. Starts the Docker backend if it is not running. | longer |

Never change a test, scenario or rule to make a module pass. If a check is wrong, say so and leave it red.

### 11. See it running

After the build above: `PORT=4300 npm run site-full:serve` in the foundation, then open `http://localhost:4300/openmrs/spa` and log in as the test backend's admin (the backend must be up, as in "What you need"). A module that needs dictionary entries or settings has a set-up for the test backend: under amendment 1 in its own `test-backend/` folder, named in `o4Check`, which `check:module` runs; the modules here still keep theirs in this repository's `test-backend/<module>/`, and `labour-care-guide/try-it.sh <foundation folder>` (or `hiv-care-panel/try-it.sh`) runs the set-up, builds the site with the module's settings and serves it.

### 12. What a site must give

A module names the settings it needs (`src/settings.ts`) and a site supplies them: the concepts and encounter types of that site's own dictionary. `test-backend/labour-care-guide/site-settings.json` is an example.

## Rules of this repository

- **No patient data.** Synthetic data only, everywhere. If something that looks like real patient data appears, stop and say so.
- **Spec before code**, with mockups for anything a user will see.
- **Never weaken a check to get green.** A flaky check is a failing check.
- **Scenarios come from the spec, not from the code.**
- **Checks run against the foundation's Docker test backend.** A public demo server never decides pass or fail.
- **Written for outside readers**: no personal names, emails or links to private conversations.

## What does not work yet

- **A module cannot check itself alone.** Its checks need the foundation's checkout beside it. This ends when the foundation is published as packages with versions.
- **The modules' tests are not yet in the form step 9 describes, so `check:module` is red on them.** Labour care's and the HIV care panel's tests are written for Node's own test runner (`node:test`): in `src/clinical/*.test.ts`, and in `checks/clinical/*.test.mts`. `check:module` runs `*.test.{js,jsx,mjs,ts,tsx}` with Vitest, which finds no suite in the first and does not look at `.mts` files. Tried on `hiv-care-panel/` with the public copy: its 10 tests pass under Node's runner, and the same file fails under `check:module`'s Vitest setting with "No test suite found". Until they are moved, run them by hand as each module's `checks/README.md` says.
- **The modules here do not use `o4Check` yet.** Their test set-up and site settings are in the top-level `test-backend/`, run by their `try-it.sh`, and their set-up scripts read different environment variables from the ones `check:module` gives (see [Contract 1](#contract-1-with-amendment-1)). Their browser scenarios are written for the site `try-it.sh` serves on port 4300 after that set-up, not for the one `check:module` serves.
- **Type-checking is not part of the checks.** Labour care's `src/clinical/` and `src/data/` were type-checked once by hand, strictly, and were clean; its screens are compiled but have not been type-checked.
- **A module is named by its folder.** Publishing modules with version numbers, and a site naming a module by version, is a later step.
- **Contract 1 is new.** Its allowed list was drawn from very few modules. Each new one will show what is missing.

## Licence

MPL 2.0 with the OpenMRS Healthcare Disclaimer. See [`LICENSE`](LICENSE).
