# Spec: Report a problem

Status: **draft, waiting for the project owner's approval.** Written on 17 Dec 2026. Nothing is built. It is written for contract 1 of the O4 module contract.

## Purpose

A nurse, clinician or clerk sees something wrong on a screen: a button that does nothing, a list in the wrong order, a field that is missing. Today the way to say so is outside the software: tell a colleague, write to whoever supports the site, wait. The person who has to fix it then asks which screen, which version, what was clicked.

This module puts "Report a problem" inside the app. The user says what is wrong in their own words. The app adds what a person or a coding agent needs in order to act on it: which screen, which version of which modules, what the app itself recorded as going wrong. No patient data is added.

It is the first half of a loop. The second half, in which a report becomes a draft change for a person to approve and an agent to build, is a later spec. This one is written so that the second half is possible: a report is exact enough to work from without asking the reporter anything.

## Three questions for the project owner: answered

**Answered on 17 Dec 2026: the recommended way in each.** No picture; the open patient's name stops a report; with no address set, the user is given the report to pass on. Each question is kept below with its reasons. The scenarios are not yet approved.

### 1. Is a picture of the screen sent with a report?

- **A. No picture** (recommended for this first version). A report holds words and the facts listed below. Nothing a patient could be recognised by leaves the screen.
- **B. A picture, when the user ticks a box each time.** Far more useful for anything about looks: "the button is cut off" needs no words. But most screens in an EMR show a patient's name, age and conditions, so most pictures would carry patient data out of the EMR to wherever reports go. A tick box moves that decision to a busy user.

A makes reports about layout harder to act on. I recommend it because the other choice makes this module something a site must think hard about before switching on, and the first version should be one a site can add without that.

### 2. When the user has typed the name or identifier of the patient whose chart is open, is sending stopped, or only warned about?

On a patient's chart, the module knows that patient's names and identifiers and can look for them in what the user typed.

- **A. Stopped** (recommended). The words found are shown, and "Send" stays off until they are removed.
- **B. Warned.** The same message, with "Send anyway".

A will sometimes stop a harmless report: a patient whose family name is also an ordinary word. The user then rewords one sentence. B lets a real name through whenever the user is in a hurry, which is when reports are written.

Either way this catches only the patient whose chart is open. A name typed from a list or a search result is not caught; the form says "do not include patient names or identifiers" at all times.

### 3. Where does a report go when a site has set nowhere for it to go?

A site names an address that reports are sent to (below). A site that has just added the module has not done that yet.

- **A. The user is given the report to pass on** (recommended): the full text on screen, with "Copy" and "Download". They send it the way the site already asks for help: email, a message, a ticket.
- **B. The entry is not shown** until the site sets an address.

A works on the day the module is added, with nothing else to run, and it is how a small site with no support system would use it for good. B avoids a half-working feature, at the price of the module doing nothing until someone sets up a place to receive reports.

## Words

- **Report:** what the user wrote, with the facts the app added, in one document.
- **Report address:** an address the site sets, to which reports are sent. What listens there is the site's business: something that files a ticket, sends an email, or keeps a folder.
- **Address pattern:** the address of the page with everything that could point at a person taken out. `…/patient/8673ee4f-e2ab-4077-ba55-4980f408773e/chart/Vitals?visit=…` becomes `…/patient/{id}/chart/Vitals?visit`.
- **The dialog:** the form that opens over the page.

## What the user sees

1. **An entry in the help menu.** The "?" in the top bar holds "Report a problem", on every page, for anyone logged in. It is not there when logged out.
2. **A dialog over the page.** Choosing the entry opens a dialog. The page underneath is not changed and nothing on it is lost, including a form that is open and not yet saved.
3. **Two boxes.** "What went wrong?" must be filled. "What did you expect to happen?" may be left empty. Each takes up to 2,000 characters and shows how many are left.
4. **A standing notice:** "Do not include patient names or identifiers."
5. **"What will be sent".** A part of the dialog the user can open shows the whole report, exactly as it will leave, before sending. Nothing is sent that is not shown there.
6. **Send.** After a report is accepted, the dialog shows "Report sent", a short reference code, and a line of the site's own wording if it has set one (for example who will read it). The same code is in the report.
7. **When sending fails,** the dialog says so, keeps what was typed, and offers "Try again", "Copy" and "Download". A report is never lost without the user being told.
8. **Closing with something typed** asks "Discard this report?". Closing with nothing typed, or after sending, asks nothing.

## Mockups

Drawn before anything is built, for judging the wording and the layout. The chart behind the dialog is a rough stand-in for O3's, and the patient is made up.

