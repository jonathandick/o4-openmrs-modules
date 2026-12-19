// Scenarios 19 and 20 of the spec: could not load (the list; the chart); could not save (the event;
// the fulfiller status). Not proven by planted faults (a demonstration).
import {
  anyTab,
  card,
  errorLine,
  eventsOf,
  expect,
  expectAccepted,
  expectOrder,
  failPatientOrders,
  failPrescriptionList,
  failSaveEvent,
  failSetFulfiller,
  field,
  findPatient,
  logIn,
  loosely,
  madeUpPatient,
  openAction,
  openChart,
  openDispensing,
  openPrescription,
  panel,
  pd,
  prescriptionA,
  requestOf,
  retry,
  saveAndShowPrescription,
  saveButton,
  saveError,
  searchBox,
  settled,
  test,
  typeInto,
  valueOf,
} from './support.ts';

test.describe('could not load', () => {
  test('scenario 19, the Dispensing page: "Could not load prescriptions.", no search, no tabs; "Try again" loads it', async ({ page }) => {
    await logIn(page);
    const failing = await failPrescriptionList(page);
    await openDispensing(page, { logIn: false, state: 'error' });
    expect(failing.count(), 'the list was asked for').toBeGreaterThan(0);
    await expect(errorLine(page)).toContainText(loosely('Could not load prescriptions.'));
    await expect(retry(page)).toContainText(loosely('Try again'));
    await expect(searchBox(page)).toHaveCount(0);
    await expect(anyTab(page)).toHaveCount(0);
    await expect(pd(page).locator('table[data-pd-list]')).toHaveCount(0);

    await failing.release();
    await retry(page).click();
    await settled(page, 'pharmacy');
    await expect(searchBox(page)).toBeVisible();
    await expect(anyTab(page)).toHaveCount(3);
    await expect(errorLine(page)).toHaveCount(0);
  });

  test('scenario 19, the chart: "Could not load this patient\'s dispensing." and "Try again", nothing else', async ({ page }) => {
    const p = await madeUpPatient();
    await prescriptionA(p, ['A1']);
    await logIn(page);
    const failing = await failPatientOrders(page);
    await openChart(page, p, { logIn: false, state: 'error' });
    expect(failing.count(), "the patient's orders were asked for").toBeGreaterThan(0);
    await expect(errorLine(page)).toContainText(loosely("Could not load this patient's dispensing."));
    await expect(retry(page)).toContainText(loosely('Try again'));
    await expect(pd(page).locator('table[data-pd-list]')).toHaveCount(0);
    await expect(pd(page).locator('[data-pd-empty]')).toHaveCount(0);
    await expect(pd(page).locator('tr[data-pd-order-row], [data-pd-event]')).toHaveCount(0);
  });
});

test.describe('could not save', () => {
  test('scenario 20: the event not saved (answers kept, nothing changed); then saved with its fulfiller status not updated', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    await findPatient(page, p);
    await openPrescription(page, rx.encounter.uuid);
    const d = await openAction(page, rx.encounter.uuid, rx.A1.uuid, 'dispense');

    const saving = await failSaveEvent(page);
    await typeInto(field(d, 'quantity'), '10');
    await expectAccepted(d);
    await saveButton(d).click();
    await expect(saveError(d)).toBeVisible({ timeout: 30_000 });
    await expect(saveError(d)).toContainText(loosely('Could not save. Nothing was changed.'));
    expect(saving.count(), 'the event was sent').toBeGreaterThan(0);
    await expect(panel(page, 'dispense')).toHaveAttribute('data-order-uuid', rx.A1.uuid);
    expect(await valueOf(field(d, 'quantity')), 'the quantity kept').toBe('10');
    expect(await valueOf(field(d, 'drug')), 'the drug kept').toBe(rx.A1.drug!.uuid);
    expect(await eventsOf(rx.A1.uuid), 'no event in the backend').toHaveLength(0);

    await saving.release();
    const patching = await failSetFulfiller(page);
    await typeInto(field(d, 'quantity'), '21');
    await expectAccepted(d);
    const rxPanel = await saveAndShowPrescription(page, d, rx.encounter.uuid);
    expect(patching.count(), 'the fulfiller status was sent').toBeGreaterThan(0);
    await expectOrder(card(rxPanel, rx.A1.uuid), { status: 'dispensed', dispensed: 2100, left: 0, fulfiller: '' }, 'A1');
    const notice = rxPanel.locator('[data-pd-status-not-updated]');
    await expect(notice).toHaveAttribute('data-kind', 'dispensed');
    await expect(notice).toContainText(loosely("The dispense was saved; the order's status in the backend was not updated."));
    expect(await eventsOf(rx.A1.uuid), 'one event in the backend').toHaveLength(1);
    expect((await requestOf(rx.A1.uuid)).fulfiller, 'no fulfiller status in the backend').toBeNull();
  });
});
