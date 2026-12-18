# Backend friction: HIV testing services

Awkward spots met in the standard backend (OpenMRS reference application 3.8.0, Docker test backend). Nothing in the backend was changed.

- **The backend accepts what a clinician would not want.** An encounter dated before the patient's birth, and a coded answer that is not on the question's list. The module refuses the first in the form (`dateRefusal`) and reads past the second (any answer other than the configured reactive / non-reactive one is shown by name and does not count).
- **A Boolean observation reads back as a "True" or "False" concept** with no mapping, while the backend's own settings name them by numeric id. The module never reads "tested before" or "consent" back.
- **"Due for retest" and "linked" are worked out in the browser for one client.** A clinic list would have to repeat this for every client; it is logic the backend could own.
- **One page is two calls** (encounters with their observations, programme enrolments), plus one concept read per listed answer when a form opens.
- **Linkage later is a pairing by time.** A linkage answer, its date and its reason are separate observations; the module pairs them by equal `obsDatetime` (the later "Record linkage" gives its observations one shared time). A backend that grouped them (an obs group) would remove the guess.
- **A concept made twice answers HTTP 500**, so the test set-up looks first.
- **Dates and time zones.** An encounter is saved at the current time (date today) or 12:00 on the browser's clock (a past date), written with the browser's offset, and read back on the browser's calendar. The checks run the browser in Africa/Nairobi against a backend in UTC and it held.
