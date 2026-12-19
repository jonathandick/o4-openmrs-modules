# Backend friction

- The reference application's backend has no theatre module; KenyaEMR's theatre app needs Bahmni's operation theatre module on the server.
- The appointments module's conflicts call finds a patient booked twice and a booking outside a service's hours, but not two patients in one location at once; and its search ignores `locationUuid`.
- The appointments module accepts any status change in any order and keeps no reason with it; "Postponed" is not a status.
- A location's tags must be given by uuid when it is made through REST; a tag given by name fails with HTTP 500, not a message.
- Appointment times come back as milliseconds, not in the ISO form they were sent in.
