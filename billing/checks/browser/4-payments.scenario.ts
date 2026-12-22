// Scenarios 7, 8, 9, 14, 15 and 19 of the spec: a part payment; payment answers refused; paid in
// full by two modes; an insurance payment; overpaid elsewhere; could not save. Not proven by
// planted faults (a demonstration).
import {
  BILL_A,
  closeButton,
  expect,
  expectAccepted,
  expectAttrs,
  expectBillActions,
  expectBillStatus,
  expectChartFigures,
  expectFigures,
  expectNotRefused,
  expectRefused,
  expectRow,
  failPayments,
  field,
  inZone,
  loosely,
  madeUpPatient,
  modeNamed,
  moment,
  openAction,
  openBill,
  openCashier,
  openChart,
  panel,
  paymentsIn,
  payThroughRest,
  pick,
  radio,
  radioValues,
  raiseBill,
  readBill,
  row,
  saveAndShowBill,
  saveButton,
  saveError,
  settled,
  showTab,
  test,
  typeInto,
  userText,
  valueOf,
} from './support.ts';

/** The modes' uuids by name. */
const modes = async (...names: string[]): Promise<string[]> => Promise.all(names.map(async (n) => (await modeNamed(n)).uuid));

test.describe('payments', () => {
  test('scenario 7: a part payment', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    const b = await raiseBill(p, BILL_A);
    await openCashier(page);
    const r = row(page, b.uuid);
    await expectRow(r, { total: 115050, paid: 0, waived: 0, balance: 115050, status: 'pending' });
    const saved = await readBill(b.uuid);
    await expectAttrs(r, {
      receipt: b.receipt,
      'patient-uuid': p.uuid,
      payer: 'cash',
      'backend-status': 'PENDING',
      'created-at': inZone(moment(saved.dateCreated)),
    });
    await expect(r).toContainText(p.name);
    await expect(r).toContainText(p.identifier);
    // Each item, in whatever order: the backend renumbers the lines of a bill made in one request.
    for (const item of ['Consultation', 'Malaria rapid test ×2', 'Wound dressing']) await expect(r).toContainText(loosely(item));
    await showTab(page, 'pending');
    await expect(row(page, b.uuid), 'under Pending').toHaveCount(1);
    await showTab(page, 'partlyPaid');
    await expect(row(page, b.uuid), 'not under Partly paid').toHaveCount(0);
    await showTab(page, 'all');

    await openBill(page, b.uuid);
    const pay = await openAction(page, b.uuid, 'payment');
    await expect(pay).toContainText(loosely(`Payment: ${b.receipt}`));
    expect(await radioValues(field(pay, 'mode')), 'Cash, Mobile money, in that order').toEqual(await modes('Cash', 'Mobile money'));
    await expect(field(pay, 'mode')).toContainText('Cash');
    await expect(field(pay, 'mode')).toContainText('Mobile money');
    expect(await valueOf(field(pay, 'amount'))).toBe('1150.50');
    await pick(field(pay, 'mode'), (await modeNamed('Cash')).uuid);
    await typeInto(field(pay, 'amount'), '400');
    await expectAccepted(pay);
    const bp = await saveAndShowBill(page, pay, b.uuid);

    await expect(paymentsIn(bp)).toHaveCount(1);
    const pr = paymentsIn(bp).first();
    await expect(pr).toHaveAttribute('data-amount', '40000');
    await expect(pr).toHaveAttribute('data-mode', new RegExp(`^(${(await modeNamed('Cash')).uuid}|Cash)$`));
    await expect(pr).toContainText('Cash');
    await expect(pr).toContainText(loosely('KES 400.00'));
    await expect(pr).toContainText(await userText());
    await expectFigures(bp, { paid: 40000, balance: 75050 });
    await expectBillStatus(bp, 'partlyPaid', 'POSTED');
    expect((await readBill(b.uuid)).status, "the backend's status").toBe('POSTED');

    // Item 15: the page behind the panel has read the bill again.
    await expectRow(row(page, b.uuid), { total: 115050, paid: 40000, waived: 0, balance: 75050, status: 'partlyPaid' });
    await closeButton(bp).click();
    await showTab(page, 'partlyPaid');
    await expect(row(page, b.uuid), 'moved to Partly paid').toHaveCount(1);
    await showTab(page, 'pending');
    await expect(row(page, b.uuid), 'no longer under Pending').toHaveCount(0);
  });

  test('scenario 8: payment, answers refused (balance KES 750.50)', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    const b = await raiseBill(p, BILL_A);
    await payThroughRest(b.uuid, 'Cash', 40000);
    await openCashier(page);
    await openBill(page, b.uuid);
    const pay = await openAction(page, b.uuid, 'payment');
    expect(await valueOf(field(pay, 'amount'))).toBe('750.50');
    await expectRefused(pay, 'mode', 'required');
    await expect(pay.locator('[data-bl-field-error="mode"]')).toContainText('Required.');
    await pick(field(pay, 'mode'), (await modeNamed('Cash')).uuid);
    await expectNotRefused(pay, 'mode');

    await typeInto(field(pay, 'amount'), '');
    await expectRefused(pay, 'amount', 'required');
    for (const a of ['abc', '750.505', '-10', '7.5e2']) {
      await typeInto(field(pay, 'amount'), a);
      await expectRefused(pay, 'amount', 'invalid');
    }
    await expect(pay.locator('[data-bl-field-error="amount"]')).toContainText(loosely('Not an amount: digits, with up to two after the point.'));
    for (const a of ['0', '0.00']) {
      await typeInto(field(pay, 'amount'), a);
      await expectRefused(pay, 'amount', 'zero');
    }
    await expect(pay.locator('[data-bl-field-error="amount"]')).toContainText(loosely('Must be more than 0.'));
    await typeInto(field(pay, 'amount'), '750.51');
    await expectRefused(pay, 'amount', 'overBalance');
    await expect(pay.locator('[data-bl-field-error="amount"]')).toContainText(loosely('More than the balance of KES 750.50.'));
    for (const a of ['750.50', '750.5']) {
      await typeInto(field(pay, 'amount'), a);
      await expectAccepted(pay);
    }
    await typeInto(field(pay, 'amount'), '1,000');
    await expectRefused(pay, 'amount', 'overBalance');
    expect((await readBill(b.uuid)).payments.filter((x) => x.voided !== true).length, 'nothing saved').toBe(1);
  });

  test('scenario 9: paid in full by two modes', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    const b = await raiseBill(p, BILL_A);
    await payThroughRest(b.uuid, 'Cash', 40000);
    await openCashier(page);
    await openBill(page, b.uuid);
    const pay = await openAction(page, b.uuid, 'payment');
    await pick(field(pay, 'mode'), (await modeNamed('Mobile money')).uuid);
    await typeInto(field(pay, 'amount'), '750.50');
    const bp = await saveAndShowBill(page, pay, b.uuid);
    await expectBillStatus(bp, 'paid');
    await expectFigures(bp, { paid: 115050, balance: 0 });
    await expect(paymentsIn(bp)).toHaveCount(2);
    expect(await paymentsIn(bp).evaluateAll((rs) => rs.map((r) => r.getAttribute('data-amount'))), 'oldest first').toEqual(['40000', '75050']);
    await expect(paymentsIn(bp).nth(0)).toContainText('Cash');
    await expect(paymentsIn(bp).nth(0)).toContainText(loosely('KES 400.00'));
    await expect(paymentsIn(bp).nth(1)).toContainText('Mobile money');
    await expect(paymentsIn(bp).nth(1)).toContainText(loosely('KES 750.50'));
    await expectBillActions(bp, false, false);
    await expect(bp).not.toContainText('Paid more than the total');
    await closeButton(bp).click();
    await showTab(page, 'paid');
    await expectRow(row(page, b.uuid), { total: 115050, paid: 115050, waived: 0, balance: 0, status: 'paid' });
  });

  test('scenario 14: an insurance payment', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'insurance' });
    const b = await raiseBill(p, [['Consultation', 1], ['Full blood count', 1]], 'insurance');
    expect(b.total, 'the bill of scenario 4').toBe(145000);
    await openChart(page, p);
    await openBill(page, b.uuid);
    const pay = await openAction(page, b.uuid, 'payment');
    expect(await radioValues(field(pay, 'mode')), 'Cash, Mobile money, Insurance').toEqual(await modes('Cash', 'Mobile money', 'Insurance'));
    await pick(field(pay, 'mode'), (await modeNamed('Insurance')).uuid);
    await typeInto(field(pay, 'amount'), '1450');
    const bp = await saveAndShowBill(page, pay, b.uuid);
    await expectBillStatus(bp, 'paid');
    await expectFigures(bp, { total: 145000, paid: 145000, balance: 0 });
    await expect(paymentsIn(bp).first()).toContainText('Insurance');
  });

  test('scenario 15: overpaid elsewhere', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    const b = await raiseBill(p, [['Consultation', 1]]);
    await payThroughRest(b.uuid, 'Cash', 60000);
    await openChart(page, p);
    const bp = await openBill(page, b.uuid);
    await expectBillStatus(bp, 'paid');
    await expectFigures(bp, { total: 50000, paid: 60000, balance: 0, credit: 10000 });
    await expect(bp).toContainText(loosely('Paid more than the total by KES 100.00'));
    await expectBillActions(bp, false, false);
    await expectChartFigures(page, 0, 0);
  });

  test('scenario 19: could not save a payment', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    const b = await raiseBill(p, BILL_A);
    const stopped = await failPayments(page);
    await openChart(page, p);
    await openBill(page, b.uuid);
    const pay = await openAction(page, b.uuid, 'payment');
    const cash = (await modeNamed('Cash')).uuid;
    await pick(field(pay, 'mode'), cash);
    await typeInto(field(pay, 'amount'), '400');
    await expectAccepted(pay);
    await saveButton(pay).click();
    await expect(saveError(pay)).toBeVisible({ timeout: 30_000 });
    await expect(saveError(pay)).toContainText(loosely('Could not save. Nothing was changed.'));
    expect(stopped(), 'the payment was sent and stopped').toBeGreaterThan(0);
    await expect(panel(page, 'payment'), 'the panel stays').toBeVisible();
    await expect(radio(field(pay, 'mode'), cash), 'the mode kept').toBeChecked();
    expect(await valueOf(field(pay, 'amount')), 'the amount kept').toBe('400');

    expect((await readBill(b.uuid)).payments.filter((x) => x.voided !== true), 'nothing saved').toEqual([]);
    await page.reload();
    await settled(page, 'chart');
    await expectAttrs(row(page, b.uuid), { paid: '0', balance: '115050', status: 'pending' });
    await expectChartFigures(page, 115050, 1);
  });
});
