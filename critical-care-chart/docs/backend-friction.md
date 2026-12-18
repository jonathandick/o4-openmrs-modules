# Backend friction: Critical care chart

Awkward spots met in the OpenMRS backend while building this module. Each is something the module works round today; none is fixed by changing the backend.

- **One call reads everything, and it grows.** The chart is one `GET /visit/<id>` with every encounter and every observation (spec B8). A week of hourly entries is hundreds of encounters in one answer, and the page asks again every ten seconds. Not measured. A ward that watches several patients would want the backend to give an hour-by-hour summary of a visit.
- **The page finds out about a discharge by asking.** There is no event to listen to, so the page polls: the active visit every three seconds, the whole chart every ten.
- **"Admitted" is the module's reading of encounters** (rule A1). The backend has admission and discharge encounter types and emrapi's own list of admissions, but the REST API offers no "is this patient admitted" for one patient that the module can use without emrapi.
- **The backend does not close a chart after discharge** (B3): an encounter can still be added. The module refuses, and a second client of the same backend would not.
- **The backend does not police a coded answer** (B9): any concept can be saved as the answer to level of consciousness. The module shows such a value by its dictionary name and never counts it (rule D2).
- **The dictionary's limits are read, not told.** A refused number gives only a code (`error.value.outOfRange.high`), no value and no limit. The module reads `lowAbsolute`, `hiAbsolute` and `allowDecimal` of every number concept when a form opens (27 concepts is up to 8 calls) and refuses as typed.
- **The test backend's copies of the vital signs do not have CIEL's limits** (B12): pulse 0 to 230, temperature 25 to 43, SpO2 accepting decimals. The module reads what the site has.
- **Making a concept twice answers HTTP 500.** The set-up looks before it makes.
- **A concept's mapping needs its reference term made first**, and a reference term is found by source and code, not by a fixed id; the set-up searches then makes.
- **An observation's time can be before its encounter's, and before the visit's start** (B15); only the encounter is checked against the visit. The module refuses a time before the chart's start itself.
- **No one can correct a value** (B17): the backend does not list voided observations. Left out of this version.
- **"Who recorded it"** is the encounter's provider; a user with no provider (the test backend's `admin`) has none, so the module falls back to the user who saved the encounter (`auditInfo.creator`).
