// Rules F1, F2, R1 and R2 of the spec through `src/clinical/dispense.ts`: formulationChoices,
// isSubstitution, dispenseRefusals and dispenseToSave (scenario 23's dispense half). Pure. Not proven
// by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  DRUG,
  ORDER_STATUSES,
  SUB_REASON,
  SUB_TYPE,
  TABLET,
  conceptOrder,
  dispenseFns,
  order,
  plain,
  simple,
  type DispenseCandidate,
  type DispenseContext,
  type Medication,
  type Order,
  type OrderStatus,
} from './module.mts';

const { formulationChoices, isSubstitution, dispenseRefusals, dispenseToSave } = await dispenseFns();

const med = (uuid: string, name: string, active = true, strength: string | null = null): Medication => ({ uuid, name, strength, active });

describe('formulationChoices (F1)', () => {
  const A1 = order({ drug: DRUG.amox });
  const meds = [
    med(DRUG.amoxCo.uuid, DRUG.amoxCo.name, true, '500mg'),
    med('drug-amox-retired', 'Amoxicillin 125mg', false, '125mg'),
    med(DRUG.amox.uuid, DRUG.amox.name, true, '500mg'),
    med(DRUG.amox250.uuid, DRUG.amox250.name, true, '250mg'),
    med('drug-amox-syrup', 'amoxicillin syrup', true, null),
  ];
  const pairs = (xs: { uuid: string; name: string }[]) => xs.map((x) => ({ uuid: x.uuid, name: x.name }));
  test('the active ones, by name ignoring letter case', () =>
    assert.deepEqual(pairs(formulationChoices(meds, A1)), [
      { uuid: DRUG.amox250.uuid, name: 'Amoxicillin 250mg' },
      { uuid: DRUG.amox.uuid, name: 'Amoxicillin 500mg' },
      { uuid: 'drug-amox-syrup', name: 'amoxicillin syrup' },
      { uuid: DRUG.amoxCo.uuid, name: 'Amoxycilline Co 500mg' },
    ]));
  test('an inactive formulation left out', () => assert.ok(!formulationChoices(meds, A1).some((m) => m.uuid === 'drug-amox-retired')));
  test('the ordered drug kept, even inactive', () => {
    const ordered = order({ drug: { uuid: 'drug-amox-retired', name: 'Amoxicillin 125mg' } });
    assert.deepEqual(
      formulationChoices(meds, ordered).map((m) => m.uuid),
      ['drug-amox-retired', DRUG.amox250.uuid, DRUG.amox.uuid, 'drug-amox-syrup', DRUG.amoxCo.uuid],
    );
  });
  test('ties of name by uuid', () =>
    assert.deepEqual(formulationChoices([med('drug-b', 'Same name'), med('drug-a', 'same name')], A1).map((m) => m.uuid), ['drug-a', 'drug-b']));
  test('an order with no drug: the active ones', () =>
    assert.deepEqual(formulationChoices([med('drug-azi-off', 'Azithromycin 100mg', false), med(DRUG.azithro.uuid, DRUG.azithro.name)], conceptOrder()).map((m) => m.uuid), [DRUG.azithro.uuid]));
  test('none read', () => assert.deepEqual(formulationChoices([], conceptOrder()), []));
});

describe('isSubstitution (F2)', () => {
  const A1 = order({ drug: DRUG.amox });
  test('another formulation', () => assert.equal(isSubstitution(A1, DRUG.amoxCo.uuid), true));
  test('the ordered drug', () => assert.equal(isSubstitution(A1, DRUG.amox.uuid), false));
  test('no drug chosen', () => assert.equal(isSubstitution(A1, null), false));
  test('an order with no drug: never', () => {
    assert.equal(isSubstitution(conceptOrder(), DRUG.azithro.uuid), false);
    assert.equal(isSubstitution(conceptOrder(), 'drug-anything'), false);
    assert.equal(isSubstitution(conceptOrder(), null), false);
  });
});

// ---- R1 ----

