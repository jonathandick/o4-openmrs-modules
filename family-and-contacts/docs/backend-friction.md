# Backend friction: Family and contacts

Awkward spots met in the standard backend while building this module. Nothing is mocked.

- **A relationship's end date in the future, a second identical relationship, a result dated in the future and a coded answer not on the question's list are all accepted by the backend.** The module guards each: it refuses a future end date and a repeat relationship in its forms (F6, F2), treats a future end date it reads as current (K4), and ignores a future-dated or off-list result (T6).
- **A relationship of a person to themselves is refused with HTTP 500, not 400.** The module never offers it (F3).
- **`isPatient` is in a custom view but not in `v=full`;** a patient's `display` inside a relationship starts with their identifier, so the name is read from `preferredName`.
- **A relationship type, once used, cannot be purged through REST, only retired.** The test set-up makes "Partner" with a fixed id (tried: the backend accepts it), so running the set-up twice is safe; trying other types leaves them behind, retired.
- **Many calls for one page.** One call lists the relationships (page after page of 50). Then one call per contact who is a patient (identifier), and, when the patient is in HIV care, two per counted contact who is a patient (results and enrolments). A patient with many contacts makes many calls. "Due for a test" is worked out here for one index patient at a time; a clinic's list of contacts due would have to repeat it for every patient. This is logic the backend could own (a report).
- **The backend gives the contact's results to any user who may read observations,** so the page's rule that only counted contacts are read (T0) is the module's own discipline, not the backend's (see C8 in the spec).
- **Saving someone not registered takes two calls** (the person, then the relationship), with no transaction: when the second is refused the module voids the first, and says so when even that fails.
