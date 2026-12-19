# Backend friction

What the Docker test backend (OpenMRS 2.8.10, FHIR module 4.3.0) did that the module had to work around or leave to a later version. The first lines are from the spec's own trials; the later ones were found while building.

- `MedicationDispense` is accepted with any quantity (0, below 0, above the order), any drug, no reason, no prescription, no performer, and on a declined or stopped order. The module refuses all of these itself (R1, R3, R4).
- The fulfiller status is separate from the dispensing events and must be set by the client after each one; `COMPLETED` changes the request's `status`, `ON_HOLD` and `DECLINED` do not; only `valueCode: null` clears it.
- **The fulfiller status can be set only by `PATCH` with `application/merge-patch+json`.** `PATCH` with `application/json` answers 400, `PUT` of the MedicationRequest answers 400 ("does not know how to handle PUT"), a method override header does nothing, and a REST `POST /order/<uuid>` is refused. The foundation's `callBackend` cannot send `PATCH` or choose the content type, so `setFulfillerStatus` calls the framework's `openmrsFetch` for this one request.
- The framework adds `?_summary=data` to every FHIR path, so a browser check that makes a FHIR call fail must match a query string.
- `encountersWithMedicationRequests&status=ACTIVE` keeps encounters whose orders are all finished in the module's terms (declined, or past their duration); the module reads without `status`.
- `MedicationRequest?patient=…&status=active` answers HTTP 500.
- FHIR date-times need `+00:00`, not `+0000`.
- A MedicationRequest names its drug, not the drug's concept: a second call (`Medication/<uuid>`) is needed to list the formulations for a substitution.
- The patient comes as "<name> (<type>: <identifier>)" in one `display` text, which the module splits.
- A FHIR `POST` answers with the created resource only sometimes; the module does not rely on the saved event's id.
- The reference site also builds O3's own dispensing app, so the app menu holds two links named "Dispensing".
