# Backend friction met while building

- **No record of a dose given** in the core API (no FHIR `MedicationAdministration`, no REST resource): each dose is saved as an encounter with observations linked to the order, and needs three made-up concepts and an encounter type.
- **The test backend already holds two of the dictionary entries the spec said it lacks:** CIEL 168097 "Surgery planned" and 168096 "Suspected intolerance to drug" exist under their own ids (`c5362f75-7d83-42e2-9962-0bd62059afa9`, `ad710bc3-0402-43f1-b9cf-416045568b13`), each with a CIEL mapping, not under the id CIEL's number padded with "A"s would give. Making them again fails (HTTP 500, duplicate name). The set-up finds a concept by its CIEL mapping and the site settings name these two ids.
- **Dose units come spelled out** ("Milligram"); the data folder shortens the common ones ("mg") for the screen.
- **The encounter list answers at most 100 rows**; the data folder pages. The order list the same.
- `status=active` lists an order scheduled to start later: the start is worked out from `scheduledDate`.
- Due times, windows, late and missed are worked out in the browser for one patient; a ward's list would have to repeat it per patient. This is logic the backend could own.
