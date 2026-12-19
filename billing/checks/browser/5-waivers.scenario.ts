// Scenarios 10 to 13 of the spec: a part waiver, then paid; waiver answers refused; wholly waived;
// a waiver left unapproved (then rejected) by the backend. Not proven by planted faults (a
// demonstration).
import {
  BILL_A,
  choose,
  closeButton,
  decideDiscount,
  discountsOf,
  expect,
  expectAccepted,
  expectBillActions,
  expectBillStatus,
  expectFigures,
  expectNotRefused,
  expectRefused,
  expectRow,
  field,
  loosely,
  madeUpPatient,
  minor,
  modeNamed,
  openAction,
  openBill,
  openCashier,
  openChart,
  optionValues,
  payThroughRest,
  pick,
  radio,
  raiseBill,
  readBill,
  requestDiscount,
  row,
  saveAndShowBill,
  settled,
  settings,
  showTab,
  test,
  theUser,
  typeInto,
  userText,
  valueOf,
  waiverPart,
} from './support.ts';

const WORDS = 'Made-up reason for a check';

/** A discount's approver is the admin: by uuid, or by a name the session gives the admin. */
async function approverIsAdmin(d: Record<string, unknown>): Promise<boolean> {
  const a = d['approver'] as { uuid?: string; display?: string } | string | undefined;
  const u = await theUser();
  if (typeof a === 'string') return a === u.uuid || u.names.includes(a);
  return !!a && (a.uuid === u.uuid || u.names.some((n) => (a.display ?? '').includes(n)));
}

