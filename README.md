# O4 modules

Features for [O4](https://github.com/jonathandick/o4-openmrs), an idea for the next OpenMRS frontend. Each feature is a module in a folder of its own here. A site adds a module by naming it in its module list; O4 compiles it into the site's one application.

Early and unfinished. **Not affiliated with or endorsed by OpenMRS.** Not for use with real patients: everything here runs on synthetic data only.

## How a module is made

1. A spec in the module's `specs/` folder says what the module must do, with acceptance scenarios. For anything a user will see, it comes with mockups of the screens. A person approves it before any code is written.
2. Checks are written from the spec.
3. Coding agents write the module against those checks.

A module uses only what O4's module contract allows. Only the files in its `src/data/` folder may call the backend; its screens may not.

## Modules

| Module                                                         | What it does                                                                                          | State                          |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------ |
| [Report a problem](report-a-problem/specs/report-a-problem.md) | A user says what is wrong on a screen; the app adds what is needed to act on it, and no patient data. | Spec drafted, not yet approved |

## Licence

MPL 2.0. See `LICENSE`.
