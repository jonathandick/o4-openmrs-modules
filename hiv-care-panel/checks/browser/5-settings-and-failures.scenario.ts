// Scenarios 19 and 20: a setting missing, and a save the backend refuses.
import { backend, enrolButton, enrolments, expect, field, hc, logIn, madeUpPatient, open, openEnrol, test, typeDate, withSettings } from './support.ts';

test.beforeEach(async ({ page }) => logIn(page));

test('19. A setting is missing', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await withSettings(page, (s) => ({ ...s, concepts: { ...s.concepts, whoStage: '' } }));
  await open(page, p);
  await expect(hc(page)).toHaveAttribute('data-state', 'settings-missing');
  await expect(hc(page).locator('[data-hiv-care-missing-setting]')).toHaveCount(1);
  await expect(hc(page).locator('[data-hiv-care-missing-setting="concepts.whoStage"]')).toContainText('concepts.whoStage');
  await expect(enrolButton(page)).toHaveCount(0);
  await expect(hc(page).locator('[data-hiv-care-field]')).toHaveCount(0);
  await expect(hc(page).locator('[data-hiv-care-vl-history]')).toHaveCount(0);
});

test('20. A failed save loses nothing', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  // The backend made to refuse: every new enrolment is answered with HTTP 400 and never reaches it.
  await page.route(/\/ws\/rest\/v1\/programenrollment(\?.*)?$/, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    return route.fulfill({ status: 400, json: { error: { message: 'Refused by the check' } } });
  });
  await open(page, p);
  const form = await openEnrol(page);
  const date = field(form, 'dateEnrolled');
  await typeDate(date, '2026-12-01');
  const typed = await form.locator('input').evaluateAll((is) => is.map((i) => (i as HTMLInputElement).value));
  await form.locator('[data-hiv-care-enrol-save]').click();

  const failed = page.locator('[data-hiv-care-save-failed]').first();
  await expect(failed).toBeVisible({ timeout: 30_000 });
  await expect(failed, 'says the enrolment was not saved').toContainText(/not saved/i);
  await expect(form, 'the side panel stays open').toBeVisible();
  expect(await form.locator('input').evaluateAll((is) => is.map((i) => (i as HTMLInputElement).value)), 'its values as they were').toEqual(typed);
  await expect(hc(page)).toHaveAttribute('data-enrolment', 'none');
  await expect(hc(page).locator('[data-hiv-care-enrolment-tag]')).toContainText('Not enrolled in HIV care');
  expect(await enrolments(api, p), 'nothing saved').toHaveLength(0);
});
