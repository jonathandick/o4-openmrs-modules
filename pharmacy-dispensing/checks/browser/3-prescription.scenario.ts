// Scenarios 3 and 16 of the spec: the prescription open; the patient's allergies (and failing to read
// them). Not proven by planted faults (a demonstration).
import {
  CIEL,
  allergies,
  card,
  cards,
  closeButton,
  dispenseOnScreen,
  eventsIn,
  expect,
  expectActions,
  expectAttrs,
  expectOrder,
  failAllergies,
  findPatient,
  exactly,
  loosely,
  madeUpPatient,
  openPrescription,
  penicillinAllergy,
  prescriptionA,
  test,
} from './support.ts';

test.describe('a prescription open', () => {
  test('scenario 3: the patient, no allergy, three cards in the order A1, A2, A3, with dosage and figures', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    await findPatient(page, p);
    const panel = await openPrescription(page, rx.encounter.uuid);

    await expect(panel).toHaveAttribute('data-order-uuid', '');
    await expect(panel).toContainText('Prescription');
    await expectAttrs(panel.locator('[data-pd-patient]'), { uuid: p.uuid, identifier: p.identifier }, 'patient');
    await expect(panel.locator('[data-pd-patient]')).toContainText(p.name);
    await expect(panel.locator('[data-pd-patient]')).toContainText(p.identifier);
    await expect(panel.locator('[data-pd-prescription-status]')).toHaveAttribute('data-status', 'toDispense');
    await expect(panel).toContainText('Allergies');
    await expect(allergies(panel)).toHaveAttribute('data-state', 'none');
    await expect(allergies(panel)).toContainText(loosely('No allergy recorded.'));
    await expect(allergies(panel).locator('[data-pd-allergy]')).toHaveCount(0);

    await expect(cards(panel)).toHaveCount(3);
    expect(await cards(panel).evaluateAll((cs) => cs.map((c) => c.getAttribute('data-uuid'))), 'cards in the order A1, A2, A3').toEqual([rx.A1.uuid, rx.A2.uuid, rx.A3.uuid]);

    const a1 = card(panel, rx.A1.uuid);
    await expectAttrs(a1, {
      'order-number': rx.A1.orderNumber,
      'drug-uuid': rx.A1.drug!.uuid,
      'concept-uuid': '',
      status: 'awaiting',
      'backend-status': 'active',
      'fulfiller-status': '',
      'per-fill': '2100',
      refills: '0',
      authorised: '2100',
      dispensed: '0',
      left: '2100',
      unit: CIEL.tablet,
    }, 'A1');
    await expect(a1).toContainText('Amoxicillin 500mg');
    await expect(a1).toContainText(rx.A1.orderNumber);
    await expect(a1).toContainText('Awaiting');
    await expect(a1.locator('[data-pd-dosage]')).toHaveText(exactly('1 Tablet · Oral · Thrice daily · for 7 days'));
    await expect(a1).toContainText(loosely('Ordered 21 Tablet'));
    await expect(a1).toContainText(loosely('Dispensed 0 Tablet'));
    await expect(a1).toContainText(loosely('Left 21 Tablet'));
    await expect(a1).toContainText(loosely('Nothing dispensed yet.'));
    await expect(eventsIn(a1)).toHaveCount(0);
    await expect(a1.locator('[data-pd-order-note]')).toHaveCount(0);
    await expectActions(a1, true, true, true, 'A1');

    const a2 = card(panel, rx.A2.uuid);
    await expectOrder(a2, { status: 'awaiting', dispensed: 0, left: 6000, authorised: 6000 }, 'A2');
    await expectAttrs(a2, { 'per-fill': '3000', refills: '1' }, 'A2');
    await expect(a2.locator('[data-pd-dosage]')).toHaveText(exactly('2 Tablet · Oral · Thrice daily · for 5 days'));
    await expect(a2).toContainText(loosely('30 Tablet + 1 refill: 60 Tablet in all'));
    await expect(a2).toContainText(loosely('Left 60 Tablet'));
    await expectActions(a2, true, true, true, 'A2');

    const a3 = card(panel, rx.A3.uuid);
    await expectOrder(a3, { status: 'awaiting', dispensed: 0, left: 1500, authorised: 1500 }, 'A3');
    await expect(a3.locator('[data-pd-dosage]')).toHaveText(exactly('1 Tablet · Oral · Thrice daily · for 5 days'));
    await expect(a3).toContainText(loosely('Ordered 15 Tablet'));

    await expect(closeButton(panel)).toContainText('Close');
    await closeButton(panel).click();
    await expect(panel).toHaveCount(0);
  });

  test('scenario 16: an allergy in a red notice; when the allergies cannot be read, an amber notice and the orders can still be dispensed', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    await penicillinAllergy(p);
    await findPatient(page, p);
    let panel = await openPrescription(page, rx.encounter.uuid);
    await expect(allergies(panel)).toHaveAttribute('data-state', 'some');
    const one = allergies(panel).locator('[data-pd-allergy]');
    await expectAttrs(one, { allergen: 'Penicillins', severity: 'Severe' }, 'the allergy');
    await expect(one).toContainText(loosely('Penicillins · Severe · Rash'));

    const failing = await failAllergies(page);
    await findPatient(page, p, { logIn: false });
    panel = await openPrescription(page, rx.encounter.uuid);
    await expect(allergies(panel)).toHaveAttribute('data-state', 'error');
    await expect(allergies(panel)).toContainText(loosely("Could not read this patient's allergies."));
    await expect(allergies(panel).locator('[data-pd-allergy]')).toHaveCount(0);
    expect(failing.count(), 'the allergies were asked for').toBeGreaterThan(0);
    await expectActions(card(panel, rx.A1.uuid), true, true, true, 'A1');

    panel = await dispenseOnScreen(page, rx.encounter.uuid, rx.A1.uuid, '1');
    await expectOrder(card(panel, rx.A1.uuid), { status: 'partlyDispensed', dispensed: 100, left: 2000 }, 'A1 after a dispense of 1');
  });
});
