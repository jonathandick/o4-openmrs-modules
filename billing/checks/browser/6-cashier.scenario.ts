// Scenarios 16 and 18 (the cashier's half) of the spec: the cashier page's totals over every row
// shown, and how much they change; could not load today's bills. The cashier page lists every bill
// made today on the backend, so these check their own patients' rows, sums over the rows shown,
// and changes. Not proven by planted faults (a demonstration).
import {
  BILL_A,
  TABS,
  TOTALS,
  TAB_WORDS,
  dayTable,
  decideDiscount,
  emptyLine,
  errorLine,
  expect,
  expectAttrs,
  failBillLists,
  loosely,
  madeUpPatient,
  money,
  openCashier,
  payThroughRest,
  raiseBill,
  requestDiscount,
  retry,
  row,
  rowAttr,
  rowsIn,
  settled,
  showTab,
  tab,
  test,
  total,
  totals,
  type Tab,
} from './support.ts';
import type { Page } from '@playwright/test';

/** The sums over every row shown on the All tab, as U1 gives them. */
async function sumsOfRows(page: Page): Promise<{ bills: number; billed: number; collected: number; waived: number; outstanding: number }> {
  await showTab(page, 'all');
  const n = (xs: string[]) => xs.reduce((s, x) => s + Number(x), 0);
  const table = dayTable(page);
  return {
    bills: await rowsIn(table).count(),
    billed: n(await rowAttr(table, 'total')),
    collected: n(await rowAttr(table, 'paid')),
    waived: n(await rowAttr(table, 'waived')),
    outstanding: n(await rowAttr(table, 'balance')),
  };
}

test.describe("the cashier page's totals and failures", () => {
  test('scenario 16: the totals equal the sums over all rows; the tab counts; a new bill of KES 500.00 changes them', async ({ page }) => {
    // The states scenarios 7, 9, 12 and 13 leave, made through REST as the module's data folder makes them.
    const p7 = await madeUpPatient({ payer: 'cash' });
    const b7 = await raiseBill(p7, BILL_A);
    await payThroughRest(b7.uuid, 'Cash', 40000);
    const p9 = await madeUpPatient({ payer: 'cash' });
    const b9 = await raiseBill(p9, BILL_A);
    await payThroughRest(b9.uuid, 'Cash', 40000);
    await payThroughRest(b9.uuid, 'Mobile money', 75050);
    const p12 = await madeUpPatient({ payer: 'cash' });
    const b12 = await raiseBill(p12, [['Consultation', 1]]);
    await decideDiscount(await requestDiscount(b12.uuid, 50000, 'Other: Made-up reason for a check'), 'APPROVED');
    const p13 = await madeUpPatient({ payer: 'cash' });
    const b13 = await raiseBill(p13, [['Consultation', 1]]);
    await requestDiscount(b13.uuid, 10000);

    await openCashier(page);
    await expectAttrs(row(page, b7.uuid), { status: 'partlyPaid', paid: '40000', balance: '75050' }, 'scenario 7');
    await expectAttrs(row(page, b9.uuid), { status: 'paid', paid: '115050', balance: '0' }, 'scenario 9');
    await expectAttrs(row(page, b12.uuid), { status: 'waived', waived: '50000', balance: '0' }, 'scenario 12');
    await expectAttrs(row(page, b13.uuid), { status: 'pending', waived: '0', balance: '50000' }, 'scenario 13');

    const before = await totals(page);
    expect(before, 'each total equals the sum over all rows shown').toEqual(await sumsOfRows(page));
    for (const k of TOTALS) {
      const v = before[k];
      const words = { bills: `Bills ${String(v)}`, billed: `Billed ${money(v)}`, collected: `Collected ${money(v)}`, waived: `Waived ${money(v)}`, outstanding: `Outstanding ${money(v)}` }[k];
      await expect(total(page, k), `total ${k} in words`).toContainText(loosely(words));
    }

    // The tabs: each count is the rows under it; the four statuses add up to All's; each row is under its own status.
    const allCount = Number(await tab(page, 'all').getAttribute('data-count'));
    expect(allCount).toBe(before.bills);
    let sum = 0;
    const statuses = await rowAttr(dayTable(page), 'status');
    for (const k of TABS.filter((t): t is Exclude<Tab, 'all'> => t !== 'all')) {
      const count = Number(await tab(page, k).getAttribute('data-count'));
      await expect(tab(page, k)).toContainText(TAB_WORDS[k]);
      expect(count, `${k}: the rows of that status on All`).toBe(statuses.filter((s) => s === k).length);
      await showTab(page, k);
      if (count === 0) {
        await expect(emptyLine(page, k)).toBeVisible();
      } else {
        await expect(rowsIn(dayTable(page)), `${k}: its rows`).toHaveCount(count);
        expect(new Set(await rowAttr(dayTable(page), 'status')), `${k}: only ${k} rows`).toEqual(new Set([k]));
      }
      sum += count;
    }
    expect(sum, "the four tabs add up to All's").toBe(allCount);
    await showTab(page, 'pending');
    expect(await totals(page), 'the totals are over all bills whichever tab is shown').toEqual(before);

    // A new bill of KES 500.00 through REST, and the page opened again.
    const p = await madeUpPatient({ payer: 'cash' });
    const added = await raiseBill(p, [['Consultation', 1]]);
    await page.reload();
    await settled(page, 'cashier');
    await expect(row(page, added.uuid)).toHaveCount(1);
    const after = await totals(page);
    expect(after.bills - before.bills, 'Bills +1').toBe(1);
    expect(after.billed - before.billed, 'Billed +KES 500.00').toBe(50000);
    expect(after.outstanding - before.outstanding, 'Outstanding +KES 500.00').toBe(50000);
    expect(after.collected - before.collected, 'Collected unchanged').toBe(0);
    expect(after.waived - before.waived, 'Waived unchanged').toBe(0);
    expect(after, 'still the sums over all rows shown').toEqual(await sumsOfRows(page));
  });

  test("scenario 18 (cashier): today's bills could not be read; Try again loads the page", async ({ page }) => {
    const letThrough = await failBillLists(page);
    await openCashier(page, { state: 'error' });
    await expect(errorLine(page)).toContainText(loosely("Could not load today's bills."));
    await expect(retry(page)).toContainText('Try again');
    for (const k of TOTALS) await expect(total(page, k), `no total ${k}`).toHaveCount(0);
    for (const k of TABS) await expect(tab(page, k), `no tab ${k}`).toHaveCount(0);

    await letThrough();
    await retry(page).click();
    await settled(page, 'cashier');
    await expect(errorLine(page)).toHaveCount(0);
    for (const k of TOTALS) await expect(total(page, k)).toHaveCount(1);
    for (const k of TABS) await expect(tab(page, k)).toHaveCount(1);
    await expect(tab(page, 'all')).toHaveAttribute('aria-selected', 'true');
  });
});
