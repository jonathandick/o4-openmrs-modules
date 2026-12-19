# Backend friction met while building the audit trail

- **No audit log, across patients or of logins.** Nothing the core API offers lists who did what across patients, or who logged in. "All activity" is therefore mocked (see the spec, "What production would need").
- **Many calls for one patient's record.** One patient, one encounter search (paged), one observation read per encounter (paged), one care-setting list, one order read per care setting (paged), and one read per user named in the audit fields. A long record means hundreds of calls before anything shows.
- **Encounters of a patient, voided ones too, only through the free-text search.** `GET /encounter?patient=<id>` leaves voided encounters out whatever `includeAll` says; `GET /encounter?q=<patient's ID>&includeAll=true` finds them, with other patients whose name or ID contains the text, so each is filtered back by `patient:(uuid)`. A patient with no ID cannot be searched this way.
- **An order's `display` has no tidy description.** For a free-text order it reads "(NEW) Acetaminophen: <dosing instructions>"; the page shows it as given (spec choice B1).
- **Order reads need a care setting,** so a patient's orders take one read per care setting.
- **`auditInfo` keeps only the last change,** and a void overwrites it; an observation's edit is a void of the old one and a new one naming it.
- **Users:** the creator, changer and voider come as a uuid and a username in `display`; the person's name needs a read of the user.
