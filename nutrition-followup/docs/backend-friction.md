# Backend friction: Nutrition follow-up

Awkward spots met in the standard backend (OpenMRS reference application 3.8.0, Docker test backend). Nothing in the backend was changed.

- **MUAC is in cm with no limits** (CIEL 1343); nutrition staff measure in mm. The module converts both ways (`Math.round(value * 10)` on reading) and guards the range itself (rule M1).
- **The backend accepts an encounter dated before the patient's birth.** The module refuses it in the form (rule M2).
- **Encounters of one type per call.** The backend does not list two types in one call, so one page is three calls (admission, visit, discharge), plus the birth date when a form opens.
- **Episodes, flags and the cured criteria are worked out in the browser for one child.** A clinic list (children due today, defaulters) would repeat this for every child: logic the backend could own.
- **A record on the same day as the one before it.** Records are encounters with a date and a time; a discharge dated the day of the latest visit must sort after it (rule E1), so a record is saved at least a minute after the child's latest record.
- **O3's own Vitals & Biometrics header shows the module's weight and MUAC** as the child's latest vitals, because the module uses the same CIEL concepts (5089, 1343) outside a visit. Seen in the screenshots; whether that is wanted is a question for a clinician.
- **A concept made twice answers HTTP 500**, so the test set-up looks first.
