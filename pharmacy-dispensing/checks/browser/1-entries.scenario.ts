// Scenario 1 of the spec: the entries are there (the app menu's "Dispensing"; the chart's left menu).
// Not proven by planted faults (a demonstration).
import {
  appMenuLink,
  chartEntry,
  dateWords,
  daysBefore,
  expect,
  logIn,
  looselyWith,
  madeUpPatient,
  pd,
  searchBox,
  settings,
  settled,
  siteUrl,
  since,
  tab,
  test,
  today,
} from './support.ts';

test.describe('scenario 1: the entries are there', () => {
  test('the app menu holds "Dispensing", which opens the page on To dispense with its period', async ({ page }) => {
    await logIn(page);
    await (await appMenuLink(page)).click();
    await expect(page).toHaveURL(/\/openmrs\/spa\/pharmacy-dispensing\/?(\?.*)?$/);
    await settled(page, 'pharmacy');
    await expect(pd(page)).toContainText('Dispensing');
    const sinceDate = daysBefore(today(), settings().expiryDays);
    await expect(since(page)).toHaveAttribute('data-date', sinceDate);
    await expect(since(page)).toContainText(looselyWith(['Prescriptions since', { pattern: dateWords(sinceDate) }]));
    await expect(tab(page, 'toDispense')).toHaveAttribute('aria-selected', 'true');
    for (const k of ['paused', 'all'] as const) await expect(tab(page, k)).toHaveAttribute('aria-selected', 'false');
    await expect(searchBox(page)).toHaveValue('');
    await expect(page.getByLabel('Patient name or identifier')).toBeVisible();
  });

  test("a patient's chart has \"Dispensing\" in its left menu, opening the module's chart page", async ({ page }) => {
    const p = await madeUpPatient({ visit: false });
    await logIn(page);
    await page.goto(`${siteUrl}patient/${p.uuid}/chart`);
    await expect(chartEntry(page)).toBeVisible({ timeout: 60_000 });
    await chartEntry(page).click();
    await expect(page).toHaveURL(new RegExp(`/patient/${p.uuid}/chart/dispensing/?$`));
    await settled(page, 'chart');
  });
});
