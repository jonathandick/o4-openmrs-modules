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
| [`critical-care-chart/`](critical-care-chart/) | **Demonstration.** An hourly observation chart for a critically ill adult inpatient, on the patient chart, with a running fluid balance; modelled on AMPATH's and KenyaEMR's critical care pages. Spec and mockups only; its scenarios have not been approved by the project owner. |
| [`hiv-care-panel/`](hiv-care-panel/) | **Demonstration.** A page in the patient chart summarising a patient's HIV care (enrolment, latest results, viral load history, current ARVs, next appointment), modelled on the care panels AMPATH and KenyaEMR built, read from the standard backend. Spec and mockups only; its scenarios are not approved by the project owner. |
| [`hiv-testing-services/`](hiv-testing-services/) | **Demonstration.** Recording an HIV test in the patient chart: pre-test details, a screening and a confirmatory rapid test with the final result worked out by a stated rule, the result given and linkage to care, and a page of the client's past tests saying plainly whether a retest or linkage is due; modelled on AMPATH's HIV testing services app. Spec and mockups only; its scenarios are not approved by the project owner. |
| [`test-backend/`](test-backend/) | What a module needs added to the test backend to be tried: made-up dictionary entries and a site's settings. Kept outside the module, because a module's own files may not call the backend except from `src/data/`. |

## Contract 1

This is a reader's summary. The authority is the foundation's build, which enforces every line below and names the module, the file and the fault when it refuses one.

**A module is** a folder with a `package.json`, a `src/routes.json` and a start file. Its `package.json` says which contract it was written for: `"o4Contract": 1`.

**A module may use:**

- React, and react-router's own functions for links, moves and the address.
- OpenMRS 3's framework through its public entry, `@openmrs/esm-framework`: settings, translations, the logged-in user and location, the patient of the chart, and the shared parts of the screen.
- Carbon, the design library OpenMRS 3 uses.
- The foundation's one function for calling the backend, `callBackend` from `@o4/backend`, **from files in `src/data/` only**.
- Ordinary libraries of its own, pinned.

**A module must not:**

- Import from the foundation's folders by path, or from the inside of the framework (`@openmrs/esm-framework/...`, or another `@openmrs/esm-*` package).
- Call the backend from anywhere but `src/data/`, by any means: `callBackend`, `openmrsFetch`, `fetch` or `XMLHttpRequest`.
- Run a string as code: `eval`, `new Function`, or a string handed to `setTimeout` or `setInterval`.
- Use single-spa, draw a router of its own, or write to the browser's history directly.

**Clinical logic lives in `src/clinical/`**, as pure functions with tests. Files there import nothing from React, the framework or `src/data/`. This keeps every clinical rule in one place that can be read and tested without a screen or a server.

**What the rules leave out, said plainly.** The rule on backend calls reads the module's own files. It does not follow a call hidden inside a library the module installs, and it does not read the module's test files.

## Building a module

Written for a coding agent and for a person; each step ends in something that can be checked. The smallest complete module is the foundation's made-up one (`harness/fixtures/o4-module-made-up`: one screen, one menu entry, one data file, one clinical function, one test, one browser scenario). `labour-care-guide/` is a full-sized one.

### What you need

- A checkout of the foundation that supports contract 1, beside this repository. A module's checks run from the foundation, because the build, the test backend and the browser tests' set-up live there.
- Node (the version in the foundation's `.nvmrc`) and Docker.
- In the foundation, once: `scripts/openmrs-wait.sh` (the test backend is up), `npm ci`, `npm run site-full:install`.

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
| `npm run lint:module -- <module folder>` | The contract's rules on the module's files. No site, no build. | about a second |
| `node packages/assemble/bin/o4-assemble.js build --site sites/reference-48 --o4-package "<name>=<module folder>"` | Builds the full reference site with the module. Refuses a module that breaks the contract, naming the file and the fault. | minutes |
| `npm run check:module -- <module folder>` | All of it: the rules, the build, the smoke test, the module's tests, its browser scenarios. Red when any part is red. | longer |

Never change a test, scenario or rule to make a module pass. If a check is wrong, say so and leave it red.

### 11. See it running

After the build above: `PORT=4300 npm run site-full:serve` in the foundation, then open `http://localhost:4300/openmrs/spa` and log in as the test backend's admin. A module that needs dictionary entries or settings has a set-up for the test backend in `test-backend/<module>/`; `labour-care-guide/try-it.sh <foundation folder>` does all of it for that module.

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

- **The public copy of the foundation is older than contract 1.** Building and checking a module needs a foundation checkout that has the contract, `callBackend` and `check:module`. Until a newer public snapshot includes them, the steps above cannot be followed with the public copy alone.
- **A module cannot check itself alone.** Its checks need the foundation's checkout beside it. This ends when the foundation is published as packages with versions.
- **Labour care's checks are not yet in the layout step 9 describes.** They are in `labour-care-guide/checks/`, written for Node's own test runner, and are run by hand as that folder's README says. Moving them under `check:module` is in progress.
- **Type-checking is not part of the checks.** Labour care's `src/clinical/` and `src/data/` were type-checked once by hand, strictly, and were clean; its screens are compiled but have not been type-checked.
- **A module is named by its folder.** Publishing modules with version numbers, and a site naming a module by version, is a later step.
- **Contract 1 is new.** Its allowed list was drawn from very few modules. Each new one will show what is missing.

## Licence

MPL 2.0 with the OpenMRS Healthcare Disclaimer. See [`LICENSE`](LICENSE).
