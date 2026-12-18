// Amendment 1, scenario 25 (rule V1): a visit started while the page is open. Planted fault 17
// ("the page reads the visit once, when it is opened") must turn it red.
//
// This is the permanent check for the miss of 18 Dec 2026 (the page went on saying a visit was
// needed after a visit was started from the chart, until it was reloaded).
import { backend, get, labourEncounters, lc, logIn, madeUpPatient, open, startRecord, test, expect } from './support.ts';

test.beforeEach(async ({ page }) => logIn(page));

test('25. A visit started while the page is open', async ({ page }) => {
  const api = await backend();
  const w = await madeUpPatient(api, { visit: false });
  await open(page, w, '08:00');
  await expect(lc(page)).toHaveAttribute('data-state', 'no-visit');
  await expect(lc(page).locator('[data-labour-care-start]')).toHaveCount(0);

  // A mark on this very page: a reload, or leaving the page and coming back, wipes it.
  await page.evaluate(() => {
    (window as unknown as { lcgSamePage?: boolean }).lcgSamePage = true;
  });

  // The chart's own "Start visit", as O3 offers it: Actions, Add visit, a visit type, Start visit.
  await page.getByRole('button', { name: 'Actions', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Add visit', exact: true }).click();
  const form = page.locator('[data-openmrs-role="Start Visit Form"]');
  await expect
    .poll(async () => (await form.getByRole('combobox', { name: /select a location/i }).inputValue()).trim(), {
      message: 'O3 fills in the visit location',
      timeout: 30_000,
    })
    .not.toBe('');
  await form.locator('label').filter({ hasText: /^Facility Visit$/ }).click();
  const visitSaved = page.waitForResponse(
    (r) => /\/ws\/rest\/v1\/visit(\?|$)/.test(r.url()) && r.request().method() === 'POST' && r.ok(),
  );
  await form.getByRole('button', { name: 'Start visit', exact: true }).click();
  await visitSaved;

  // Within 5 seconds of the visit being saved, with no reload and without leaving the page.
  await expect(lc(page), 'the page notices the visit within 5 seconds').toHaveAttribute('data-state', 'not-started', {
    timeout: 5_000,
  });
  await expect(lc(page).locator('[data-labour-care-none]')).toHaveText('No labour care record for this visit');
  await expect(lc(page).locator('[data-labour-care-start]')).toHaveText('Start labour care record');
  expect(
    await page.evaluate(() => (window as unknown as { lcgSamePage?: boolean }).lcgSamePage),
    'the page was not reloaded or left',
  ).toBe(true);
  expect(new URL(page.url()).pathname).toMatch(/\/chart\/labour-care$/);

  // Choosing it opens the start form, and a record started there is saved in the new visit.
  await startRecord(page, { diagnosedAt: '08:00', dilatation: '5', parity: '1' });
  const visits = (
    await get<{ results: { uuid: string; stopDatetime: string | null }[] }>(
      api,
      `visit?patient=${w.uuid}&includeInactive=false&v=custom:(uuid,stopDatetime)`,
    )
  ).results;
  expect(visits, 'the one visit started from the chart').toHaveLength(1);
  const encounters = await labourEncounters(api, w);
  expect(encounters).toHaveLength(1);
  expect(encounters[0]!.visit?.uuid).toBe(visits[0]!.uuid);
});
