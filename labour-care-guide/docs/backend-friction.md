# Backend friction: Labour care

Awkward spots met in the OpenMRS backend while building this module. Each is something the module works around today; none is fixed by changing the backend.

## From the spec, before anything was built

- The test backend's dictionary lacks most intrapartum concepts and a labour encounter type. They are added as test data (`test-backend/labour-care-guide/`).
- The REST API has no "this labour" to hang observations on. The record is "the 'Labour care' encounters of this visit", so two labours in one visit cannot be told apart, and a record started in the wrong visit cannot be moved.
- Reading one record is one call per page of encounters with their observations, voided ones included; a long labour is some hundreds of observations.
- Alerts are worked out in the browser on every reading. A second screen (a ward list) would have to repeat that for every woman; this is clinical logic the backend could own.
- Amniotic fluid needs one coded answer with six values (I, C, M+, M++, M+++, B); urine is two observations shown in one cell.

## Met while building the first slice

- **Encounters cannot be asked for by visit and type together.** `GET /ws/rest/v1/encounter` takes the patient and the encounter type; the visit is not a filter. The module reads every "Labour care" encounter the patient has ever had, 50 at a time, and picks out this visit's in the browser. A woman with several past labours makes every reading slower.
- **Three calls to show one record, and a fourth to save.** The active visit, then the encounters, on every opening and after every save; a save first asks the session who is logged in and where (the provider and location are not filled in by the backend from the session), then posts the encounter.
- **"Who recorded it" needs an encounter role.** An encounter's provider cannot be saved without a role. The module has a setting for it whose default is the role "Unknown" that every OpenMRS ships with. A site may want "Midwife"; the backend has no role that means "the person who typed this".
- **The header is observations.** Parity, labour onset and ruptured membranes are not facts the backend has a place for; each is an observation in the first encounter, and "is there a record?" is answered by looking for one particular observation (the time active labour was diagnosed).
- **A coded answer needs a concept of its own for every choice.** "Spontaneous", "induced", and three states of the membranes are five dictionary entries and five settings. The Guide's letter codes (rows 1 to 10) will each need the same.
- **A date and time is written in a form of its own.** The REST API takes `2026-12-12T06:00:00.000+0000`. The usual form ending in `Z` was not tried; the module writes the form the API documents.
- **The time on an observation is the tablet's.** The time of observation is typed on the device and the backend stores it as given. The backend's own clock decides the encounter's time. If the two clocks differ, the module can refuse a true time as "in the future", or the backend might refuse one the module allowed; the second was not seen and not tried.
- **Adding a concept needs the ids of the datatype and class.** The set-up script looks them up by name first, since their ids are the backend's own.

## Met while building the rest of the module

- **The backend does not list voided observations or voided encounters.** Tried on the Docker test backend (OpenMRS 2.x REST): `GET /encounter` and `GET /obs` with `includeAll=true`, `voided=true` or `includeVoided=true` return only what is not voided; an encounter's `obs` and `allObs` leave out voided observations; the visit's `encounters` too. Only a request for one observation or encounter by its id returns it once voided. The approved spec says the record is built from the encounters "including voided observations"; that cannot be done by a search. The module works round it: before it voids anything it writes the ids down, as observations in an encounter of a second type ("Labour care corrections", a new setting `correctionsEncounterTypeUuid`, one text concept `voidedObservation`), and reading asks for each id. A record marked started in error is read back the same way, so a reading costs one request for every voided observation of the visit. If the backend could list voided observations of a visit, or kept the voided ones in the encounter's rep behind a flag, both the second encounter type and the requests go.
- **Voiding a whole record is many calls.** Marking a record started in error is one write of the ids, one call to void each observation, then one call to void each encounter (the reason is saved on both). If it stops half way the record is half voided; the panel says the record was not ended and the same save can be tried again.
- **Who voided it is nested differently on an observation and on its audit information.** `voidedBy` with the person's name is on the observation itself; inside `auditInfo` the same user has no person.
- **Coded rows are saved as text.** The Guide's letter codes (`Y`, `N`, `M+++`, `5/5`) are saved as text observations holding the code as written, not as coded answers. A coded concept needs one dictionary entry for each answer, about forty for the Guide's rows; a site that wants them as coded answers maps the module's settings to such concepts and the module would need a mapping from code to answer. Only how the record ended is coded (four answers).
- **A transfer and a birth are told apart by the answer, not by a place of their own.** The backend has no "ended" for a labour; the ending is one coded observation with a time.
- **"Due" is read from the last observation of each row,** so a long labour with some hundreds of observations is walked in the browser each time the grid is drawn.
