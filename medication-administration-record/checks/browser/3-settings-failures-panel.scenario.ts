// Scenarios 17 to 19: a setting missing, a save the backend refuses, and the side panel keeping a
// half-filled record while the user moves around the chart. Each makes its own made-up patient and
// voids it after. The browser's clock is fixed at 18 Dec 2026 11:20.
import {
  backend,
  cancelButton,
  chartPage,
  chooseReason,
  ciel,
  dayLine,
  discardChanges,
  discardWarning,
  dose,
  doseForm,
  doses,
  empty,
  expect,
  expectDose,
  expectPicked,
  expectReason,
  expectSummary,
  field,
  formValues,
  given,
  grid,
  logIn,
  madeUpPatient,
  mar,
  missingSetting,
  open,
  openDose,
  pick,
  ready,
  saveButton,
  saveFailed,
  savedRecords,
  setSetting,
  settled,
  summary,
  t,
  test,
  today,
  voidMadeUp,
  withOrders,
  withSettings,
} from './support.ts';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

async function missing(page: Page, name: string, value: unknown): Promise<void> {
  const api = await backend();
  const p = await madeUpPatient(api);
  await withOrders(api, p);
  await withSettings(page, (s) => setSetting(s, name, value));
  await open(page, p);
  await expect(mar(page)).toHaveAttribute('data-state', 'settings-missing');
  await expect(missingSetting(page), 'names that setting alone').toHaveCount(1);
  await expect(mar(page).locator(`[data-mar-missing-setting="${name}"]`)).toContainText(name);
  await expect(grid(page), 'no grid').toHaveCount(0);
  await expect(summary(page)).toHaveCount(0);
  await expect(empty(page)).toHaveCount(0);
  await expect(dayLine(page)).toHaveCount(0);
  await expect(mar(page).locator('[data-mar-dose], [data-mar-record-new], [data-mar-previous], [data-mar-next]'), 'no action').toHaveCount(0);
  await expect(page.locator('button, [role="button"]').filter({ hasText: /record a dose/i }), 'no "Record a dose"').toHaveCount(0);
}

test.describe('17. A setting is missing', () => {
  test('concepts.scheduledTime', async ({ page }) => missing(page, 'concepts.scheduledTime', ''));
  test('heldReasons empty', async ({ page }) => missing(page, 'heldReasons', []));
  test('careSettingUuid', async ({ page }) => missing(page, 'careSettingUuid', ''));
});

test('18. A failed save loses nothing', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p);
  // The backend made to refuse: every new encounter is answered with HTTP 400 and never reaches it.
  await page.route(/\/ws\/rest\/v1\/encounter(\?.*)?$/, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    return route.fulfill({ status: 400, json: { error: { message: 'Refused by the check' } } });
  });
  await open(page, p);
  await ready(page);
  const form = await openDose(page, o.A, t(today, '12:00'));
  await given(form, '11:15');
  const before = await formValues(form);
  await saveButton(form).click();

  await expect(saveFailed(page).first()).toBeVisible({ timeout: 30_000 });
  await expect(saveFailed(page).first(), 'says the dose was not saved').toContainText(/not saved/i);
  await expect(doseForm(page), 'the side panel stays open').toBeVisible();
  expect(await formValues(form), 'its values as they were').toEqual(before);
  await expectDose(page, o.A, t(today, '12:00'), 'due');
  await expect(dose(page, o.A, t(today, '12:00'))).toHaveAttribute('data-records', '0');
  await expectSummary(page, { missed: 4, due: 1, upcoming: 2 });
  expect(await savedRecords(api, p), 'nothing saved').toHaveLength(0);
});

test('19. The side panel keeps a half-filled record', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p);
  await open(page, p);
  await ready(page);
  const form = await openDose(page, o.B, t(today, '08:00'));
  await pick(field(form, 'outcome'), 'notGiven');
  await chooseReason(form, ciel(1754), 'Medications unavailable');

  await chartPage(page, 'Vitals & Biometrics');
  await chartPage(page, 'Medication administration');
  await settled(page);
  await expect(doseForm(page), 'the panel is still there').toBeVisible({ timeout: 30_000 });
  const kept = doseForm(page);
  await expect(kept).toHaveAttribute('data-order', o.B);
  await expect(kept).toHaveAttribute('data-due', t(today, '08:00'));
  await expectPicked(field(kept, 'outcome'), 'notGiven');
  await expectReason(kept, ciel(1754), 'Medications unavailable');

  await cancelButton(kept).click();
  await expect(discardWarning(page), "O3's warning before the record is thrown away").toBeVisible();
  await discardChanges(page).click();
  await expect(doseForm(page)).toHaveCount(0);
  await expect(doses(page, o.B)).toHaveCount(1);
  await expectDose(page, o.B, t(today, '08:00'), 'missed');
  expect(await savedRecords(api, p), 'nothing saved').toHaveLength(0);
});
