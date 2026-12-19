// Scenarios 4, 5, 6, 14 and 15 of the spec: a part dispense; answers refused; a substitution; an event
// in another unit; an order of a concept with no drug. Not proven by planted faults (a demonstration).
import {
  CIEL,
  azithromycinDrug,
  browserSession,
  card,
  choose,
  codes,
  drugNamed,
  drugOrder,
  eventsIn,
  eventsOf,
  expect,
  expectAccepted,
  expectActions,
  expectAttrs,
  expectNotRefused,
  expectOrder,
  expectRefused,
  field,
  fieldError,
  findPatient,
  formulations,
  loosely,
  madeUpPatient,
  medicationsOf,
  memberNamed,
  openAction,
  openPrescription,
  optionValues,
  orderEncounter,
  postEvent,
  prescriptionA,
  requestOf,
  rxRow,
  saveAndShowPrescription,
  saveButton,
  settings,
  SUB_REASON,
  SUB_TYPE,
  test,
  today,
  typeInto,
  valueOf,
} from './support.ts';

const ref = (r: { reference?: string } | undefined): string => (r?.reference ?? '').replace(/^.*\//, '');

test.describe('dispensing', () => {
  test('scenario 4: a part dispense (10 of 21), read back through FHIR', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    await findPatient(page, p);
    const session = await browserSession(page);
    await openPrescription(page, rx.encounter.uuid);
    const d = await openAction(page, rx.encounter.uuid, rx.A1.uuid, 'dispense');

    await expect(d).toContainText(loosely('Dispense: Amoxicillin 500mg'));
    await expect(d).toContainText(loosely('1 Tablet · Oral · Thrice daily · for 7 days'));
    await expect(d.locator('[data-pd-left]')).toHaveAttribute('data-value', '2100');
    await expect(d).toContainText(loosely('Left to dispense: 21 Tablet'));
    expect(await valueOf(field(d, 'quantity')), 'the quantity starts as what is left').toBe('21');
    expect(await valueOf(field(d, 'drug')), 'the drug starts as the ordered one').toBe(rx.A1.drug!.uuid);
    await expect(d.locator('[data-pd-substitution]')).toHaveCount(0);
    await expect(field(d, 'substitutionType')).toHaveCount(0);
    await expect(field(d, 'substitutionReason')).toHaveCount(0);
    const dispenser = d.locator('[data-pd-dispenser]');
    await expectAttrs(dispenser, { 'provider-uuid': session.providerUuid, 'location-uuid': session.locationUuid }, 'the dispenser');
    await expect(dispenser).toContainText(loosely(`Dispensed by ${session.personName} at ${session.locationName} now.`));
    await expectAccepted(d);
    await expect(saveButton(d)).toContainText('Save dispense');

    await typeInto(field(d, 'quantity'), '10');
    await expectAccepted(d);
    const panel = await saveAndShowPrescription(page, d, rx.encounter.uuid);
    const a1 = card(panel, rx.A1.uuid);
    await expectOrder(a1, { status: 'partlyDispensed', dispensed: 1000, left: 1100, fulfiller: '' }, 'A1');
    await expect(a1).toContainText(loosely('Dispensed 10 Tablet'));
    await expect(a1).toContainText(loosely('Left 11 Tablet'));
    await expect(eventsIn(a1)).toHaveCount(1);
    const e = eventsIn(a1).first();
    await expectAttrs(e, { 'order-uuid': rx.A1.uuid, kind: 'dispensed', 'drug-uuid': rx.A1.drug!.uuid, quantity: '1000', counted: 'true', substituted: 'false', reason: '' }, 'the event');
    await expect(e).toHaveAttribute('data-at', new RegExp(`^${today()}T\\d\\d:\\d\\d$`));
    for (const words of ['Dispensed', '10 Tablet', 'Amoxicillin 500mg', 'Super User']) await expect(e).toContainText(loosely(words));
    await expectActions(a1, true, true, true, 'A1');

    await expect(rxRow(page, rx.encounter.uuid)).toHaveAttribute('data-last-dispensed-at', new RegExp(`^${today()}T\\d\\d:\\d\\d$`));

    const saved = await eventsOf(rx.A1.uuid);
    expect(saved, 'one MedicationDispense').toHaveLength(1);
    const s = saved[0]!;
    expect(s.status).toBe('completed');
    expect(s.quantity?.value).toBe(10);
    expect(s.quantity?.code).toBe(CIEL.tablet);
    expect(ref(s.medicationReference)).toBe(rx.A1.drug!.uuid);
    expect(ref(s.performer?.[0]?.actor)).toBe(session.providerUuid);
    expect(ref(s.location)).toBe(session.locationUuid);
    expect(s.substitution?.wasSubstituted ?? false, 'no substitution').toBe(false);
    expect((await requestOf(rx.A1.uuid)).fulfiller, "A1's fulfiller status still none").toBeNull();
  });

  test('scenario 5: dispense answers refused (left 11)', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    await postEvent(p, rx.A1, { kind: 'dispensed', quantity: 10 });
    await findPatient(page, p);
    await openPrescription(page, rx.encounter.uuid);
    const d = await openAction(page, rx.encounter.uuid, rx.A1.uuid, 'dispense');
    await expect(d.locator('[data-pd-left]')).toHaveAttribute('data-value', '1100');
    expect(await valueOf(field(d, 'quantity'))).toBe('11');

    const words: Record<string, string> = {
      required: 'Required.',
      invalid: 'Not a quantity: digits, with up to two after the point.',
      zero: 'Must be more than 0.',
      overLeft: 'More than the 11 Tablet left to dispense.',
    };
    const cases: [string, string][] = [
      ['', 'required'],
      ['abc', 'invalid'],
      ['-1', 'invalid'],
      ['1e2', 'invalid'],
      ['11.005', 'invalid'],
      ['.5', 'invalid'],
      ['1,000', 'invalid'],
      ['0', 'zero'],
      ['11.01', 'overLeft'],
      ['12', 'overLeft'],
    ];
    for (const [text, reason] of cases) {
      await typeInto(field(d, 'quantity'), text);
      await expectRefused(d, 'quantity', reason);
      await expect(fieldError(d, 'quantity'), `"${text}" refused in words`).toContainText(loosely(words[reason]!));
    }
    for (const text of ['11', '2.5']) {
      await typeInto(field(d, 'quantity'), text);
      await expectNotRefused(d, 'quantity');
      await expectAccepted(d);
    }
  });

  test('scenario 6: a substitution (another formulation of the concept, with its type and reason)', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    await postEvent(p, rx.A1, { kind: 'dispensed', quantity: 10 });
    const amox = rx.A1.drug!;
    const other = await drugNamed('Amoxycilline Co 500mg');
    const advil = await drugNamed('Advil 400mg');
    const type = await memberNamed(settings().substitutionTypeSetUuid, SUB_TYPE);
    const reason = await memberNamed(settings().substitutionReasonSetUuid, SUB_REASON);
    const offered = formulations(await medicationsOf(CIEL.amoxicillin), amox.uuid).map((m) => m.uuid);

    await findPatient(page, p);
    await openPrescription(page, rx.encounter.uuid);
    const d = await openAction(page, rx.encounter.uuid, rx.A1.uuid, 'dispense');
    expect(await optionValues(field(d, 'drug')), "the drug list: F1 of the concept's Medications, by name, no empty option").toEqual(offered);
    expect(offered).toContain(other.uuid);
    expect(await optionValues(field(d, 'drug'))).not.toContain(advil.uuid);

    await choose(field(d, 'drug'), other.uuid);
    await expect(d.locator('[data-pd-substitution]')).toContainText(loosely('Substitution: Amoxycilline Co 500mg in place of Amoxicillin 500mg.'));
    await expectRefused(d, 'substitutionType', 'required');
    await expectRefused(d, 'substitutionReason', 'required');
    expect((await optionValues(field(d, 'substitutionType')))[0], 'an empty first option').toBe('');
    expect((await optionValues(field(d, 'substitutionReason')))[0], 'an empty first option').toBe('');

    await choose(field(d, 'drug'), amox.uuid);
    await expect(d.locator('[data-pd-substitution]')).toHaveCount(0);
    await expect(field(d, 'substitutionType')).toHaveCount(0);
    await expect(field(d, 'substitutionReason')).toHaveCount(0);
    await expectAccepted(d);

    await choose(field(d, 'drug'), other.uuid);
    await choose(field(d, 'substitutionType'), type);
    await choose(field(d, 'substitutionReason'), reason);
    await typeInto(field(d, 'quantity'), '11');
    await expectAccepted(d);
    const panel = await saveAndShowPrescription(page, d, rx.encounter.uuid);

    const a1 = card(panel, rx.A1.uuid);
    await expectOrder(a1, { status: 'dispensed', dispensed: 2100, left: 0, fulfiller: 'COMPLETED', backendStatus: 'completed' }, 'A1');
    await expect(a1).toContainText(loosely('Left 0 Tablet'));
    await expectActions(a1, false, false, false, 'A1');
    await expect(a1.locator('[data-pd-order-note]')).toHaveAttribute('data-note', 'dispensed');
    await expect(a1.locator('[data-pd-order-note]')).toContainText(loosely('Dispensed in full.'));
    await expect(eventsIn(a1)).toHaveCount(2);
    const second = eventsIn(a1).nth(1);
    await expectAttrs(second, { kind: 'dispensed', 'drug-uuid': other.uuid, quantity: '1100', counted: 'true', substituted: 'true' }, 'the second event');
    await expect(second).toContainText(loosely('In place of Amoxicillin 500mg · Generic composition substitution · Supplies not available'));

    const substituted = (await eventsOf(rx.A1.uuid)).filter((e) => e.substitution?.wasSubstituted === true);
    expect(substituted, 'one substituted MedicationDispense').toHaveLength(1);
    expect(ref(substituted[0]!.medicationReference)).toBe(other.uuid);
    expect(codes(substituted[0]!.substitution?.type)).toContain(type);
    expect(codes(substituted[0]!.substitution?.reason?.[0])).toContain(reason);
    expect(await requestOf(rx.A1.uuid)).toEqual({ status: 'completed', fulfiller: 'COMPLETED' });
  });

  test('scenario 14: a dispense recorded in another unit is listed but not counted', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    await postEvent(p, rx.A1, { kind: 'dispensed', quantity: 1, unitCode: CIEL.box });
    await findPatient(page, p);
    const panel = await openPrescription(page, rx.encounter.uuid);
    const a1 = card(panel, rx.A1.uuid);
    await expect(eventsIn(a1)).toHaveCount(1);
    await expectAttrs(eventsIn(a1).first(), { kind: 'dispensed', counted: 'false', quantity: '100' }, 'the event in Box');
    await expect(eventsIn(a1).first()).toContainText(loosely('Not counted: recorded in another unit'));
    await expectOrder(a1, { status: 'awaiting', dispensed: 0, left: 2100 }, 'A1');
    await expect(a1).toContainText(loosely('Dispensed 0 Tablet'));
    await expectActions(a1, true, true, true, 'A1');
  });

  test('scenario 15: an order of a concept with no drug', async ({ page }) => {
    const p = await madeUpPatient();
    const encounter = await orderEncounter(p, 10, p.visitUuid);
    const o = await drugOrder(p, encounter.uuid, { concept: CIEL.azithromycin, dose: 1, duration: 7, quantity: 6, refills: 0 });
    const azi = await azithromycinDrug();
    await findPatient(page, p);
    let panel = await openPrescription(page, encounter.uuid);
    const c = card(panel, o.uuid);
    await expectAttrs(c, { 'drug-uuid': '', 'concept-uuid': CIEL.azithromycin, status: 'awaiting', left: '600' }, 'the order');
    await expect(c).toContainText(loosely('Azithromycin (any formulation)'));

    const d = await openAction(page, encounter.uuid, o.uuid, 'dispense');
    expect(await valueOf(field(d, 'drug')), 'the drug starts on the empty option').toBe('');
    expect((await optionValues(field(d, 'drug')))[0]).toBe('');
    await expectRefused(d, 'drug', 'required');
    expect(await valueOf(field(d, 'quantity'))).toBe('6');
    await choose(field(d, 'drug'), azi.uuid);
    await expect(d.locator('[data-pd-substitution]')).toHaveCount(0);
    await expect(field(d, 'substitutionType')).toHaveCount(0);
    await expectAccepted(d);
    panel = await saveAndShowPrescription(page, d, encounter.uuid);
    await expectOrder(card(panel, o.uuid), { status: 'dispensed', dispensed: 600, left: 0 }, 'the order');

    const saved = await eventsOf(o.uuid);
    expect(saved).toHaveLength(1);
    expect(ref(saved[0]!.medicationReference)).toBe(azi.uuid);
    expect(saved[0]!.quantity?.value).toBe(6);
  });
});
