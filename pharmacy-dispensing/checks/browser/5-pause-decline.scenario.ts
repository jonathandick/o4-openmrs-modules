// Scenarios 7, 9, 10 and 11 of the spec: a pause; dispensing a paused order; a decline (and a
// prescription done); an order stopped by the prescriber. Not proven by planted faults (a
// demonstration).
import {
  REASON_CLARIFY,
  REASON_UNAVAILABLE,
  RX_STATUS_WORDS,
  card,
  closeButton,
  codes,
  discontinue,
  dispenseOnScreen,
  eventsIn,
  eventsOf,
  expect,
  expectAccepted,
  expectActions,
  expectAttrs,
  expectOrder,
  expectRefused,
  field,
  fieldError,
  findPatient,
  loosely,
  madeUpPatient,
  memberNamed,
  openAction,
  openPrescription,
  optionValues,
  panel,
  pauseThroughFhir,
  prescriptionA,
  reasonOnScreen,
  requestOf,
  rxRow,
  saveAndShowPrescription,
  saveButton,
  settings,
  showTab,
  tab,
  test,
  typeInto,
  choose,
} from './support.ts';

test.describe('pausing and declining', () => {
  test('scenario 7: a pause of A3 with a reason; the prescription still To dispense', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    const clarify = await memberNamed(settings().pauseReasonSetUuid, REASON_CLARIFY);
    await findPatient(page, p);
    await openPrescription(page, rx.encounter.uuid);
    const d = await openAction(page, rx.encounter.uuid, rx.A3.uuid, 'pause');
    await expect(d).toContainText(loosely('Pause: Advil 400mg'));
    await expect(d).toContainText(loosely('A paused order can still be dispensed; dispensing it ends the pause.'));
    expect((await optionValues(field(d, 'reason')))[0], 'an empty first option').toBe('');
    expect(await optionValues(field(d, 'reason'))).toContain(clarify);
    await expectRefused(d, 'reason', 'required');
    await expect(fieldError(d, 'reason')).toContainText(loosely('Required.'));
    await expect(saveButton(d)).toContainText('Save pause');
    await choose(field(d, 'reason'), clarify);
    await expectAccepted(d);
    const rxPanel = await saveAndShowPrescription(page, d, rx.encounter.uuid);

    const a3 = card(rxPanel, rx.A3.uuid);
    await expectOrder(a3, { status: 'paused', dispensed: 0, left: 1500, fulfiller: 'ON_HOLD', backendStatus: 'active' }, 'A3');
    await expectActions(a3, true, false, true, 'A3');
    await expect(eventsIn(a3)).toHaveCount(1);
    await expectAttrs(eventsIn(a3).first(), { kind: 'paused', reason: clarify, quantity: '', substituted: 'false' }, 'the pause');
    await expect(eventsIn(a3).first()).toContainText(loosely('Paused'));
    await expect(eventsIn(a3).first()).toContainText(loosely(REASON_CLARIFY));
    await expect(rxPanel.locator('[data-pd-prescription-status]')).toHaveAttribute('data-status', 'toDispense');
    await expect(rxPanel.locator('[data-pd-prescription-status]')).toContainText(RX_STATUS_WORDS.toDispense);
    await expectOrder(card(rxPanel, rx.A1.uuid), { status: 'awaiting', dispensed: 0, left: 2100 }, 'A1');
    await expectOrder(card(rxPanel, rx.A2.uuid), { status: 'awaiting', dispensed: 0, left: 6000 }, 'A2');

    const saved = await eventsOf(rx.A3.uuid);
    expect(saved).toHaveLength(1);
    expect(saved[0]!.status).toBe('on-hold');
    expect(codes(saved[0]!.statusReasonCodeableConcept)).toContain(clarify);
    expect((await requestOf(rx.A3.uuid)).fulfiller).toBe('ON_HOLD');
  });

  test('scenario 9: dispensing a paused order ends the pause (fulfiller cleared), then in full (COMPLETED)', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    await pauseThroughFhir(p, rx.A3, Date.now() - 2 * 60_000);
    await findPatient(page, p);
    let rxPanel = await openPrescription(page, rx.encounter.uuid);
    await expectOrder(card(rxPanel, rx.A3.uuid), { status: 'paused', dispensed: 0, left: 1500, fulfiller: 'ON_HOLD' }, 'A3 paused');

    rxPanel = await dispenseOnScreen(page, rx.encounter.uuid, rx.A3.uuid, '5');
    await expectOrder(card(rxPanel, rx.A3.uuid), { status: 'partlyDispensed', dispensed: 500, left: 1000, fulfiller: '' }, 'A3 after 5');
    await expectActions(card(rxPanel, rx.A3.uuid), true, true, true, 'A3 after 5');
    expect((await requestOf(rx.A3.uuid)).fulfiller, 'the fulfiller status cleared').toBeNull();

    const d = await openAction(page, rx.encounter.uuid, rx.A3.uuid, 'dispense');
    await typeInto(field(d, 'quantity'), '10');
    await expectAccepted(d);
    rxPanel = await saveAndShowPrescription(page, d, rx.encounter.uuid);
    await expectOrder(card(rxPanel, rx.A3.uuid), { status: 'dispensed', dispensed: 1500, left: 0, fulfiller: 'COMPLETED' }, 'A3 after 10 more');
    expect((await requestOf(rx.A3.uuid)).fulfiller).toBe('COMPLETED');
  });

  test('scenario 10: a decline of A2; then, with A1 dispensed in full and A3 declined, the prescription is Done', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    const unavailable = await memberNamed(settings().declineReasonSetUuid, REASON_UNAVAILABLE);
    await findPatient(page, p);
    await openPrescription(page, rx.encounter.uuid);
    const d = await openAction(page, rx.encounter.uuid, rx.A2.uuid, 'decline');
    await expect(d).toContainText(loosely('Decline: Acetaminophen 325 mg'));
    await expect(d).toContainText(loosely('A declined order cannot be dispensed again from this page. The prescriber must write a new order.'));
    await expectRefused(d, 'reason', 'required');
    await expect(saveButton(d)).toContainText('Save decline');
    await choose(field(d, 'reason'), unavailable);
    await expectAccepted(d);
    let rxPanel = await saveAndShowPrescription(page, d, rx.encounter.uuid);

    const a2 = card(rxPanel, rx.A2.uuid);
    await expectOrder(a2, { status: 'declined', dispensed: 0, left: 6000, fulfiller: 'DECLINED', backendStatus: 'active' }, 'A2');
    await expectActions(a2, false, false, false, 'A2');
    await expect(a2.locator('[data-pd-order-note]')).toHaveAttribute('data-note', 'declined');
    await expect(a2.locator('[data-pd-order-note]')).toContainText(loosely('Declined. It cannot be dispensed again; the prescriber must write a new order.'));
    await expectAttrs(eventsIn(a2).first(), { kind: 'declined', reason: unavailable }, 'the decline');
    await expect(eventsIn(a2).first()).toContainText(loosely(REASON_UNAVAILABLE));
    expect(await requestOf(rx.A2.uuid)).toEqual({ status: 'active', fulfiller: 'DECLINED' });
    const saved = await eventsOf(rx.A2.uuid);
    expect(saved.map((e) => e.status)).toEqual(['declined']);
    expect(codes(saved[0]!.statusReasonCodeableConcept)).toContain(unavailable);

    rxPanel = await dispenseOnScreen(page, rx.encounter.uuid, rx.A1.uuid, '21');
    await expectOrder(card(rxPanel, rx.A1.uuid), { status: 'dispensed', dispensed: 2100, left: 0 }, 'A1');
    rxPanel = await reasonOnScreen(page, rx.encounter.uuid, rx.A3.uuid, 'decline', REASON_UNAVAILABLE);
    await expectOrder(card(rxPanel, rx.A3.uuid), { status: 'declined', dispensed: 0, left: 1500 }, 'A3');
    await expect(rxPanel.locator('[data-pd-prescription-status]')).toHaveAttribute('data-status', 'done');
    await expect(rxPanel.locator('[data-pd-prescription-status]')).toContainText(RX_STATUS_WORDS.done);
    await closeButton(rxPanel).click();
    await expect(panel(page)).toHaveCount(0);

    await expect(tab(page, 'toDispense')).toHaveAttribute('data-count', '0');
    await expect(tab(page, 'paused')).toHaveAttribute('data-count', '0');
    await expect(tab(page, 'all')).toHaveAttribute('data-count', '1');
    await showTab(page, 'toDispense');
    await expect(rxRow(page, rx.encounter.uuid)).toHaveCount(0);
    await showTab(page, 'paused');
    await expect(rxRow(page, rx.encounter.uuid)).toHaveCount(0);
    await showTab(page, 'all');
    const row = rxRow(page, rx.encounter.uuid);
    await expectAttrs(row, { status: 'done', 'to-dispense': '0', paused: '0', done: '3' }, 'the row');
    await expect(row).toContainText(loosely('3 done'));
    await expect(row).not.toContainText(/to dispense|paused/i);
    await expect(row).toContainText(RX_STATUS_WORDS.done);
  });

  test('scenario 11: an order stopped by the prescriber cannot be dispensed', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    await discontinue(p, rx.encounter.uuid, rx.A3);
    expect((await requestOf(rx.A3.uuid)).status, 'the backend reads A3 cancelled').toBe('cancelled');
    await findPatient(page, p);
    const rxPanel = await openPrescription(page, rx.encounter.uuid);
    const a3 = card(rxPanel, rx.A3.uuid);
    await expectOrder(a3, { status: 'stopped', backendStatus: 'cancelled', dispensed: 0, left: 1500 }, 'A3');
    await expect(a3).toContainText('Stopped by prescriber');
    await expectActions(a3, false, false, false, 'A3');
    await expect(a3.locator('[data-pd-order-note]')).toHaveAttribute('data-note', 'stopped');
    await expect(a3.locator('[data-pd-order-note]')).toContainText(loosely('Stopped by the prescriber. It cannot be dispensed.'));
    await expect(rxPanel.locator('[data-pd-prescription-status]')).toHaveAttribute('data-status', 'toDispense');
  });
});
