// Scenarios 1 to 6: the entry, the page for a patient with nothing, enrolling, the dates the enrol
// form refuses, no second enrolment, and discontinuing. Each makes its own made-up patient.
import {
  backend,
  cielConcept,
  chartEntry,
  choose,
  discontinueButton,
  discontinueForm,
  enrol,
  enrolButton,
  enrolForm,
  enrolments,
  expect,
  field,
  hc,
  location,
  logIn,
  madeUpPatient,
  open,
  openDiscontinue,
  openEnrol,
  sameDay,
  settled,
  shown,
  siteUrl,
  test,
  today,
  typeDate,
} from './support.ts';

test.beforeEach(async ({ page }) => logIn(page));

test('1. The entry is there', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await page.goto(`${siteUrl}patient/${p.uuid}/chart`);
  await expect(chartEntry(page)).toBeVisible({ timeout: 60_000 });
  await chartEntry(page).click();
  await expect(page).toHaveURL(new RegExp(`/openmrs/spa/patient/${p.uuid}/chart/hiv-care$`));
  await settled(page);
});

test('2. Not enrolled, nothing recorded', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await open(page, p);
  await expect(hc(page)).toHaveAttribute('data-state', 'ready');
  await expect(hc(page)).toHaveAttribute('data-enrolment', 'none');
  await expect(hc(page).locator('[data-hiv-care-enrolment-tag]')).toContainText('Not enrolled in HIV care');
  await expect(enrolButton(page)).toContainText('Enrol in HIV care');
  await expect(discontinueButton(page)).toHaveCount(0);

  for (const name of ['diagnosisDate', 'artStartDate', 'whoStage', 'cd4', 'viralLoad']) {
    await expect(field(hc(page), name), `${name} is empty`).toHaveAttribute('data-empty', 'true');
    await expect(field(hc(page), name)).toContainText('No result yet');
  }
  await expect(field(hc(page), 'regimen')).toHaveAttribute('data-empty', 'true');
  await expect(field(hc(page), 'regimen')).toContainText('None ordered');
  await expect(field(hc(page), 'nextAppointment')).toHaveAttribute('data-empty', 'true');
  await expect(field(hc(page), 'nextAppointment')).toContainText('None booked');
  await expect(field(hc(page), 'viralLoadDue')).toHaveAttribute('data-reason', 'notEnrolled');
  await expect(field(hc(page), 'viralLoadDue')).toContainText('Not worked out: not enrolled');

  await expect(hc(page).locator('tr[data-hiv-care-vl-row]')).toHaveCount(0);
  await expect(hc(page)).toContainText(/no viral load/i);
  await expect(hc(page).locator('[data-hiv-care-notice="notSuppressed"], [data-hiv-care-notice="overdue"]')).toHaveCount(0);
});

test('3. Enrolling', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  const form = await openEnrol(page);
  // The programme is shown, not chosen; date and location start as today and the session's.
  await form.locator('[data-hiv-care-enrol-save]').click();
  await expect(form).toBeHidden({ timeout: 30_000 });
  await expect(hc(page)).toHaveAttribute('data-enrolment', 'active', { timeout: 30_000 });
  await expect(hc(page).locator('[data-hiv-care-enrolment-tag]')).toContainText(`Enrolled since ${shown(today)}`);
  await expect(enrolButton(page)).toHaveCount(0);
  await expect(discontinueButton(page)).toBeVisible();

  const active = (await enrolments(api, p)).filter((e) => !e.dateCompleted);
  expect(active, 'one active enrolment in programUuid').toHaveLength(1);
  expect(sameDay(active[0]!.dateEnrolled, today), `enrolled on ${today}, saved ${active[0]!.dateEnrolled}`).toBe(true);
  expect(active[0]!.location?.uuid, 'at the session\'s location').toBe((await location(api)).uuid);
});

