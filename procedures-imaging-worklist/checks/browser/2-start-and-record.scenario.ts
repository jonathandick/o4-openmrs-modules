// Scenarios 7 to 12: Start, the mocked study of an imaging order started on the page, recording an
// imaging and a procedure result, the times refused, and the required fields. Every order is the
// module's mock, at load = 18 Dec 2026, 10:30, with the clock fixed there.
import {
  expect,
  expectCounts,
  expectIds,
  field,
  fieldError,
  open,
  openPanel,
  openTab,
  panel,
  pick,
  row,
  rows,
  saveButton,
  startButton,
  study,
  test,
  theUser,
  typeDoneAt,
  typeText,
  viewButton,
  viewField,
  inputOf,
} from './support.ts';

const findings = 'No intracranial haemorrhage. No mass lesion. Ventricles normal in size.';
const procedureNote = '12-lead ECG recorded. Sinus rhythm 88/min. ST elevation not seen.';

test('7. Start: MOCK-03 moves to In progress at once, started 10:30 by the logged-in user, after MOCK-05 and MOCK-06', async ({ page }) => {
  await open(page);
  await startButton(row(page, 'MOCK-03')).click();
  await expect(panel(page)).toBeHidden();
  await expect(row(page, 'MOCK-03')).toHaveCount(0);
  await expectCounts(page, [3, 3, 2, 1]);
  await expectIds(page, ['MOCK-01', 'MOCK-02', 'MOCK-04']);

  await openTab(page, 'inProgress');
  await expectIds(page, ['MOCK-05', 'MOCK-06', 'MOCK-03']);
  const r = row(page, 'MOCK-03');
  await expect(r).toHaveAttribute('data-status', 'inProgress');
  await expect(r).toHaveAttribute('data-started-at', '2026-12-18T10:30');
  await expect(r).toHaveAttribute('data-study', '');
  await expect(r).toContainText('10:30');
  await expect(r).toContainText(await theUser());
});

test('8. Starting an imaging order gives it a mocked study: MOCK-02 shows "MOCK-ACC-0002, 1 series", tagged mocked', async ({ page }) => {
  await open(page);
  await startButton(row(page, 'MOCK-02')).click();
  await expectCounts(page, [3, 3, 2, 1]);
  await openTab(page, 'inProgress');
  const r = row(page, 'MOCK-02');
  await expect(r).toHaveAttribute('data-study', 'MOCK-ACC-0002');
  await expect(r).toContainText('MOCK-ACC-0002, 1 series');
  await expect(r).toContainText(/mocked/i);
  // MOCK-02 is routine and started last: after MOCK-05 (stat) and MOCK-06 (started 09:00).
  await expectIds(page, ['MOCK-05', 'MOCK-06', 'MOCK-02']);
});

test('9. Recording an imaging result on MOCK-06: findings only, then first in Done; "View" shows no impression', async ({ page }) => {
  await open(page);
  await openTab(page, 'inProgress');
  const p = await openPanel(page, 'MOCK-06', 'record');
  await expect(p).toContainText('Faraji Mockpatient');
  await expect(p).toContainText('Computed tomography scan, head');
  await expect(study(p)).toContainText('MOCK-ACC-0006');
  await expect(study(p)).toContainText(/mocked/i);
  await expect(await inputOf(field(p, 'doneAt'))).toHaveValue('2026-12-18T10:30');
  await expect(field(p, 'procedureNote')).toBeHidden();
  await expect(field(p, 'complications')).toBeHidden();

  await typeText(field(p, 'findings'), findings);
  await expect(await inputOf(field(p, 'impression'))).toHaveValue('');
  await expect(saveButton(p)).toBeEnabled();
  await saveButton(p).click();
  await expect(p).toBeHidden();

  await expectCounts(page, [4, 1, 3, 1]);
  await openTab(page, 'done');
  await expect(rows(page).first()).toHaveAttribute('data-id', 'MOCK-06');
  await expectIds(page, ['MOCK-06', 'MOCK-07', 'MOCK-08']);
  const r = row(page, 'MOCK-06');
  await expect(r).toHaveAttribute('data-status', 'done');
  await expect(r).toHaveAttribute('data-done-at', '2026-12-18T10:30');
  await expect(r).toHaveAttribute('data-started-at', '2026-12-18T09:00');
  await expect(r).toContainText(`${findings.slice(0, 30)}…`);
  await expect(r).not.toContainText(findings);
  await expect(r).toContainText(await theUser());

  await viewButton(r).click();
  const v = panel(page, 'view');
  await expect(v).toHaveAttribute('data-id', 'MOCK-06');
  await expect(viewField(v, 'findings')).toContainText(findings);
  await expect(viewField(v, 'impression')).toBeHidden();
});

