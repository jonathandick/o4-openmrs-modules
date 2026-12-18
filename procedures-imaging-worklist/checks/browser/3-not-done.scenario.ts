// Scenarios 13 to 15: marking an order not done, from Ordered and from In progress, and "Other"
// needing a note. Every order is the module's mock, at load = 18 Dec 2026, 10:30, with the clock
// fixed there. Reasons are chosen by their concept id from the settings (N1), else by their words.
import {
  choose,
  expect,
  expectCounts,
  expectIds,
  field,
  fieldError,
  inputOf,
  open,
  openPanel,
  openTab,
  reason,
  row,
  rows,
  saveButton,
  test,
  theUser,
  typeText,
} from './support.ts';

test('13. Not done from Ordered: MOCK-02, "Equipment failure", no note; first in Not done', async ({ page }) => {
  await open(page);
  const p = await openPanel(page, 'MOCK-02', 'notDone');
  await expect(p).toContainText('Juma Mockpatient');
  await expect(p).toContainText('Ultrasound, abdomen');
  const r = reason('Equipment failure');
  await choose(field(p, 'reason'), r.id, r.label);
  await expect(await inputOf(field(p, 'note'))).toHaveValue('');
  await expect(saveButton(p)).toBeEnabled();
  await saveButton(p).click();
  await expect(p).toBeHidden();

  await expectCounts(page, [3, 2, 2, 2]);
  await expectIds(page, ['MOCK-01', 'MOCK-03', 'MOCK-04']);
  await openTab(page, 'notDone');
  await expect(rows(page).first()).toHaveAttribute('data-id', 'MOCK-02');
  await expectIds(page, ['MOCK-02', 'MOCK-09']);
  const row2 = row(page, 'MOCK-02');
  await expect(row2).toHaveAttribute('data-status', 'notDone');
  await expect(row2).toHaveAttribute('data-not-done-at', '2026-12-18T10:30');
  await expect(row2).toHaveAttribute('data-started-at', '');
  await expect(row2).toContainText('Equipment failure');
  await expect(row2).toContainText(await theUser());
  await expect(row2).toContainText('10:30');
});

test('14. "Other" needs a note: MOCK-01; no reason, Save off; "Other" without a note, Save off and the note says why; with a note, Save on', async ({ page }) => {
  await open(page);
  const p = await openPanel(page, 'MOCK-01', 'notDone');
  await expect(saveButton(p)).toBeDisabled();
  await typeText(field(p, 'note'), 'A note with no reason.');
  await expect(saveButton(p)).toBeDisabled();
  await typeText(field(p, 'note'), '');

  const other = reason('Other');
  await choose(field(p, 'reason'), other.id, other.label);
  await expect(saveButton(p)).toBeDisabled();
  await expect(fieldError(p, 'note')).toBeVisible();
  await expect(fieldError(p, 'note')).toHaveAttribute('data-reason', 'required');
  await typeText(field(p, 'note'), '   ');
  await expect(saveButton(p)).toBeDisabled();
  await typeText(field(p, 'note'), 'Patient left before the study.');
  await expect(fieldError(p, 'note')).toBeHidden();
  await expect(saveButton(p)).toBeEnabled();

  // Another reason takes the note as optional.
  const failure = reason('Equipment not available');
  await typeText(field(p, 'note'), '');
  await choose(field(p, 'reason'), failure.id, failure.label);
  await expect(fieldError(p, 'note')).toBeHidden();
  await expect(saveButton(p)).toBeEnabled();

  // Saved with "Other" and its note: the note is under the reason in Not done.
  await choose(field(p, 'reason'), other.id, other.label);
  await typeText(field(p, 'note'), 'Patient left before the study.');
  await saveButton(p).click();
  await expect(p).toBeHidden();
  await expectCounts(page, [3, 2, 2, 2]);
  await openTab(page, 'notDone');
  await expect(row(page, 'MOCK-01')).toContainText('Other');
  await expect(row(page, 'MOCK-01')).toContainText('Patient left before the study.');
});

test('15. Not done from In progress: MOCK-06, "Technician not available"; its start kept', async ({ page }) => {
  await open(page);
  await openTab(page, 'inProgress');
  const p = await openPanel(page, 'MOCK-06', 'notDone');
  const r = reason('Technician not available');
  await choose(field(p, 'reason'), r.id, r.label);
  await expect(saveButton(p)).toBeEnabled();
  await saveButton(p).click();
  await expect(p).toBeHidden();

  await expectCounts(page, [4, 1, 2, 2]);
  await expectIds(page, ['MOCK-05']);
  await openTab(page, 'notDone');
  await expectIds(page, ['MOCK-06', 'MOCK-09']);
  const r6 = row(page, 'MOCK-06');
  await expect(r6).toHaveAttribute('data-status', 'notDone');
  await expect(r6).toHaveAttribute('data-not-done-at', '2026-12-18T10:30');
  await expect(r6).toHaveAttribute('data-started-at', '2026-12-18T09:00');
  await expect(r6).toContainText('Technician not available');
});
