// Scenarios 16 to 18: a setting missing, a save the backend refuses, and the side panel keeping a
// half-filled test while the user moves around the chart.
import {
  backend,
  cancelButton,
  chartPage,
  choose,
  consent,
  discardChanges,
  discardWarning,
  expect,
  expectPicked,
  field,
  fill,
  formValues,
  hts,
  logIn,
  madeUpPatient,
  open,
  openRecord,
  outpatient,
  pick,
  recordButton,
  saveButton,
  savedTests,
  settled,
  statusLine,
  test,
  testForm,
  testsEmpty,
  testsTable,
  withSettings,
  type Settings,
} from './support.ts';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));

async function missing(page: Page, change: (s: Settings) => Settings, name: string): Promise<void> {
  const p = await madeUpPatient(await backend());
  await withSettings(page, change);
  await open(page, p);
  await expect(hts(page)).toHaveAttribute('data-state', 'settings-missing');
  await expect(hts(page).locator('[data-hts-missing-setting]')).toHaveCount(1);
  await expect(hts(page).locator(`[data-hts-missing-setting="${name}"]`)).toContainText(name);
  await expect(recordButton(page)).toHaveCount(0);
  await expect(hts(page).locator('[data-hts-record-linkage]')).toHaveCount(0);
  await expect(statusLine(page)).toHaveCount(0);
  await expect(testsTable(page)).toHaveCount(0);
  await expect(testsEmpty(page)).toHaveCount(0);
}

test.describe('16. A setting is missing', () => {
  test('concepts.finalResult empty', async ({ page }) => {
    await missing(page, (s) => ({ ...s, concepts: { ...s.concepts, finalResult: '' } }), 'concepts.finalResult');
  });
  test('testingPoints empty', async ({ page }) => {
    await missing(page, (s) => ({ ...s, testingPoints: [] }), 'testingPoints');
  });
});

test('17. A failed save loses nothing', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  // The backend made to refuse: every new encounter is answered with HTTP 400 and never reaches it.
  await page.route(/\/ws\/rest\/v1\/encounter(\?.*)?$/, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    return route.fulfill({ status: 400, json: { error: { message: 'Refused by the check' } } });
  });
  await open(page, p);
  const form = await openRecord(page);
  await fill(form, { screening: 'nonReactive' });
  const before = await formValues(form);
  await saveButton(form).click();

  const failed = page.locator('[data-hts-save-failed]').first();
  await expect(failed).toBeVisible({ timeout: 30_000 });
  await expect(failed, 'says the test was not saved').toContainText(/not saved/i);
  await expect(testForm(page), 'the side panel stays open').toBeVisible();
  expect(await formValues(form), 'its values as they were').toEqual(before);
  await expect(statusLine(page)).toHaveAttribute('data-status', 'neverTested');
  await expect(testsEmpty(page)).toBeVisible();
  await expect(testsTable(page)).toHaveCount(0);
  expect(await savedTests(api, p), 'nothing saved').toHaveLength(0);
});

test('18. The side panel keeps a half-filled test', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  const form = await openRecord(page);
  await choose(field(form, 'testingPoint'), outpatient.id, outpatient.label);
  await consent(form);
  await pick(field(form, 'screening'), 'reactive');

  await chartPage(page, 'Vitals & Biometrics');
  await chartPage(page, 'HIV testing');
  await settled(page);
  await expect(testForm(page), 'the panel is still there').toBeVisible({ timeout: 30_000 });
  const kept = testForm(page);
  await expectPicked(field(kept, 'testingPoint'), outpatient.id).catch(async () => {
    await expect(field(kept, 'testingPoint'), 'still holds the testing point').toContainText(outpatient.label);
  });
  await expectPicked(field(kept, 'screening'), 'reactive');

  await cancelButton(kept).click();
  await expect(discardWarning(page), "O3's warning before the test is thrown away").toBeVisible();
  await discardChanges(page).click();
  await expect(testForm(page)).toHaveCount(0);
  expect(await savedTests(api, p), 'nothing saved').toHaveLength(0);
});
