// Scenarios 16 to 18: a setting missing, a save the backend refuses, and the side panel keeping a
// half-filled session while the user moves around the chart. Each makes its own made-up patient
// and voids it after.
import {
  backend,
  cancelButton,
  chartPage,
  closeButton,
  discardChanges,
  discardWarning,
  earlierTable,
  episodeLine,
  expect,
  expectPicked,
  field,
  fillSession,
  formValues,
  itemsSumming,
  logIn,
  madeUpPatient,
  mhf,
  open,
  openStart,
  recordButton,
  saveButton,
  saveFailed,
  savedEncounters,
  sessionForm,
  sessionsEmpty,
  sessionsTable,
  setSetting,
  settled,
  startButton,
  test,
  voidMadeUp,
  withSettings,
} from './support.ts';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

async function missing(page: Page, name: string, value: unknown): Promise<void> {
  const p = await madeUpPatient(await backend());
  await withSettings(page, (s) => setSetting(s, name, value));
  await open(page, p);
  await expect(mhf(page)).toHaveAttribute('data-state', 'settings-missing');
  await expect(mhf(page).locator('[data-mhf-missing-setting]')).toHaveCount(1);
  await expect(mhf(page).locator(`[data-mhf-missing-setting="${name}"]`)).toContainText(name);
  await expect(startButton(page)).toHaveCount(0);
  await expect(recordButton(page)).toHaveCount(0);
  await expect(closeButton(page)).toHaveCount(0);
  await expect(episodeLine(page)).toHaveCount(0);
  await expect(sessionsTable(page)).toHaveCount(0);
  await expect(sessionsEmpty(page)).toHaveCount(0);
  await expect(earlierTable(page)).toHaveCount(0);
}

test.describe('16. A setting is missing', () => {
  test('concepts.cgiSeverity empty', async ({ page }) => missing(page, 'concepts.cgiSeverity', ''));
  test('closureReasons empty', async ({ page }) => missing(page, 'closureReasons', []));
  test('concepts.phq9Items of eight', async ({ page }) => {
    const p = await madeUpPatient(await backend());
    await withSettings(page, (s) => {
      const concepts = s['concepts'] as Record<string, unknown> | undefined;
      const nine = ((concepts?.['phq9Items'] ?? s['concepts.phq9Items']) as string[] | undefined) ?? [];
      return setSetting(s, 'concepts.phq9Items', nine.slice(0, 8));
    });
    await open(page, p);
    await expect(mhf(page)).toHaveAttribute('data-state', 'settings-missing');
    await expect(mhf(page).locator('[data-mhf-missing-setting]')).toHaveCount(1);
    await expect(mhf(page).locator('[data-mhf-missing-setting="concepts.phq9Items"]')).toContainText('concepts.phq9Items');
    await expect(startButton(page)).toHaveCount(0);
    await expect(sessionsTable(page)).toHaveCount(0);
    await expect(sessionsEmpty(page)).toHaveCount(0);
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
  const form = await openStart(page);
  await fillSession(form, { items: itemsSumming(11), evidence: 'none', cgiS: '3', plan: 'Made-up plan' });
  const before = await formValues(form);
  await saveButton(form).click();

  await expect(saveFailed(page).first()).toBeVisible({ timeout: 30_000 });
  await expect(saveFailed(page).first(), 'says the session was not saved').toContainText(/not saved/i);
  await expect(sessionForm(page), 'the side panel stays open').toBeVisible();
  expect(await formValues(form), 'its values as they were').toEqual(before);
  await expect(episodeLine(page), 'the page unchanged').toHaveAttribute('data-episode', 'none');
  await expect(sessionsEmpty(page)).toBeVisible();
  await expect(sessionsTable(page)).toHaveCount(0);
  expect(await savedEncounters(api, p), 'nothing saved').toHaveLength(0);
});

test('18. The side panel keeps a half-filled session', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  const form = await openStart(page);
  await fillSession(form, { date: '2026-12-17', items: [1, 2, 3, 0, 1] });

  await chartPage(page, 'Vitals & Biometrics');
  await chartPage(page, 'Mental health');
  await settled(page);
  await expect(sessionForm(page), 'the panel is still there').toBeVisible({ timeout: 30_000 });
  const kept = sessionForm(page);
  const date = field(kept, 'date');
  const dateInput = (await date.evaluate((e) => ['INPUT', 'TEXTAREA'].includes(e.tagName))) ? date : date.locator('input').first();
  await expect(dateInput, 'still holds the date').toHaveValue(/2026-12-17|17\/12\/2026|12\/17\/2026/);
  for (const [i, v] of ['1', '2', '3', '0', '1'].entries()) await expectPicked(field(kept, `item${String(i + 1)}`), v);

  await cancelButton(kept).click();
  await expect(discardWarning(page), "O3's warning before the session is thrown away").toBeVisible();
  await discardChanges(page).click();
  await expect(sessionForm(page)).toHaveCount(0);
  expect(await savedEncounters(api, p), 'nothing saved').toHaveLength(0);
});
