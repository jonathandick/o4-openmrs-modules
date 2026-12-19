# Backend friction

What the test backend did that the module had to work around or leave to a later version. The first seven are from the spec's own trials; the last was found while building.

- Recording a person as deceased needs a cause (coded or not); the death date may be left empty.
- The bed module accepts any number of patients in one bed and a living patient in a mortuary bed; it has no capacity.
- `POST /beds/<id>` without an encounter fails with HTTP 500 (a null pointer), not a message.
- A bed type's display name is limited to 10 characters.
- A visit cannot be ended before the time its bed assignment ended; deleting the assignment ends it at "now", so a release recorded for an earlier time cannot end the visit at that time.
- `GET /bedPatientAssignment?patientUuid=` answered nothing for a patient in a bed; `GET /beds?patientUuid=` did.
- A queue's service must be a member of the configured queue service set; nothing says which set without reading the settings.
- **Setting a person back to not dead needs `deathDate: null` too.** `POST /person/<uuid>` with `{ "dead": false }` alone answers 200 and the person still reads `dead: true` with the same death date (tried on 19 Dec 2026, on the Docker test backend, 3.8.0). `{ "dead": false, "deathDate": null }` works; the non-coded cause then stays in the record, as the spec says.