const A1 = order({ uuid: 'order-a1', patientUuid: 'patient-7', drug: DRUG.amox });
const FORMULATIONS = [DRUG.amox250.uuid, DRUG.amox.uuid, DRUG.amoxCo.uuid];
const TYPES = [SUB_TYPE.uuid, 'subtype-equivalent'];
const REASONS = [SUB_REASON.uuid, 'subreason-formulary'];
const ctx = (o: Partial<DispenseContext> = {}): DispenseContext => ({
  status: 'partlyDispensed',
  left: 1100,
  formulations: FORMULATIONS,
  order: A1,
  substitutionTypes: TYPES,
  substitutionReasons: REASONS,
  providerUuid: 'provider-1',
  ...o,
});
const cand = (o: Partial<DispenseCandidate> = {}): DispenseCandidate => ({
  quantity: '11',
  drugUuid: DRUG.amox.uuid,
  substitutionTypeUuid: null,
  substitutionReasonUuid: null,
  ...o,
});
const refusals = (c: Partial<DispenseCandidate> = {}, x: Partial<DispenseContext> = {}) => plain(dispenseRefusals(cand(c), ctx(x)));
const sub = { drugUuid: DRUG.amoxCo.uuid, substitutionTypeUuid: SUB_TYPE.uuid, substitutionReasonUuid: SUB_REASON.uuid };

describe('dispenseRefusals (R1): order', () => {
  for (const s of ORDER_STATUSES) {
    const dispensable = ['awaiting', 'partlyDispensed', 'paused'].includes(s);
    test(`${s}: ${dispensable ? 'may be dispensed' : 'notDispensable'}`, () =>
      assert.deepEqual(refusals({}, { status: s }), dispensable ? [] : [{ field: 'order', reason: 'notDispensable' }]));
  }
  test('notDispensable alone, whatever else is wrong', () =>
    assert.deepEqual(refusals({ quantity: '', drugUuid: 'drug-other', substitutionTypeUuid: 'x' }, { status: 'declined', providerUuid: null }), [
      { field: 'order', reason: 'notDispensable' },
    ]));
});

describe('dispenseRefusals (R1): provider', () => {
  test('no provider: noProvider', () => assert.deepEqual(refusals({}, { providerUuid: null }), [{ field: 'provider', reason: 'noProvider' }]));
  test('noProvider alone, whatever else is wrong', () =>
    assert.deepEqual(refusals({ quantity: 'abc', drugUuid: null }, { providerUuid: null }), [{ field: 'provider', reason: 'noProvider' }]));
});

describe('dispenseRefusals (R1): quantity (scenario 5, left 1100)', () => {
  const quantity = (text: string, left = 1100) => refusals({ quantity: text }, { left });
  test('"" → required', () => assert.deepEqual(quantity(''), [{ field: 'quantity', reason: 'required' }]));
  test('"   " → required', () => assert.deepEqual(quantity('   '), [{ field: 'quantity', reason: 'required' }]));
  for (const t of ['abc', '-1', '1e2', '11.005', '.5', '1,000', '11 Tablet', '1234567'])
    test(`"${t}" → invalid`, () => assert.deepEqual(quantity(t), [{ field: 'quantity', reason: 'invalid' }]));
  test('"0" → zero', () => assert.deepEqual(quantity('0'), [{ field: 'quantity', reason: 'zero' }]));
  test('"0.00" → zero', () => assert.deepEqual(quantity('0.00'), [{ field: 'quantity', reason: 'zero' }]));
  test('"11.01" → overLeft', () => assert.deepEqual(quantity('11.01'), [{ field: 'quantity', reason: 'overLeft' }]));
  test('"12" → overLeft', () => assert.deepEqual(quantity('12'), [{ field: 'quantity', reason: 'overLeft' }]));
  test('"11" (equal to left) accepted', () => assert.deepEqual(quantity('11'), []));
  test('" 11 " accepted', () => assert.deepEqual(quantity(' 11 '), []));
  test('"2.5" accepted', () => assert.deepEqual(quantity('2.5'), []));
  test('"0.01" accepted', () => assert.deepEqual(quantity('0.01'), []));
  test('left 0: "0.01" → overLeft', () => assert.deepEqual(quantity('0.01', 0), [{ field: 'quantity', reason: 'overLeft' }]));
  test('left 6000 (30 + 1 refill): "60" accepted, "60.01" overLeft', () => {
    assert.deepEqual(quantity('60', 6000), []);
    assert.deepEqual(quantity('60.01', 6000), [{ field: 'quantity', reason: 'overLeft' }]);
  });
});

