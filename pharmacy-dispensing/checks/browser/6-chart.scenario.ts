// Scenarios 17 and 18 of the spec: the chart page with a patient's orders and record of dispensing;
// nothing ordered. Not proven by planted faults (a demonstration).
import {
  declineThroughFhir,
  emptyLine,
  expect,
  expectAttrs,
  expectOrder,
  inZone,
  loosely,
  madeUpPatient,
  memberNamed,
  openChart,
  pauseThroughFhir,
  pd,
  postEvent,
  prescribedMoment,
  prescriptionA,
  REASON_CLARIFY,
  REASON_UNAVAILABLE,
  settings,
  test,
  type MadeOrder,
} from './support.ts';

test.describe('the chart page', () => {
  test('scenario 17: three orders with their statuses and figures; three events newest first; no button to act', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    const now = Date.now();
    await postEvent(p, rx.A1, { kind: 'dispensed', quantity: 10, at: now - 3 * 60_000 });
    await pauseThroughFhir(p, rx.A3, now - 2 * 60_000);
    await declineThroughFhir(p, rx.A2, now - 60_000);
    const clarify = await memberNamed(settings().pauseReasonSetUuid, REASON_CLARIFY);
    const unavailable = await memberNamed(settings().declineReasonSetUuid, REASON_UNAVAILABLE);

    await openChart(page, p);
    await expect(pd(page)).toContainText('Dispensing');
    await expect(pd(page)).toContainText('Orders');
    await expect(pd(page)).toContainText(loosely('Record of dispensing'));

    // C1: by prescribedAt (to the minute, the browser's clock) newest first, ties by the order number's digits, the later first.
    const orders: [MadeOrder, string][] = [];
    for (const o of [rx.A1, rx.A2, rx.A3]) orders.push([o, inZone(await prescribedMoment(o.uuid))]);
    const digits = (n: string): number => Number(/(\d+)\D*$/.exec(n)?.[1] ?? -1);
    const expected = [...orders].sort((a, b) => (a[1] === b[1] ? digits(b[0].orderNumber) - digits(a[0].orderNumber) : a[1] < b[1] ? 1 : -1)).map(([o]) => o.uuid);

    const rows = pd(page).locator('table[data-pd-list="orders"] tr[data-pd-order-row]');
    await expect(rows).toHaveCount(3);
    expect(await rows.evaluateAll((rs) => rs.map((r) => r.getAttribute('data-uuid'))), 'orders newest first (C1)').toEqual(expected);
    const row = (o: MadeOrder) => pd(page).locator(`table[data-pd-list="orders"] tr[data-pd-order-row][data-uuid="${o.uuid}"]`);
    for (const [o] of orders) await expect(row(o), `${o.orderNumber} prescribed-at`).toHaveAttribute('data-prescribed-at', orders.find(([x]) => x === o)![1]);
    await expectOrder(row(rx.A1), { status: 'partlyDispensed', dispensed: 1000, left: 1100, authorised: 2100 }, 'A1');
    await expectOrder(row(rx.A2), { status: 'declined', dispensed: 0, left: 6000, authorised: 6000, fulfiller: 'DECLINED' }, 'A2');
    await expectOrder(row(rx.A3), { status: 'paused', dispensed: 0, left: 1500, authorised: 1500, fulfiller: 'ON_HOLD' }, 'A3');
    await expect(row(rx.A1)).toContainText(loosely('1 Tablet · Oral · Thrice daily · for 7 days'));
    await expect(row(rx.A2)).toContainText(loosely('+ 1 refill'));
    await expect(row(rx.A1)).toContainText('Amoxicillin 500mg');

    const events = pd(page).locator('table[data-pd-list="events"] tr[data-pd-event]');
    await expect(events).toHaveCount(3);
    expect(await events.evaluateAll((rs) => rs.map((r) => [r.getAttribute('data-kind'), r.getAttribute('data-order-uuid')])), 'the decline, the pause, the dispense').toEqual([
      ['declined', rx.A2.uuid],
      ['paused', rx.A3.uuid],
      ['dispensed', rx.A1.uuid],
    ]);
    await expectAttrs(events.nth(0), { reason: unavailable, at: inZone(now - 60_000) }, 'the decline');
    await expect(events.nth(0)).toContainText('Declined');
    await expect(events.nth(0)).toContainText(REASON_UNAVAILABLE);
    await expectAttrs(events.nth(1), { reason: clarify, at: inZone(now - 2 * 60_000) }, 'the pause');
    await expect(events.nth(1)).toContainText('Paused');
    await expect(events.nth(1)).toContainText(REASON_CLARIFY);
    await expectAttrs(events.nth(2), { quantity: '1000', counted: 'true', at: inZone(now - 3 * 60_000) }, 'the dispense');
    await expect(events.nth(2)).toContainText('Dispensed');
    await expect(events.nth(2)).toContainText(loosely('10 Tablet'));
    for (const i of [0, 1, 2]) await expect(events.nth(i)).toContainText('Super User');

    for (const k of ['dispense', 'pause', 'decline']) await expect(pd(page).locator(`[data-pd-${k}]`), `no [data-pd-${k}] on the chart page`).toHaveCount(0);
    for (const words of ['Dispense', 'Pause', 'Decline']) await expect(pd(page).getByRole('button', { name: words, exact: true })).toHaveCount(0);
    await expect(pd(page).locator('[data-pd-save]')).toHaveCount(0);
  });

  test('scenario 18: a patient with no drug order', async ({ page }) => {
    const p = await madeUpPatient({ visit: false });
    await openChart(page, p);
    await expect(emptyLine(page, 'orders')).toContainText(loosely('No drug order for this patient.'));
    await expect(emptyLine(page, 'events')).toContainText(loosely('Nothing dispensed yet.'));
    await expect(pd(page).locator('tr[data-pd-order-row]')).toHaveCount(0);
    await expect(pd(page).locator('[data-pd-event]')).toHaveCount(0);
  });
});
