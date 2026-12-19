// Scenarios 6, 17 and 18 (the chart's half) of the spec: no active visit; the chart's figures; could
// not load the patient's bills. Not proven by planted faults (a demonstration).
import {
  BILL_A,
  emptyLine,
  errorLine,
  expect,
  expectAttrs,
  expectChartFigures,
  failBillLists,
  inZone,
  loosely,
  madeUpPatient,
  moment,
  newBillButton,
  noVisitLine,
  openCashier,
  openChart,
  owing,
  patientTable,
  payThroughRest,
  payerLine,
  raiseBill,
  readBill,
  retry,
  row,
  rowAttr,
  rowsIn,
  settled,
  test,
  unpaid,
} from './support.ts';

test.describe('the chart page', () => {
  test('scenario 6: no active visit; a bill with no visit is listed, "No visit" on the cashier page', async ({ page }) => {
    const p = await madeUpPatient({ visit: false });
    await openChart(page, p);
    await expect(payerLine(page)).toHaveAttribute('data-kind', 'noVisit');
    await expect(payerLine(page)).toContainText(loosely('No active visit'));
    await expect(noVisitLine(page)).toContainText(loosely('A bill is raised in a visit. Start a visit for this patient to raise a bill.'));
    await expect(newBillButton(page), 'no "New bill"').toHaveCount(0);
    await expect(emptyLine(page, 'patient')).toContainText(loosely('No bill for this patient.'));

    const b = await raiseBill(p, [['Consultation', 1]]);
    expect((await readBill(b.uuid)).visit, 'the backend kept no visit').toBeNull();
    await page.reload();
    await settled(page, 'chart');
    await expect(rowsIn(patientTable(page))).toHaveCount(1);
    await expectAttrs(row(page, b.uuid), { payer: 'noVisit', total: '50000', balance: '50000', status: 'pending', receipt: b.receipt, 'patient-uuid': p.uuid });
    await expect(newBillButton(page), 'still no "New bill"').toHaveCount(0);
    await expect(noVisitLine(page)).toBeVisible();

    await openCashier(page, { logIn: false });
    await expectAttrs(row(page, b.uuid), { payer: 'noVisit', 'patient-uuid': p.uuid });
    await expect(row(page, b.uuid)).toContainText('No visit');
    await expect(row(page, b.uuid)).toContainText(p.name);
    await expect(row(page, b.uuid)).toContainText(p.identifier);
  });

  test("scenario 17: the chart's figures with three bills (one unpaid, one paid, one part paid); rows newest first", async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    const a = await raiseBill(p, BILL_A);
    const paid = await raiseBill(p, [['Consultation', 1]]);
    await payThroughRest(paid.uuid, 'Cash', 50000);
    const part = await raiseBill(p, [['Consultation', 1]]);
    await payThroughRest(part.uuid, 'Cash', 20000);

    await openChart(page, p);
    await expectChartFigures(page, 145050, 2);
    await expect(owing(page)).toContainText(loosely('KES 1,450.50'));
    await expect(unpaid(page)).toContainText('2');
    await expect(rowsIn(patientTable(page))).toHaveCount(3);
    await expectAttrs(row(page, a.uuid), { total: '115050', paid: '0', balance: '115050', status: 'pending' });
    await expectAttrs(row(page, paid.uuid), { total: '50000', paid: '50000', balance: '0', status: 'paid' });
    await expectAttrs(row(page, part.uuid), { total: '50000', paid: '20000', balance: '30000', status: 'partlyPaid' });

    // L2: by the time created (to the minute, on the browser's clock), newest first; ties by receipt number as text, the greater first.
    const made = await Promise.all([a, paid, part].map(async (x) => ({ uuid: x.uuid, receipt: x.receipt, at: inZone(moment((await readBill(x.uuid)).dateCreated)) })));
    const want = [...made].sort((x, y) => (x.at !== y.at ? (x.at < y.at ? 1 : -1) : x.receipt < y.receipt ? 1 : x.receipt > y.receipt ? -1 : 0)).map((x) => x.uuid);
    expect(await rowAttr(patientTable(page), 'uuid')).toEqual(want);
    for (const x of made) await expect(row(page, x.uuid)).toHaveAttribute('data-created-at', x.at);
  });

  test("scenario 18 (chart): the patient's bills could not be read; Try again", async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    await raiseBill(p, [['Consultation', 1]]);
    const letThrough = await failBillLists(page);
    await openChart(page, p, { state: 'error' });
    await expect(errorLine(page)).toContainText(loosely("Could not load this patient's bills."));
    await expect(retry(page)).toContainText('Try again');
    await expect(newBillButton(page), 'no "New bill"').toHaveCount(0);
    await expect(patientTable(page), 'no list').toHaveCount(0);
    await expect(owing(page), 'no balance owing').toHaveCount(0);

    await letThrough();
    await retry(page).click();
    await settled(page, 'chart');
    await expectChartFigures(page, 50000, 1);
    await expect(newBillButton(page)).toBeVisible();
  });
});