| Screen                                      | Picture                                            |
| ------------------------------------------- | -------------------------------------------------- |
| 1. In the help menu, on every page          | [mockups/1-main.png](mockups/1-main.png)           |
| 2. The dialog, as it opens                  | [mockups/2-empty.png](mockups/2-empty.png)         |
| 3. Filled in, with "What will be sent" open | [mockups/3-filled.png](mockups/3-filled.png)       |
| 4. The open patient's name stops it         | [mockups/4-stopped.png](mockups/4-stopped.png)     |
| 5. Sent                                     | [mockups/5-sent.png](mockups/5-sent.png)           |
| 6. When it cannot be sent                   | [mockups/6-failed.png](mockups/6-failed.png)       |
| 7. A site with no address for reports       | [mockups/7-noaddress.png](mockups/7-noaddress.png) |

## What a report holds

A report is one JSON document with a format number, `"reportFormat": 1`. The dialog shows the same content as plain text.

| Part             | What                                                                                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reference        | A code of 8 letters and digits made in the browser, and the time of sending.                                                                                                                      |
| The user's words | The two boxes, as typed.                                                                                                                                                                          |
| Where            | The address pattern of the page.                                                                                                                                                                  |
| The app          | The site's title, the build's own identifier, and the name and version of every module in the build.                                                                                              |
| Who              | The reporter's user name and roles, the location they are logged in at, and their language. This is staff information, kept so the site can ask the reporter a question.                          |
| The device       | Browser and version, the size of the window, and whether the browser said it was online.                                                                                                          |
| Recent errors    | Up to the last 20 errors the browser reported on this site since the app was opened, each with its time and its message cut to 300 characters, with everything shaped like an identifier removed. |

## What a report never holds

- A picture of the screen (question 1).
- Any part of the page's content: no text, field value or list from the screen.
- Anything about the patient whose chart is open: not the name, not an identifier, not the internal id.
- Search text, or any value from the address. Only the names of the address's parts are kept.
- The content of any exchange with the backend.

The user's own words are the one part the module cannot vouch for. That is what the notice and question 2 are for.

## Rules

1. **Addresses and error messages are cleaned by one pure function,** with tests. It replaces anything shaped like an internal id (36 characters in the 8-4-4-4-12 pattern) with `{id}`, removes every value after a `?` and keeps the names, removes everything after a `#`, and replaces any run of 5 or more digits with `{number}`.
2. **The check for the open patient's name is a pure function,** with tests. It is given the patient's names and identifiers and the text. A name part of 3 or more letters is found when it stands as a whole word, whatever the capitals. An identifier is found wherever it appears. It gives back the words found.
3. **A report is sent only to the site's report address,** as one `POST` of the JSON document. It is accepted when the answer is a success. The module sends nothing anywhere else, and nothing when no report is being sent.
4. **Reaching the backend and the report address is done in the module's data folder only,** as the module contract requires: the logged-in user and location, the open patient's names and identifiers, and the sending.
5. **Two settings,** both empty as shipped: `reportAddress`, and `afterSendingNote`, the site's own line shown after a report is sent.
6. **Every text the user sees can be translated.** English is shipped.
7. **The module keeps nothing.** A report that was sent, copied, downloaded or discarded is not stored in the browser afterwards.

## Scenarios

They run on a site built with this module, against the test backend with its made-up patients. "The receiver" is a small listener the checks start at a local address, which records what it is sent and can be told to refuse.

### Finding it and opening it

1. **The entry is there.** Logged in, on the home page and on a patient's chart, the help menu holds "Report a problem". Logged out, on the login page, it does not.
2. **The page is left alone.** On a patient's chart with a side-panel form open and a value typed into it, opening the dialog and closing it leaves the form open with the value still in it, and the address unchanged.
3. **The first box is required.** With "What went wrong?" empty, "Send" is off. With one character in it, "Send" is on.
4. **Closing asks only when there is something to lose.** With text typed, closing asks "Discard this report?"; "Cancel" returns to the dialog with the text there. With nothing typed, closing asks nothing.

### What is sent

5. **A report arrives.** With a report address set to the receiver, a report sent from a patient's chart arrives as one `POST`. It has `reportFormat` 1, the two texts as typed, a reference code of 8 letters and digits, the reporter's user name, roles and location, the site's title, and a list of modules that includes this module with its version.
6. **The address is a pattern.** Sent from a chart page whose address holds the patient's internal id and a `?` value, the report's address has `{id}` in the id's place and no value after the `?`. The patient's internal id appears nowhere in the report.
7. **Nothing of the patient is in it.** For a report sent from a chart with harmless words typed, the whole of what the receiver got holds none of that patient's names, identifiers or internal id.
8. **What is shown is what is sent.** The text under "What will be sent", read just before sending, holds every value of the document the receiver then gets, and the document holds nothing that was not shown.
9. **Errors are carried, cleaned.** After the page has reported an error whose message holds an internal id and a 7-digit number, a report's recent errors include that message with `{id}` and `{number}` in their places. With 25 errors reported, the report holds the last 20.
10. **The user is told.** After the receiver accepts, the dialog shows "Report sent" and the same reference code the receiver got. With `afterSendingNote` set, its text is shown too.

