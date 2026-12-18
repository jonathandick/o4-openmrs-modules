# Backend friction met while building

- **The encounter list answers at most 100 rows** (HTTP 500 "Administrator has set absolute limit at 100" for `limit=200`). The data folder pages with `startIndex`.
- **No grouping of encounters into an episode of care:** the browser works it out (rule E3).
- **"Overdue" and "suicide risk to review"** are worked out for one patient at a time; a caseload list would have to repeat it for every patient.
- **A coded answer that is not on the question's list is accepted** and **an encounter dated before the birth is accepted** (see the spec): the module guards both.
- A site's settings for the module are logged as "Unknown config key ... Ignoring" in the browser console when the settings file is loaded before the module declares its schema; the values are used all the same.