describe('dispenseRefusals (R1): drug', () => {
  test('missing (null) → required', () => assert.deepEqual(refusals({ drugUuid: null }), [{ field: 'drug', reason: 'required' }]));
  test("missing (the empty option's '') → required", () => assert.deepEqual(refusals({ drugUuid: '' }), [{ field: 'drug', reason: 'required' }]));
  test('of an order with no drug, missing → required, and no substitution asked', () =>
    assert.deepEqual(refusals({ drugUuid: null, quantity: '6' }, { order: conceptOrder(), left: 600, formulations: [DRUG.azithro.uuid] }), [{ field: 'drug', reason: 'required' }]));
  test('of an order with no drug, a formulation of the concept: accepted, no substitution asked', () =>
    assert.deepEqual(refusals({ drugUuid: DRUG.azithro.uuid, quantity: '6' }, { order: conceptOrder(), left: 600, formulations: [DRUG.azithro.uuid] }), []));
  test('the ordered drug not among the formulations → invalid', () =>
    assert.deepEqual(refusals({}, { formulations: [DRUG.amoxCo.uuid] }), [{ field: 'drug', reason: 'invalid' }]));
});

describe('dispenseRefusals (R1): substitution, only when F2', () => {
  test('the ordered drug: neither substitution field is checked, even with nonsense in them', () =>
    assert.deepEqual(refusals({ substitutionTypeUuid: 'nonsense', substitutionReasonUuid: 'nonsense' }), []));
  test('another formulation, no type or reason → both required', () =>
    assert.deepEqual(refusals({ drugUuid: DRUG.amoxCo.uuid }), [
      { field: 'substitutionType', reason: 'required' },
      { field: 'substitutionReason', reason: 'required' },
    ]));
  test("another formulation, empty texts → both required", () =>
    assert.deepEqual(refusals({ drugUuid: DRUG.amoxCo.uuid, substitutionTypeUuid: '', substitutionReasonUuid: '' }), [
      { field: 'substitutionType', reason: 'required' },
      { field: 'substitutionReason', reason: 'required' },
    ]));
  test('another formulation, a type and a reason not of their sets → both invalid', () =>
    assert.deepEqual(refusals({ drugUuid: DRUG.amoxCo.uuid, substitutionTypeUuid: SUB_REASON.uuid, substitutionReasonUuid: SUB_TYPE.uuid }), [
      { field: 'substitutionType', reason: 'invalid' },
      { field: 'substitutionReason', reason: 'invalid' },
    ]));
  test('another formulation with a type and a reason of their sets: accepted', () => assert.deepEqual(refusals(sub), []));
  test('only the reason missing', () => assert.deepEqual(refusals({ ...sub, substitutionReasonUuid: null }), [{ field: 'substitutionReason', reason: 'required' }]));
  test('only the type missing', () => assert.deepEqual(refusals({ ...sub, substitutionTypeUuid: null }), [{ field: 'substitutionType', reason: 'required' }]));
});