### The safeguards

11. **The open patient's name stops the report** (question 2). On a chart, with the patient's family name typed in either box in any capitals, the dialog shows the word found and "Send" is off. With the word removed, "Send" is on. The same for one of the patient's identifiers.
12. **Part of a longer word is not a name.** For a patient whose name is "Ann", the text "the scanner did not start" is not stopped.
13. **Off the chart nothing is checked,** and the notice is still shown. On the home page the same family name is not stopped; "Do not include patient names or identifiers" is on screen.
14. **It talks to no one else.** Over a whole session with one report sent, the only request to an address that is not the site's own backend is that one `POST` to the report address. With the dialog never opened, there is none.

### When it cannot be sent

15. **A refusal is not a loss.** With the receiver refusing, the dialog says the report was not sent, both texts are still in their boxes, and "Try again", "Copy" and "Download" are offered. "Try again", with the receiver now accepting, sends it with the same reference code.
16. **No address** (question 3). With `reportAddress` empty, "Send" is replaced by "Copy" and "Download", the dialog says the site has not set where reports go, and nothing is sent anywhere. The downloaded file is the same document scenario 5 describes.
17. **Nothing is kept.** After a report is sent, and after one is discarded, reloading the page and opening the dialog shows two empty boxes, and the browser's storage for the site holds none of the report's text.

### The two pure functions

18. **The cleaner,** on a table of addresses and messages: ids, values after `?`, anything after `#`, and runs of 5 or more digits are gone; a run of 4 digits, the names before each `=`, and ordinary words stay.
19. **The name check,** on a table of names, identifiers and texts: whole words in any capitals are found; parts of longer words and name parts of 1 or 2 letters are not; an identifier is found inside a longer run of text.

## Planted faults

Each is a thin change to the real module and must turn the named scenario red.

1. The address is sent as it stands, not as a pattern. (6, 7)
2. The open patient's internal id is added to the report "to help find the chart". (7)
3. The document sent has one field the "What will be sent" text does not show. (8)
4. The name check compares capitals exactly. (11, 19)
5. The name check looks inside longer words. (12, 19)
6. On a refusal the boxes are emptied. (15)
7. The entry is shown when logged out. (1)
8. A report's text is kept in the browser's storage after sending. (17)
9. Opening the dialog closes an open side-panel form. (2)

## Check plan

| Scenarios | Kind                                                                                                                    | When                     |
| --------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| 18, 19    | Tests of the two pure functions on tables of cases. No browser, no backend.                                             | Every change, in seconds |
| 3, 4, 8   | Tests of the dialog alone, with made-up facts. No backend.                                                              | Every change, in seconds |
| The rest  | Browser tests on a site built with the module, against the test backend, with the receiver. They say what must be true. | Before a pull request    |
| Faults    | 4 and 5 on the pure functions; the others in the browser tests.                                                         | As their scenarios       |

Nothing is compared with O3, which has no such feature.

## How the owner judges it

On the local site: open a made-up patient's chart, choose "?" then "Report a problem", type a sentence, open "What will be sent" and read it, send, and see the code. Then type the patient's family name and see the report stopped. Then look at the file the local receiver wrote and find the same code and no trace of the patient.

## Not in this version

- A picture of the screen (question 1).
- Turning a report into a draft change, building it, and showing the site a preview. That is the second half of the loop and has its own spec.
- A list in the app of reports sent and what became of them.
- Anything that listens at the report address for a real site. The checks use their own small receiver; a site brings its own.
- Recording which backend calls failed. Only errors the browser itself reports are carried.
- Languages other than English.
- Sending later when the connection is down. The user is told, and can copy or download.

## What I do not know

- **Whether a module can read the build's module list and identifier at run time.** The report's "The app" part needs it. O3's framework has shown such a list on its own pages; whether a module may read it through the contract's allowed list has not been checked.
- **Whether a module added through the help menu is started when the app opens,** which "errors since the app was opened" needs. If it is started only when the menu is first opened, the report holds errors from that moment on, and scenario 9 and the table above have to say so.
- **How the open patient is known to a module** on every kind of chart page, and whether pages other than the chart count as having a patient open (a visit's page, a form opened from a list).
- **Whether a browser lets the app post to a report address on another computer** without that receiver being set up to allow it. A site's receiver will need one setting for this; the spec for receivers should say which.
- **Whether 2,000 characters and 20 errors are the right sizes.** They are guesses, easy to change.
- **How a dialog opened over a side-panel form behaves in O3's framework.** Scenario 2 says what must be true; it has not been tried.
