// Scenarios 18 and 19: a setting missing, a save the backend refuses, and the side panel keeping
// a half-filled form while the user moves around the chart. Each makes its own made-up patient
// (and a made-up clinician whose person is also a made-up patient, for the plan record) and voids
// them after. The browser's clock is fixed at Friday 18 Dec 2026 10:00.
import {
  GRADE_WORDS,
  addPlan,
  anyAction,
  anyCard,
  backend,
  cancelButton,
  chartPage,
  ciel,
  courseLine,
  discardChanges,
  discardWarning,
  enrol,
  expect,
  expectPicked,
  field,
  form,
  formValues,
  logIn,
  madeUpClinician,
  madeUpPatient,
  missingSetting,
  notEnrolled,
  onc,
  open,
  openForm,
  pick,
  ready,
  saveButton,
  saveFailed,
  savedRecords,
  setSetting,
  settled,
  test,
  voidMadeUp,
  withSettings,
  type Patient,
} from './support.ts';
import type { APIRequestContext, Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

async function missing(page: Page, name: string, value: unknown): Promise<void> {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p);
  await withSettings(page, (s) => setSetting(s, name, value));
  await open(page, p);
  await expect(onc(page)).toHaveAttribute('data-state', 'settings-missing');
  await expect(missingSetting(page), 'names that setting alone').toHaveCount(1);
  await expect(onc(page).locator(`[data-onc-missing-setting="${name}"]`)).toContainText(name);
  await expect(anyCard(page), 'nothing read').toHaveCount(0);
  await expect(notEnrolled(page)).toHaveCount(0);
  await expect(anyAction(page), 'nothing offered').toHaveCount(0);
}

test.describe('18. A setting is missing', () => {
  test('states.palliativeCare', async ({ page }) => missing(page, 'states.palliativeCare', ''));
  test('deferralReasons empty', async ({ page }) => missing(page, 'deferralReasons', []));
  test('concepts.ecog', async ({ page }) => missing(page, 'concepts.ecog', ''));
});

/** On treatment from 1 Oct, with a plan record of 10 Dec (6 × 21) and no cycle given. */
async function withPlan(page: Page): Promise<{ api: APIRequestContext; p: Patient }> {
  const api = await backend();
  const p = await madeUpPatient(api);
  const by = await madeUpClinician(api);
  await enrol(api, p);
  await addPlan(api, p, by, '2026-12-10');
  await open(page, p);
  await ready(page);
  return { api, p };
}

test.describe('19. A failed save loses nothing; the panel keeps a half-filled form', () => {
  test('the backend refuses the encounter', async ({ page }) => {
    const { api, p } = await withPlan(page);
    // The backend made to refuse: every new encounter is answered with HTTP 400 and never reaches it.
    await page.route(/\/ws\/rest\/v1\/encounter(\?.*)?$/, async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      return route.fulfill({ status: 400, json: { error: { message: 'Refused by the check' } } });
    });
    const f = await openForm(page, 'cycle');
    await pick(field(f, 'outcome'), 'given', 'Given');
    await pick(field(f, 'ecog'), '1', GRADE_WORDS['1']);
    const before = await formValues(f);
    await expect(saveButton(f)).toBeEnabled();
    await saveButton(f).click();

    await expect(saveFailed(page).first()).toBeVisible({ timeout: 30_000 });
    await expect(saveFailed(page).first(), 'says the cycle was not saved').toContainText(/not saved/i);
    await expect(form(page, 'cycle'), 'the side panel stays open').toBeVisible();
    expect(await formValues(f), 'its values as they were').toEqual(before);
    await expect(courseLine(page), 'the page unchanged').toHaveAttribute('data-given', '0');
    await expect(onc(page).locator('tr[data-onc-cycle]')).toHaveCount(0);
    expect(await savedRecords(api, p), 'only the plan record').toHaveLength(1);
  });

  test('the panel keeps Deferred and a reason across the chart', async ({ page }) => {
    const { api, p } = await withPlan(page);
    const reason = ciel(133069);
    let f = await openForm(page, 'cycle');
    await pick(field(f, 'outcome'), 'deferred', 'Deferred');
    await pick(field(f, 'reason'), reason, 'Neutropaenia');

    await chartPage(page, 'Vitals & Biometrics');
    await chartPage(page, 'Oncology status');
    await settled(page);
    f = form(page, 'cycle');
    await expect(f, 'the panel is still there').toBeVisible({ timeout: 30_000 });
    await expectPicked(field(f, 'outcome'), 'deferred', 'Deferred');
    await expectPicked(field(f, 'reason'), reason, 'Neutropaenia');

    await cancelButton(f).click();
    await expect(discardWarning(page), "O3's warning before the form is thrown away").toBeVisible();
    await discardChanges(page).click();
    await expect(page.locator('[data-onc-form]')).toHaveCount(0);
    expect(await savedRecords(api, p), 'only the plan record').toHaveLength(1);
  });
});