describe('dispenseRefusals (R1): every refusal, one per field, in field order', () => {
  test('quantity, drug, substitutionType, substitutionReason', () =>
    assert.deepEqual(refusals({ quantity: '', drugUuid: 'drug-of-another-concept', substitutionTypeUuid: null, substitutionReasonUuid: 'nonsense' }), [
      { field: 'quantity', reason: 'required' },
      { field: 'drug', reason: 'invalid' },
      { field: 'substitutionType', reason: 'required' },
      { field: 'substitutionReason', reason: 'invalid' },
    ]));
  test('quantity overLeft with a substitution half-filled', () =>
    assert.deepEqual(refusals({ quantity: '12', drugUuid: DRUG.amoxCo.uuid, substitutionTypeUuid: SUB_TYPE.uuid }), [
      { field: 'quantity', reason: 'overLeft' },
      { field: 'substitutionReason', reason: 'required' },
    ]));
  test('at most one per field', () => {
    const fields = refusals({ quantity: '0', drugUuid: null }, { left: 0 }).map((r) => r.field);
    assert.deepEqual(fields, ['quantity', 'drug']);
  });
  test('the order and statuses read from the context, not the order', () => {
    const paused: OrderStatus = 'paused';
    assert.deepEqual(refusals({}, { status: paused, order: order({ backendStatus: 'cancelled' }) }), []);
  });
});

describe('dispenseToSave (R2)', () => {
  const pick = (s: ReturnType<typeof dispenseToSave>) => ({
    kind: s.kind,
    orderUuid: s.orderUuid,
    patientUuid: s.patientUuid,
    drugUuid: s.drugUuid,
    quantity: s.quantity,
    unitCode: s.unitCode,
    dosageText: s.dosageText,
    substitution: s.substitution === null ? null : { typeUuid: s.substitution.typeUuid, reasonUuid: s.substitution.reasonUuid },
  });
  test('scenario 4: 10 of A1, as ordered', () =>
    assert.deepEqual(pick(dispenseToSave(cand({ quantity: '10' }), ctx({ status: 'awaiting', left: 2100 }))), {
      kind: 'dispensed',
      orderUuid: 'order-a1',
      patientUuid: 'patient-7',
      drugUuid: DRUG.amox.uuid,
      quantity: 1000,
      unitCode: TABLET.code,
      dosageText: '1 Tablet · Oral · Thrice daily · for 7 days',
      substitution: null,
    }));
  test('scenario 6: 11 of another formulation, with its type and reason', () =>
    assert.deepEqual(pick(dispenseToSave(cand({ quantity: ' 11 ', ...sub }), ctx())), {
      kind: 'dispensed',
      orderUuid: 'order-a1',
      patientUuid: 'patient-7',
      drugUuid: DRUG.amoxCo.uuid,
      quantity: 1100,
      unitCode: TABLET.code,
      dosageText: '1 Tablet · Oral · Thrice daily · for 7 days',
      substitution: { typeUuid: SUB_TYPE.uuid, reasonUuid: SUB_REASON.uuid },
    }));
  test('2.5 of a syrup in mL, free-text dosing', () => {
    const syrup: Order = order({ uuid: 'order-syr', drug: DRUG.amox250, quantityUnit: { code: 'unit-ml', name: 'mL' }, quantity: 10000, dosage: { kind: 'freeText', text: 'one tablet when needed' } });
    const s = pick(dispenseToSave(cand({ quantity: '2.5', drugUuid: DRUG.amox250.uuid }), ctx({ order: syrup, left: 10000, formulations: [DRUG.amox250.uuid] })));
    assert.equal(s.quantity, 250);
    assert.equal(s.unitCode, 'unit-ml');
    assert.equal(s.dosageText, 'one tablet when needed');
    assert.equal(s.substitution, null);
  });
  test('scenario 15: an order with no drug, its formulation chosen, no substitution', () => {
    const o = conceptOrder({ uuid: 'order-azi', patientUuid: 'patient-8', dosage: simple({ duration: 3 }) });
    assert.deepEqual(pick(dispenseToSave(cand({ quantity: '6', drugUuid: DRUG.azithro.uuid }), ctx({ order: o, left: 600, formulations: [DRUG.azithro.uuid] }))), {
      kind: 'dispensed',
      orderUuid: 'order-azi',
      patientUuid: 'patient-8',
      drugUuid: DRUG.azithro.uuid,
      quantity: 600,
      unitCode: TABLET.code,
      dosageText: '1 Tablet · Oral · Thrice daily · for 3 days',
      substitution: null,
    });
  });
});
