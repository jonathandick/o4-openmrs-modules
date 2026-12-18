// Scenario 20: a setting missing, a save the backend refuses, and the side panel keeping a
// half-filled admission while the user moves around the chart.
import {
  admitButton,
  admitForm,
  backend,
  cancelButton,
  chartPage,
  discardChanges,
  discardWarning,
  expect,
  expectTyped,
  field,
  fillAdmit,
  formValues,
  k4,
  logIn,
  madeUpChild,
  nut,
  open,
  openAdmit,
  saveButton,
  savedCount,
  settled,
  statusLine,
  test,
  visitsEmpty,
  visitsTable,
  withSettings,
  type Settings,
} from './support.ts';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));

async function missing(page: Page, change: (s: Settings) => Settings, name: string): Promise<void> {
  const p = await madeUpChild(await backend());
  await withSettings(page, change);
  await open(page, p);
  await expect(nut(page)).toHaveAttribute('data-state', 'settings-missing');
  await expect(nut(page).locator('[data-nut-missing-setting]')).toHaveCount(1);
  await expect(nut(page).locator(`[data-nut-missing-setting="${name}"]`)).toContainText(name);
  await expect(admitButton(page), 'nothing offered').toHaveCount(0);
  await expect(nut(page).locator('[data-nut-record-visit], [data-nut-discharge]')).toHaveCount(0);
  await expect(statusLine(page), 'nothing read').toHaveCount(0);
  await expect(visitsTable(page)).toHaveCount(0);
  await expect(visitsEmpty(page)).toHaveCount(0);
}

test.describe('20. A setting is missing', () => {
  test('admissionEncounterTypeUuid empty', async ({ page }) => {
    await missing(page, (s) => ({ ...s, admissionEncounterTypeUuid: '' }), 'admissionEncounterTypeUuid');
  });
  test('concepts.rutfSachets empty', async ({ page }) => {
    await missing(page, (s) => ({ ...s, concepts: { ...s.concepts, rutfSachets: '' } }), 'concepts.rutfSachets');
  });
});

test('20. A failed save loses nothing', async ({ page }) => {
  const api = await backend();
  const p = await madeUpChild(api);
  // The backend made to refuse: every new encounter is answered with HTTP 400 and never reaches it.
  await page.route(/\/ws\/rest\/v1\/encounter(\?.*)?$/, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    return route.fulfill({ status: 400, json: { error: { message: 'Refused by the check' } } });
  });
  await open(page, p);
  const form = await openAdmit(page);
  await fillAdmit(form, k4);
  const before = await formValues(form);
  await saveButton(form).click();

  const failed = page.locator('[data-nut-save-failed]').first();
  await expect(failed).toBeVisible({ timeout: 30_000 });
  await expect(failed, 'says the record was not saved').toContainText(/not saved/i);
  await expect(admitForm(page), 'the side panel stays open').toBeVisible();
  expect(await formValues(form), 'its values as they were').toEqual(before);
  await expect(statusLine(page), 'the page is unchanged').toHaveAttribute('data-status', 'notEnrolled');
  await expect(visitsEmpty(page)).toBeVisible();
  await expect(visitsTable(page)).toHaveCount(0);
  expect(await savedCount(api, p), 'nothing saved').toBe(0);
});

test('20. The side panel keeps a half-filled admission', async ({ page }) => {
  const api = await backend();
  const p = await madeUpChild(api);
  await open(page, p);
  const form = await openAdmit(page);
  await fillAdmit(form, { weight: '7.1', muac: '108' });

  await chartPage(page, /^Vitals (&|and) biometrics$/i);
  await chartPage(page, 'Nutrition');
  await settled(page);
  await expect(admitForm(page), 'the panel is still there').toBeVisible({ timeout: 30_000 });
  const kept = admitForm(page);
  await expectTyped(field(kept, 'weight'), 7.1);
  await expectTyped(field(kept, 'muac'), 108);

  await cancelButton(kept).click();
  await expect(discardWarning(page), "O3's warning before the admission is thrown away").toBeVisible();
  await discardChanges(page).click();
  await expect(admitForm(page)).toHaveCount(0);
  expect(await savedCount(api, p), 'nothing saved').toBe(0);
});
