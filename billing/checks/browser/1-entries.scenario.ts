// Scenario 1 of the spec: the entries are there (the app menu's "Cashier", the chart's "Bills").
// Not proven by planted faults (a demonstration).
import {
  appMenuLink,
  bl,
  chartEntry,
  day,
  expect,
  logIn,
  madeUpPatient,
  settled,
  siteUrl,
  tab,
  test,
  today,
} from './support.ts';

test.describe('scenario 1: the entries are there', () => {
  test('the app menu holds "Cashier"; it opens /openmrs/spa/cashier on the All tab, today', async ({ page }) => {
    await logIn(page);
    const link = await appMenuLink(page);
    await link.click();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/openmrs/spa/cashier');
    await settled(page, 'cashier');
    await expect(bl(page)).toContainText('Cashier');
    await expect(tab(page, 'all')).toHaveAttribute('aria-selected', 'true');
    for (const k of ['pending', 'partlyPaid', 'paid', 'waived'] as const) await expect(tab(page, k)).not.toHaveAttribute('aria-selected', 'true');
    await expect(day(page)).toHaveAttribute('data-date', today());
    await expect(day(page)).toContainText('Today');
  });

  test('a patient\'s chart has "Bills" in its left menu, opening the module\'s chart page', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    await logIn(page);
    await page.goto(`${siteUrl}patient/${p.uuid}/chart`);
    await expect(chartEntry(page)).toBeVisible({ timeout: 60_000 });
    await chartEntry(page).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe(`/openmrs/spa/patient/${p.uuid}/chart/bills`);
    await settled(page, 'chart');
  });
});
