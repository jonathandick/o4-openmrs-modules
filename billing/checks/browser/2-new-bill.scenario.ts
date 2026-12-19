// Scenarios 2 to 5 of the spec: a new bill from the chart (cash payer already set; answers refused;
// payer not set, insurance; payer not set, cash). Not proven by planted faults (a demonstration).
import {
  MEMBER,
  SCHEME,
  addLine,
  anyFieldError,
  billStatus,
  billsOf,
  cashPointOf,
  choose,
  chooseService,
  emptyLine,
  expect,
  expectAccepted,
  expectBillActions,
  expectBillStatus,
  expectChartFigures,
  expectFigures,
  expectNotRefused,
  expectRefused,
  field,
  linesIn,
  loosely,
  madeUpPatient,
  money,
  newBillButton,
  newLine,
  newLines,
  newTotal,
  openChart,
  openNewBill,
  panel,
  patientTable,
  payerLine,
  pick,
  readBill,
  rowsIn,
  saveButton,
  settings,
  test,
  typeInto,
  valueOf,
  visitAttributes,
  type Patient,
} from './support.ts';
import type { Locator, Page } from '@playwright/test';

/** A new-bill line's unit price: `data-value` (minor units, or empty), `data-basis`, and the words. */
async function expectUnitPrice(p: Locator, i: number, value: number | null, basis: 'cash' | 'insurance' | '', fellBack = false): Promise<void> {
  const u = newLine(p, i).locator('[data-bl-unit-price]');
  await expect(u, `line ${String(i)} unit price`).toHaveAttribute('data-value', value === null ? '' : String(value));
  await expect(u, `line ${String(i)} basis`).toHaveAttribute('data-basis', basis);
  if (value === null) await expect(u).toContainText('—');
  else await expect(u).toContainText(loosely(money(value)));
  if (fellBack) await expect(newLine(p, i)).toContainText('cash price');
  else if (value !== null) await expect(newLine(p, i)).not.toContainText('cash price');
}
/** A new-bill line's total (`data-value`, and the words). */
async function expectLineTotal(p: Locator, i: number, value: number): Promise<void> {
  const t = newLine(p, i).locator('[data-bl-line-total]');
  await expect(t, `line ${String(i)} total`).toHaveAttribute('data-value', String(value));
  await expect(t).toContainText(loosely(money(value)));
}

/** Creates the bill: "Create bill" on; the panel then shows the new bill; gives its uuid. */
async function createBill(page: Page, p: Locator): Promise<string> {
  await expect(saveButton(p)).toBeEnabled();
  await expect(saveButton(p)).toContainText('Create bill');
  await saveButton(p).click();
  const b = panel(page, 'bill');
  await expect(b).toBeVisible({ timeout: 30_000 });
  const uuid = (await b.getAttribute('data-bill-uuid')) ?? '';
  expect(uuid, 'the new bill has a uuid').not.toBe('');
  return uuid;
}

/** The visit's payer attributes as the backend has them: method, scheme, policy number (or undefined). */
async function payerSaved(p: Patient): Promise<{ method?: string; scheme?: string; policy?: string }> {
  const t = settings().payerAttributeTypes;
  const a = await visitAttributes(p.visitUuid!);
  const v = (uuid: string) => a.find(([k]) => k === uuid)?.[1];
  return { method: v(t.paymentMethod), scheme: v(t.insuranceScheme), policy: v(t.policyNumber) };
}