test('4. No date in the future, none before birth', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api, { birthdate: '2026-03-15' });
  await open(page, p);
  const form = await openEnrol(page);
  const date = field(form, 'dateEnrolled');
  const save = form.locator('[data-hiv-care-enrol-save]');

  await typeDate(date, '2026-12-19');
  await expect(form.locator('[data-hiv-care-field-error="dateEnrolled"]')).toHaveAttribute('data-reason', 'future');
  await expect(save).toBeDisabled();

  await typeDate(date, '2026-03-14');
  await expect(form.locator('[data-hiv-care-field-error="dateEnrolled"]')).toHaveAttribute('data-reason', 'beforeBirth');
  await expect(save).toBeDisabled();
  expect(await enrolments(api, p), 'nothing saved while a date is refused').toHaveLength(0);

  await typeDate(date, '2026-03-15');
  await expect(form.locator('[data-hiv-care-field-error="dateEnrolled"]')).toHaveCount(0);
  await expect(save).toBeEnabled();
  await save.click();
  await expect(form).toBeHidden({ timeout: 30_000 });
  const saved = await enrolments(api, p);
  expect(saved).toHaveLength(1);
  expect(sameDay(saved[0]!.dateEnrolled, '2026-03-15'), 'the birth date itself is accepted').toBe(true);
});

test('5. No second enrolment', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p, '2025-05-01');
  await open(page, p);
  await expect(hc(page)).toHaveAttribute('data-enrolment', 'active');
  await expect(enrolButton(page)).toHaveCount(0);
  await expect(page.locator('[data-hiv-care-enrol]')).toHaveCount(0);
  await openDiscontinue(page);
  await expect(page.locator('[data-hiv-care-enrol], [data-hiv-care-enrol-form]'), 'not offered beside the discontinue form').toHaveCount(0);
  await page.reload();
  await settled(page);
  await expect(page.locator('[data-hiv-care-enrol]')).toHaveCount(0);
  expect((await enrolments(api, p)).filter((e) => !e.dateCompleted), 'still one active enrolment').toHaveLength(1);
});

test('6. Discontinuing', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p, '2026-03-10');
  await open(page, p);
  const form = await openDiscontinue(page);
  const date = field(form, 'dateCompleted');
  const save = form.locator('[data-hiv-care-discontinue-save]');

  await typeDate(date, '2026-03-09');
  await expect(form.locator('[data-hiv-care-field-error="dateCompleted"]')).toHaveAttribute('data-reason', 'beforeEnrolment');
  await expect(save).toBeDisabled();
  await typeDate(date, '2026-12-19');
  await expect(form.locator('[data-hiv-care-field-error="dateCompleted"]')).toHaveAttribute('data-reason', 'future');
  await expect(save).toBeDisabled();

  await typeDate(date, today);
  const reason = (await cielConcept(api, 159492)).uuid; // "Transferred out", one of the site's reasons
  await choose(field(form, 'reason'), reason, 'Transferred out');
  await save.click();
  await expect(discontinueForm(page)).toBeHidden({ timeout: 30_000 });

  await expect(hc(page)).toHaveAttribute('data-enrolment', 'ended', { timeout: 30_000 });
  await expect(hc(page).locator('[data-hiv-care-enrolment-tag]')).toContainText('Not enrolled in HIV care');
  const previously = hc(page).locator('[data-hiv-care-notice="previouslyEnrolled"]');
  await expect(previously).toContainText(`${shown('2026-03-10')} to ${shown(today)}`);
  await expect(previously).toContainText('Transferred out');
  const row = hc(page).locator('table[data-hiv-care-enrolments] tr[data-hiv-care-enrolment]');
  await expect(row).toHaveCount(1);
  await expect(row).toHaveAttribute('data-enrolled', '2026-03-10');
  await expect(row).toHaveAttribute('data-completed', today);
  await expect(row).toHaveAttribute('data-reason', reason);
  await expect(enrolForm(page)).toHaveCount(0);

  const saved = await enrolments(api, p);
  expect(saved, 'the enrolment is kept').toHaveLength(1);
  expect(sameDay(saved[0]!.dateCompleted, today), `dateCompleted ${String(saved[0]!.dateCompleted)}`).toBe(true);
  expect(saved[0]!.outcome?.uuid, 'the outcome is the reason chosen').toBe(reason);
});
