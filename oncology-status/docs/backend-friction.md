# Backend friction met while building

- **`person:(preferredName:(display))` fails with HTTP 400 when the person is also a patient** (the backend converts the person to a patient, whose resource has no `preferredName`), and `person:(display)` then starts with the patient's identifier. The data folder reads `person:(personName:(display))`.
- **A programme's workflows cannot be made with the programme;** each workflow and each state is its own call (`POST /workflow`, `POST /workflow/<id>/state`). Once used, none of the programme, workflow, states, encounter type or concepts can be purged through REST, only retired.
- **The backend accepts a programme state dated in the future, and then refuses an earlier change** ("You can't change out of a state that has an end date already"). The module refuses future dates and ignores future states.
- **The backend accepts a second open enrolment in the same programme.** The module reads the latest.
- **A terminal state completes the enrolment but does not mark the person dead,** and marking the person dead does not complete the enrolment. The module reads both.
- **Many calls for one page:** enrolments, the module's encounters page after page, ECOG observations page after page, the last encounter, the person, and one call per concept in two lists. Cycle counting, due dates, overdue and lost to follow-up are worked out in the browser for one patient at a time; a programme's list of patients overdue or lost would have to repeat it for every patient. This is logic the backend could own (a report).