test.describe('waivers', () => {
  test('scenario 10: a part waiver, then paid', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    const b = await raiseBill(p, BILL_A);
    await payThroughRest(b.uuid, 'Cash', 40000);
    await openChart(page, p);
    await openBill(page, b.uuid);
    const w = await openAction(page, b.uuid, 'waiver');
    await expect(w).toContainText(loosely(`Waiver: ${b.receipt}`));
    await expect(w).toContainText(loosely('A bill can be waived once. The waiver is recorded and approved in your name.'));
    await expect(radio(field(w, 'how'), 'whole'), 'Whole balance by default').toBeChecked();
    await pick(field(w, 'how'), 'part');
    expect(await valueOf(field(w, 'amount')), 'the amount starts empty').toBe('');
    await typeInto(field(w, 'amount'), '250.50');
    await choose(field(w, 'reason'), 'unableToPay');
    await expectAccepted(w);
    const bp = await saveAndShowBill(page, w, b.uuid);

    await expect(waiverPart(bp)).toHaveAttribute('data-amount', '25050');
    await expect(waiverPart(bp)).toHaveAttribute('data-status', 'APPROVED');
    await expect(waiverPart(bp)).toHaveAttribute('data-justification', 'Unable to pay');
    await expect(waiverPart(bp)).toContainText(loosely('KES 250.50'));
    await expect(waiverPart(bp)).toContainText('Unable to pay');
    await expect(waiverPart(bp)).toContainText(await userText());
    await expectFigures(bp, { waived: 25050, balance: 50000 });
    await expectBillStatus(bp, 'partlyPaid');
    await expectBillActions(bp, true, false);

    const ds = await discountsOf(b.uuid);
    expect(ds.length, 'one discount').toBe(1);
    const d = ds[0]!;
    expect(d['discountType']).toBe('FIXED_AMOUNT');
    expect(minor(d['discountValue'] ?? d['discountAmount'])).toBe(25050);
    expect(d['justification']).toBe('Unable to pay');
    expect(d['status']).toBe('APPROVED');
    expect(await approverIsAdmin(d), 'approved by the admin').toBe(true);

    const pay = await openAction(page, b.uuid, 'payment');
    await pick(field(pay, 'mode'), (await modeNamed('Cash')).uuid);
    await typeInto(field(pay, 'amount'), '500');
    const after = await saveAndShowBill(page, pay, b.uuid);
    await expectBillStatus(after, 'paid');
    await expectFigures(after, { paid: 90000, waived: 25050, balance: 0 });
    await expectBillActions(after, false, false);
  });

  test('scenario 11: waiver, answers refused', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    const b = await raiseBill(p, BILL_A);
    await openChart(page, p);
    await openBill(page, b.uuid);
    const w = await openAction(page, b.uuid, 'waiver');
    expect(await optionValues(field(w, 'reason')), "the settings' reasons").toEqual(settings().waiverReasons.map((r) => r.id));
    await expect(field(w, 'amount'), 'no amount for the whole balance').toHaveCount(0);
    await expectRefused(w, 'reason', 'required');

    await pick(field(w, 'how'), 'part');
    await typeInto(field(w, 'amount'), '');
    await expectRefused(w, 'amount', 'required');
    await typeInto(field(w, 'amount'), '0');
    await expectRefused(w, 'amount', 'zero');
    await typeInto(field(w, 'amount'), '1150.51');
    await expectRefused(w, 'amount', 'overBalance');
    await typeInto(field(w, 'amount'), '100');
    await expectNotRefused(w, 'amount');
    await expectRefused(w, 'reason', 'required');

    await expect(field(w, 'reasonWords'), 'no words before Other').toHaveCount(0);
    await choose(field(w, 'reason'), settings().otherWaiverReason);
    await expectNotRefused(w, 'reason');
    await expectRefused(w, 'reasonWords', 'required');
    await typeInto(field(w, 'reasonWords'), WORDS);
    await expectAccepted(w);

    await pick(field(w, 'how'), 'whole');
    await expect(field(w, 'amount'), 'no amount for the whole balance').toHaveCount(0);
    await expectAccepted(w);
    expect(await discountsOf(b.uuid), 'nothing saved').toEqual([]);
  });

  test('scenario 12: wholly waived', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    const b = await raiseBill(p, [['Consultation', 1]]);
    await openCashier(page);
    await openBill(page, b.uuid);
    const w = await openAction(page, b.uuid, 'waiver');
    await expect(radio(field(w, 'how'), 'whole')).toBeChecked();
    await choose(field(w, 'reason'), settings().otherWaiverReason);
    await typeInto(field(w, 'reasonWords'), WORDS);
    const bp = await saveAndShowBill(page, w, b.uuid);
    await expectBillStatus(bp, 'waived', 'PENDING');
    await expectFigures(bp, { waived: 50000, balance: 0 });
    await expect(waiverPart(bp)).toHaveAttribute('data-justification', `Other: ${WORDS}`);
    await expect(waiverPart(bp)).toContainText(loosely(`Other: ${WORDS}`));
    await expectBillActions(bp, false, false);
    await expectRow(row(page, b.uuid), { total: 50000, paid: 0, waived: 50000, balance: 0, status: 'waived' });
    await closeButton(bp).click();
    await showTab(page, 'waived');
    await expect(row(page, b.uuid), 'under Waived').toHaveCount(1);

    expect((await readBill(b.uuid)).status, "the backend's status is still PENDING").toBe('PENDING');
    const ds = await discountsOf(b.uuid);
    expect(ds.map((d) => d['status'])).toEqual(['APPROVED']);
  });

  test('scenario 13: a waiver awaiting approval, then rejected, by the backend: not counted', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    const b = await raiseBill(p, [['Consultation', 1]]);
    const discount = await requestDiscount(b.uuid, 10000);
    await openChart(page, p);
    let bp = await openBill(page, b.uuid);
    await expect(waiverPart(bp)).toHaveAttribute('data-status', 'PENDING');
    await expect(waiverPart(bp)).toContainText(loosely('Waiver awaiting approval: not counted'));
    await expectFigures(bp, { waived: 0, balance: 50000 });
    await expectBillStatus(bp, 'pending');
    await expectBillActions(bp, true, false);
    await expect(row(page, b.uuid)).toHaveAttribute('data-status', 'pending');

    await decideDiscount(discount, 'REJECTED');
    await page.reload();
    await settled(page, 'chart');
    bp = await openBill(page, b.uuid);
    await expect(waiverPart(bp)).toHaveAttribute('data-status', 'REJECTED');
    await expect(waiverPart(bp)).toContainText(loosely('Waiver rejected: not counted'));
    await expectFigures(bp, { waived: 0, balance: 50000 });
    await expectBillStatus(bp, 'pending');
    await expectBillActions(bp, true, false);
  });
});
