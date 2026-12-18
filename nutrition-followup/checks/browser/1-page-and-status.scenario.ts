// Scenarios 1, 2 and 19: the entry, the page for a child with no record, and a record outside
// any episode. Each makes its own made-up child; records are added through the backend first.
import {
  addVisit,
  admitButton,
  backend,
  chartEntry,
  chartUrl,
  dischargeButton,
  expect,
  expectWords,
  flags,
  logIn,
  madeUpChild,
  nut,
  open,
  outsideNotice,
  recordVisitButton,
  settled,
  shown,
  statusLine,
  test,
  visitsEmpty,
  visitsTable,
} from './support.ts';

test.beforeEach(async ({ page }) => logIn(page));

test('1. The entry is there', async ({ page }) => {
  const p = await madeUpChild(await backend());
  await page.goto(chartUrl(p, ''));
  await expect(chartEntry(page)).toBeVisible({ timeout: 60_000 });
  await chartEntry(page).click();
  await expect(page).toHaveURL(new RegExp(`/openmrs/spa/patient/${p.uuid}/chart/nutrition$`));
  await settled(page);
});

test('2. Not in the programme', async ({ page }) => {
  const p = await madeUpChild(await backend());
  await open(page, p);
  await expect(nut(page)).toHaveAttribute('data-state', 'ready');
  await expect(statusLine(page)).toHaveAttribute('data-status', 'notEnrolled');
  await expect(statusLine(page)).toContainText('Not in the outpatient feeding programme');
  await expect(visitsEmpty(page), 'the visits list says no admission is recorded').toBeVisible();
  await expect(visitsEmpty(page)).toContainText(/no admission/i);
  await expect(visitsTable(page)).toHaveCount(0);
  await expect(admitButton(page)).toBeVisible();
  await expect(admitButton(page)).toContainText('Admit');
  await expect(recordVisitButton(page)).toHaveCount(0);
  await expect(dischargeButton(page)).toHaveCount(0);
  await expect(flags(page)).toHaveCount(0);
  await expect(outsideNotice(page)).toHaveCount(0);
});

test('19. A record outside an episode', async ({ page }) => {
  const api = await backend();
  const p = await madeUpChild(api);
  await addVisit(api, p, { date: '2026-12-01', weight: 7.0, muacMm: 110 });
  await open(page, p);
  await expect(statusLine(page)).toHaveAttribute('data-status', 'notEnrolled');
  await expect(statusLine(page)).toContainText('Not in the outpatient feeding programme');
  await expect(visitsEmpty(page), 'the visits list is empty').toBeVisible();
  await expect(visitsTable(page)).toHaveCount(0);
  const n = outsideNotice(page);
  await expect(n).toBeVisible();
  await expectWords(n, 'data-dates', ['2026-12-01']);
  await expect(n).toContainText(shown('2026-12-01'));
  await expect(admitButton(page)).toBeVisible();
  await expect(recordVisitButton(page)).toHaveCount(0);
  await expect(dischargeButton(page)).toHaveCount(0);
});