test.describe('10. Recording a procedure result on MOCK-05', () => {
  test('"Yes" asks for the complications, Save off until filled; "None" takes the field away; "View" shows "Complications: none"', async ({ page }) => {
    await open(page);
    await openTab(page, 'inProgress');
    const p = await openPanel(page, 'MOCK-05', 'record');
    await expect(p).toContainText('Baraka Mockpatient');
    await expect(p).toContainText('12-lead electrocardiogram');
    await expect(field(p, 'findings')).toBeHidden();
    await expect(study(p)).toBeHidden();

    await typeText(field(p, 'procedureNote'), procedureNote);
    await pick(field(p, 'complications'), 'yes');
    await expect(field(p, 'complicationsText')).toBeVisible();
    await expect(saveButton(p)).toBeDisabled();
    await typeText(field(p, 'complicationsText'), 'Skin irritation at electrode sites.');
    await expect(saveButton(p)).toBeEnabled();

    await pick(field(p, 'complications'), 'none');
    await expect(field(p, 'complicationsText')).toBeHidden();
    await expect(saveButton(p)).toBeEnabled();
    await saveButton(p).click();
    await expect(p).toBeHidden();

    await expectCounts(page, [4, 1, 3, 1]);
    await openTab(page, 'done');
    await expect(rows(page).first()).toHaveAttribute('data-id', 'MOCK-05');
    await viewButton(row(page, 'MOCK-05')).click();
    const v = panel(page, 'view');
    await expect(v).toHaveAttribute('data-id', 'MOCK-05');
    await expect(viewField(v, 'procedureNote')).toContainText(procedureNote);
    await expect(viewField(v, 'complications')).toContainText(/none/i);
    await expect(v).not.toContainText('Skin irritation at electrode sites.');
  });

  test('Complications? not answered: Save is off', async ({ page }) => {
    await open(page);
    await openTab(page, 'inProgress');
    const p = await openPanel(page, 'MOCK-05', 'record');
    await typeText(field(p, 'procedureNote'), procedureNote);
    await expect(saveButton(p)).toBeDisabled();
    await pick(field(p, 'complications'), 'none');
    await expect(saveButton(p)).toBeEnabled();
  });
});

test('11. Times refused on MOCK-05 (started 10:20): 10:19 beforeStart, 10:20 accepted, 10:31 future, 10:30 accepted', async ({ page }) => {
  await open(page);
  await openTab(page, 'inProgress');
  const p = await openPanel(page, 'MOCK-05', 'record');
  await typeText(field(p, 'procedureNote'), procedureNote);
  await pick(field(p, 'complications'), 'none');
  await expect(saveButton(p)).toBeEnabled();
  const doneAt = field(p, 'doneAt');
  const error = fieldError(p, 'doneAt');

  await typeDoneAt(doneAt, '2026-12-18T10:19');
  await expect(error).toBeVisible();
  await expect(error).toHaveAttribute('data-reason', 'beforeStart');
  await expect(saveButton(p)).toBeDisabled();

  await typeDoneAt(doneAt, '2026-12-18T10:20');
  await expect(error).toBeHidden();
  await expect(saveButton(p)).toBeEnabled();

  await typeDoneAt(doneAt, '2026-12-18T10:31');
  await expect(error).toBeVisible();
  await expect(error).toHaveAttribute('data-reason', 'future');
  await expect(saveButton(p)).toBeDisabled();

  await typeDoneAt(doneAt, '2026-12-18T10:30');
  await expect(error).toBeHidden();
  await expect(saveButton(p)).toBeEnabled();

  // Saved at 10:20, the start: accepted, and kept.
  await typeDoneAt(doneAt, '2026-12-18T10:20');
  await expect(saveButton(p)).toBeEnabled();
  await saveButton(p).click();
  await expect(p).toBeHidden();
  await openTab(page, 'done');
  await expect(row(page, 'MOCK-05')).toHaveAttribute('data-done-at', '2026-12-18T10:20');
});

test.describe('12. Required fields: empty or only spaces turns Save off and the panel names the field', () => {
  test('imaging: Findings on MOCK-06', async ({ page }) => {
    await open(page);
    await openTab(page, 'inProgress');
    const p = await openPanel(page, 'MOCK-06', 'record');
    await expect(saveButton(p)).toBeDisabled();
    const f = field(p, 'findings');
    await typeText(f, '   ');
    await expect(saveButton(p)).toBeDisabled();
    await expect(fieldError(p, 'findings')).toBeVisible();
    await expect(fieldError(p, 'findings')).toHaveAttribute('data-reason', 'required');
    await typeText(f, 'Normal CT head.');
    await expect(fieldError(p, 'findings')).toBeHidden();
    await expect(saveButton(p)).toBeEnabled();
    await typeText(f, '');
    await expect(saveButton(p)).toBeDisabled();
    await expect(fieldError(p, 'findings')).toBeVisible();
    await expect(fieldError(p, 'findings')).toHaveAttribute('data-reason', 'required');
  });

  test('procedure: What was done and found on MOCK-05, and the complications after "Yes"', async ({ page }) => {
    await open(page);
    await openTab(page, 'inProgress');
    const p = await openPanel(page, 'MOCK-05', 'record');
    await pick(field(p, 'complications'), 'none');
    await expect(saveButton(p)).toBeDisabled();
    const f = field(p, 'procedureNote');
    await typeText(f, '   ');
    await expect(saveButton(p)).toBeDisabled();
    await expect(fieldError(p, 'procedureNote')).toBeVisible();
    await expect(fieldError(p, 'procedureNote')).toHaveAttribute('data-reason', 'required');
    await typeText(f, 'ECG recorded.');
    await expect(fieldError(p, 'procedureNote')).toBeHidden();
    await expect(saveButton(p)).toBeEnabled();
    await typeText(f, '');
    await expect(saveButton(p)).toBeDisabled();
    await expect(fieldError(p, 'procedureNote')).toHaveAttribute('data-reason', 'required');

    await typeText(f, 'ECG recorded.');
    await pick(field(p, 'complications'), 'yes');
    await typeText(field(p, 'complicationsText'), '  ');
    await expect(saveButton(p)).toBeDisabled();
    await expect(fieldError(p, 'complicationsText')).toBeVisible();
    await expect(fieldError(p, 'complicationsText')).toHaveAttribute('data-reason', 'required');
  });
});