test.describe('scenarios 2 to 5: a new bill', () => {
  test('scenario 2: a new bill, cash payer already set', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    await openChart(page, p);
    await expect(payerLine(page)).toHaveAttribute('data-kind', 'cash');
    await expect(payerLine(page)).toContainText(loosely('Payer: Cash'));
    await expectChartFigures(page, 0, 0);
    await expect(emptyLine(page, 'patient')).toContainText(loosely('No bill for this patient.'));

    const n = await openNewBill(page);
    await expect(n).toContainText('New bill');
    await expect(newLines(n), 'one empty line').toHaveCount(1);
    await expect(field(n, 'payer'), 'no payer question').toHaveCount(0);
    await expect(n.locator('[data-bl-payer-set]')).toHaveAttribute('data-kind', 'cash');
    await expect(newLine(n, 0).locator('[data-bl-remove-line]'), 'no Remove with one line').toHaveCount(0);
    await expectRefused(n, 'lines', 'required');
    await expect(anyFieldError(n)).toHaveCount(1);
    await expect(saveButton(n), '"Create bill" off').toBeDisabled();

    await chooseService(n, 0, 'Consultation');
    expect(await valueOf(field(n, 'lines.0.quantity'))).toBe('1');
    await expectUnitPrice(n, 0, 50000, 'cash');
    await addLine(n).click();
    await expect(newLines(n)).toHaveCount(2);
    await chooseService(n, 1, 'Malaria rapid test');
    await typeInto(field(n, 'lines.1.quantity'), '2');
    await expectUnitPrice(n, 1, 25000, 'cash');
    await expectLineTotal(n, 1, 50000);
    await addLine(n).click();
    await chooseService(n, 2, 'Wound dressing');
    await expectUnitPrice(n, 2, 15050, 'cash');
    await expect(newTotal(n)).toHaveAttribute('data-value', '115050');
    await expect(newTotal(n)).toContainText(loosely(money(115050)));
    await expectAccepted(n);

    const uuid = await createBill(page, n);
    const saved = await readBill(uuid);
    const b = panel(page, 'bill');
    await expect(b).toContainText(loosely(`Bill ${saved.receiptNumber}`));
    await expectBillStatus(b, 'pending');
    await expect(linesIn(b)).toHaveCount(3);
    const lines = await linesIn(b).evaluateAll((rs) => rs.map((r) => ['service', 'quantity', 'unit-price', 'line-total'].map((k) => r.getAttribute(`data-${k}`))));
    expect(lines).toEqual([
      ['Consultation', '1', '50000', '50000'],
      ['Malaria rapid test', '2', '25000', '50000'],
      ['Wound dressing', '1', '15050', '15050'],
    ]);
    await expectFigures(b, { total: 115050, paid: 0, waived: 0, balance: 115050 });
    await expect(b).toContainText(loosely('No payment.'));
    await expectBillActions(b, true, true);

    await expectChartFigures(page, 115050, 1);
    await expect(rowsIn(patientTable(page))).toHaveCount(1);
    await expect(rowsIn(patientTable(page)).first()).toHaveAttribute('data-uuid', uuid);

    expect(saved.visit?.uuid, 'the bill has the visit').toBe(p.visitUuid);
    expect(saved.status).toBe('PENDING');
    expect(await cashPointOf(uuid), "the setting's cash point").toBe(settings().cashPointUuid);
    const items = saved.lineItems.filter((l) => l.voided !== true).sort((x, y) => x.lineItemOrder - y.lineItemOrder);
    expect(items.map((l) => [Number(l.price), Number(l.quantity)])).toEqual([
      [500, 1],
      [250, 2],
      [150.5, 1],
    ]);
  });

  test('scenario 3: new bill, answers refused', async ({ page }) => {
    const p = await madeUpPatient({ payer: 'cash' });
    await openChart(page, p);
    const n = await openNewBill(page);
    await chooseService(n, 0, 'Consultation');
    for (const q of ['0', '100', '1.5']) {
      await typeInto(field(n, 'lines.0.quantity'), q);
      await expectRefused(n, 'lines.0.quantity', 'invalid');
    }
    await typeInto(field(n, 'lines.0.quantity'), '');
    await expectRefused(n, 'lines.0.quantity', 'required');
    await typeInto(field(n, 'lines.0.quantity'), '007');
    await expectNotRefused(n, 'lines.0.quantity');
    await expectAccepted(n);
    await expectLineTotal(n, 0, 350000);

    await addLine(n).click();
    await chooseService(n, 1, 'Consultation');
    await expectRefused(n, 'lines.1.service', 'duplicate', 0);
    await addLine(n).click();
    await expect(newLines(n)).toHaveCount(3);
    await expectRefused(n, 'lines.2.service', 'required');
    await expectRefused(n, 'lines.1.service', 'duplicate', 0);

    await newLine(n, 2).locator('[data-bl-remove-line]').click();
    await expect(newLines(n)).toHaveCount(2);
    await expectNotRefused(n, 'lines.2.service');
    await expectRefused(n, 'lines.1.service', 'duplicate', 0);
    await newLine(n, 1).locator('[data-bl-remove-line]').click();
    await expect(newLines(n)).toHaveCount(1);
    await expectAccepted(n);
  });

  test('scenario 4: new bill, payer not set, insurance', async ({ page }) => {
    const p = await madeUpPatient();
    await openChart(page, p);
    await expect(payerLine(page)).toHaveAttribute('data-kind', 'notSet');
    await expect(payerLine(page)).toContainText(loosely('Payer: not set'));

    const n = await openNewBill(page);
    await expect(field(n, 'payer')).toHaveCount(1);
    await expect(n.locator('[data-bl-payer-set]')).toHaveCount(0);
    await expectRefused(n, 'payer', 'required');
    await chooseService(n, 0, 'Consultation');
    await expectUnitPrice(n, 0, null, '');
    await expectRefused(n, 'payer', 'required');

    await pick(field(n, 'payer'), 'insurance');
    await expectNotRefused(n, 'payer');
    await expectRefused(n, 'scheme', 'required');
    await expectRefused(n, 'memberNumber', 'required');
    const schemes = await field(n, 'scheme').locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
    expect(schemes[0], 'an empty first option').toBe('');
    await choose(field(n, 'scheme'), SCHEME);
    await typeInto(field(n, 'memberNumber'), MEMBER);
    await expectNotRefused(n, 'scheme');
    await expectNotRefused(n, 'memberNumber');
    await expectUnitPrice(n, 0, 80000, 'insurance');
    await addLine(n).click();
    await chooseService(n, 1, 'Full blood count');
    await expectUnitPrice(n, 1, 65000, 'cash', true);
    await expect(newTotal(n)).toHaveAttribute('data-value', '145000');
    await expectAccepted(n);

    const uuid = await createBill(page, n);
    await expectFigures(panel(page, 'bill'), { total: 145000 });
    await expect(payerLine(page)).toHaveAttribute('data-kind', 'insurance');
    await expect(payerLine(page)).toHaveAttribute('data-scheme', SCHEME);
    await expect(payerLine(page)).toHaveAttribute('data-member-number', MEMBER);
    await expect(payerLine(page)).toContainText(loosely(`Payer: Insurance · ${SCHEME} · member ${MEMBER}`));
    expect(await payerSaved(p)).toEqual({ method: 'Insurance', scheme: SCHEME, policy: MEMBER });
    const saved = await readBill(uuid);
    const items = saved.lineItems.filter((l) => l.voided !== true).sort((x, y) => x.lineItemOrder - y.lineItemOrder);
    expect(items.map((l) => Number(l.price))).toEqual([800, 650]);
  });

  test('scenario 5: new bill, payer not set, cash', async ({ page }) => {
    const p = await madeUpPatient();
    await openChart(page, p);
    await expect(payerLine(page)).toHaveAttribute('data-kind', 'notSet');
    const n = await openNewBill(page);
    await pick(field(n, 'payer'), 'cash');
    await expect(field(n, 'scheme'), 'no scheme for cash').toHaveCount(0);
    await expect(field(n, 'memberNumber'), 'no member number for cash').toHaveCount(0);
    await chooseService(n, 0, 'Consultation');
    await expectUnitPrice(n, 0, 50000, 'cash');
    await expectAccepted(n);
    await createBill(page, n);
    await expect(billStatus(panel(page, 'bill'))).toHaveAttribute('data-status', 'pending');
    await expect(payerLine(page)).toHaveAttribute('data-kind', 'cash');
    expect(await payerSaved(p)).toEqual({ method: 'Cash', scheme: undefined, policy: undefined });
    expect((await billsOf(p)).length).toBe(1);
    await expect(newBillButton(page)).toBeVisible();
  });
});
