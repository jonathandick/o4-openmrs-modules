// Amendment 2, part 1: the chart's menu entry follows the patient's recorded sex (rules G1 to G6),
// scenarios 44 to 49. Each scenario makes its own made-up patients.
//
// "Hidden" is: no link reading "Labour care" (the amendment's interface). A site's other value of
// `hideChartEntryFor` is given as scenario 23 gives a site its settings: the site's settings file is
// served with the value changed (`withSettings`), so the same build serves (see ../README.md).
import {
  backend,
  chartEntry,
  expectSamePage,
  homeLink,
  leftMenu,
  lc,
  linksSeen,
  logIn,
  madeUpPatient,
  markPage,
  menuSettled,
  open,
  openChart,
  recordSex,
  searchAndOpen,
  test,
  expect,
  watchLinks,
  withSettings,
  type Woman,
} from './support.ts';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));

/** Follows the entry and waits for the page to say what it says. */
async function follow(page: Page): Promise<void> {
  await chartEntry(page).click();
  await expect(page).toHaveURL(/\/chart\/labour-care$/);
  await expect(lc(page)).toBeVisible({ timeout: 60_000 });
  await expect(lc(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
}

/** The page for a patient not recorded as female: it says the record is for one, and offers nothing. */
async function expectNotFemale(page: Page): Promise<void> {
  await expect(lc(page)).toHaveAttribute('data-state', 'not-female');
  await expect(lc(page)).toContainText(/recorded as female/i);
  await expect(lc(page).locator('[data-labour-care-start]')).toHaveCount(0);
  await expect(lc(page).locator('[data-labour-care-start-form]')).toHaveCount(0);
}

test('44. A man\'s chart has no entry', async ({ page }) => {
  const man = await madeUpPatient(await backend(), { gender: 'M' });
  // Watched from before the chart's first drawing, so an entry shown for a moment is seen.
  await watchLinks(page, ['Labour care', 'Vitals & Biometrics']);
  await openChart(page, man);
  const seen = await linksSeen(page);
  expect(seen, 'the watch works: it saw O3\'s own entry "Vitals & Biometrics"').toContain('Vitals & Biometrics');
  expect(seen, '"Labour care" was never in the menu, not even for a moment').not.toContain('Labour care');
  await expect(chartEntry(page)).toHaveCount(0);
  // The chart's other entries are there.
  for (const name of ['Patient summary', 'Vitals & Biometrics', 'Visits']) {
    await expect(leftMenu(page).getByRole('link', { name, exact: true })).toBeVisible();
  }
});

test('45. Every woman\'s chart has it; so has a patient of unknown sex', async ({ page }) => {
  const api = await backend();
  const withVisit = await madeUpPatient(api);
  const noVisit = await madeUpPatient(api, { visit: false });
  const unknown = await madeUpPatient(api, { gender: 'U' });

  await openChart(page, withVisit);
  await expect(chartEntry(page)).toBeVisible();

  await openChart(page, noVisit);
  await expect(chartEntry(page), 'shown with no active visit').toBeVisible();
  await follow(page);
  await expect(lc(page)).toHaveAttribute('data-state', 'no-visit');
  await expect(lc(page).locator('[data-labour-care-no-visit]')).toContainText(/visit/i);
  await expect(lc(page).locator('[data-labour-care-start]')).toHaveCount(0);

  await openChart(page, unknown);
  await expect(chartEntry(page), 'shown for a patient recorded as unknown').toBeVisible();
  await follow(page);
  await expectNotFemale(page);
});

test('46. A corrected registration', async ({ page }) => {
  const api = await backend();
  const her: Woman = await madeUpPatient(api, { gender: 'M' });
  await openChart(page, her);
  await expect(chartEntry(page)).toHaveCount(0);
  await markPage(page);

  await recordSex(api, her, 'F');
  // Her chart opened again, inside the app as a user would: the home page, then O3's search. The
  // browser page is not reloaded, so a sex remembered from the first opening would still be there.
  await homeLink(page).click();
  await expect(page).toHaveURL(/\/home(\/|$)/);
  await searchAndOpen(page, her);
  await expect(page).toHaveURL(new RegExp(`/patient/${her.uuid}/chart`));
  await menuSettled(page, her);
  await expect(chartEntry(page), 'the next opening of her chart shows the entry').toBeVisible();
  await expectSamePage(page);
  await follow(page);
  await expect(lc(page)).toHaveAttribute('data-state', 'not-started');
  await expect(lc(page).locator('[data-labour-care-start]')).toHaveText('Start labour care record');
});

test('47. A site that shows it to everyone', async ({ page }) => {
  await withSettings(page, { hideChartEntryFor: [] });
  const man = await madeUpPatient(await backend(), { gender: 'M' });
  await openChart(page, man);
  await expect(chartEntry(page), 'with an empty list, a man\'s chart has the entry').toBeVisible();
  await follow(page);
  await expectNotFemale(page);
});

test('48. A site that hides it for more', async ({ page }) => {
  await withSettings(page, { hideChartEntryFor: ['male', 'other', 'unknown', 'female'] });
  const api = await backend();
  const unknown = await madeUpPatient(api, { gender: 'U' });
  const woman = await madeUpPatient(api);
  await watchLinks(page, ['Labour care', 'Vitals & Biometrics']);
  await openChart(page, unknown);
  expect(await linksSeen(page), 'the watch works').toContain('Vitals & Biometrics');
  expect(await linksSeen(page), 'no entry for a patient recorded as unknown').not.toContain('Labour care');
  await expect(chartEntry(page)).toHaveCount(0);
  await openChart(page, woman);
  await expect(chartEntry(page), '"female" in the setting never hides it for a woman').toBeVisible();
});

test('49. The address still answers', async ({ page }) => {
  const man = await madeUpPatient(await backend(), { gender: 'M' });
  await open(page, man, '08:00');
  await expect(page).toHaveURL(/\/chart\/labour-care$/);
  await expectNotFemale(page);
});
