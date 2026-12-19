// Rules R3 to R6 of the spec through `src/clinical/pause-decline.ts`: pauseRefusals, declineRefusals,
// reasonChoices and statusEventToSave (scenario 23's pause and decline half, and R5 of scenario 24).
// Pure. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { AZITHRO_CONCEPT, DRUG, ORDER_STATUSES, REASON, conceptOrder, order, pauseDeclineFns, plain, type ReasonContext } from './module.mts';

const { pauseRefusals, declineRefusals, reasonChoices, statusEventToSave } = await pauseDeclineFns();

const REASONS = [REASON.clarify.uuid, REASON.unavailable.uuid];
const ctx = (o: Partial<ReasonContext> = {}): ReasonContext => ({ status: 'awaiting', reasons: REASONS, providerUuid: 'provider-1', ...o });

const kinds = [
  { name: 'pauseRefusals (R3)', fn: pauseRefusals, allowed: ['awaiting', 'partlyDispensed'], notReason: 'notPausable' },
  { name: 'declineRefusals (R4)', fn: declineRefusals, allowed: ['awaiting', 'partlyDispensed', 'paused'], notReason: 'notDeclinable' },
];

for (const k of kinds) {
  const refusals = (reasonUuid: string | null, x: Partial<ReasonContext> = {}) => plain(k.fn({ reasonUuid }, ctx(x)));
  describe(k.name, () => {
    for (const s of ORDER_STATUSES) {
      const ok = k.allowed.includes(s);
      test(`${s}: ${ok ? 'allowed' : k.notReason}`, () =>
        assert.deepEqual(refusals(REASON.clarify.uuid, { status: s }), ok ? [] : [{ field: 'order', reason: k.notReason }]));
    }
    test(`${k.notReason} alone, whatever else is wrong`, () =>
      assert.deepEqual(refusals(null, { status: 'dispensed', providerUuid: null }), [{ field: 'order', reason: k.notReason }]));
    test('no provider: noProvider, alone', () => {
      assert.deepEqual(refusals(REASON.clarify.uuid, { providerUuid: null }), [{ field: 'provider', reason: 'noProvider' }]);
      assert.deepEqual(refusals(null, { providerUuid: null }), [{ field: 'provider', reason: 'noProvider' }]);
    });
    test('reason missing → required', () => {
      assert.deepEqual(refusals(null), [{ field: 'reason', reason: 'required' }]);
      assert.deepEqual(refusals(''), [{ field: 'reason', reason: 'required' }]);
    });
    test('reason not one of the reasons → invalid', () => assert.deepEqual(refusals('reason-not-in-the-set'), [{ field: 'reason', reason: 'invalid' }]));
    test('reason of the set: accepted', () => {
      assert.deepEqual(refusals(REASON.clarify.uuid), []);
      assert.deepEqual(refusals(REASON.unavailable.uuid, { status: 'partlyDispensed' }), []);
    });
    test('the reasons read from the context', () => assert.deepEqual(refusals(REASON.clarify.uuid, { reasons: [REASON.unavailable.uuid] }), [{ field: 'reason', reason: 'invalid' }]));
  });
}

describe('reasonChoices (R5)', () => {
  test('the members not retired, by name ignoring letter case, then uuid', () => {
    const members = [
      { uuid: 'r-6', name: 'Washout period', retired: false },
      { uuid: 'r-1', name: 'Allergy', retired: false },
      { uuid: 'r-4', name: 'Medications unavailable', retired: true },
      { uuid: 'r-3', name: 'drug Interaction (Properly Prescribed and Administered)', retired: false },
      { uuid: 'r-2', name: 'Duplicate therapy', retired: false },
      { uuid: 'r-9', name: 'Allergy', retired: false },
      { uuid: 'r-5', name: 'Prescription/request requires clarification', retired: false },
    ];
    assert.deepEqual(
      reasonChoices(members).map((m) => ({ uuid: m.uuid, name: m.name })),
      [
        { uuid: 'r-1', name: 'Allergy' },
        { uuid: 'r-9', name: 'Allergy' },
        { uuid: 'r-3', name: 'drug Interaction (Properly Prescribed and Administered)' },
        { uuid: 'r-2', name: 'Duplicate therapy' },
        { uuid: 'r-5', name: 'Prescription/request requires clarification' },
        { uuid: 'r-6', name: 'Washout period' },
      ],
    );
  });
  test('the substitution types alike', () =>
    assert.deepEqual(
      reasonChoices([
        { uuid: 't-2', name: 'None', retired: false },
        { uuid: 't-1', name: 'Generic composition substitution', retired: false },
        { uuid: 't-3', name: 'Equivalent', retired: false },
      ]).map((m) => m.uuid),
      ['t-3', 't-1', 't-2'],
    ));
  test('none, or all retired', () => {
    assert.deepEqual(reasonChoices([]), []);
    assert.deepEqual(reasonChoices([{ uuid: 'r-1', name: 'Allergy', retired: true }]), []);
  });
  test('the list handed in is not changed', () => {
    const members = [
      { uuid: 'r-2', name: 'B', retired: false },
      { uuid: 'r-1', name: 'A', retired: false },
    ];
    reasonChoices(members);
    assert.deepEqual(members.map((m) => m.uuid), ['r-2', 'r-1']);
  });
});

describe('statusEventToSave (R6)', () => {
  const pick = (s: ReturnType<typeof statusEventToSave>) => ({
    kind: s.kind,
    orderUuid: s.orderUuid,
    patientUuid: s.patientUuid,
    drugUuid: s.drugUuid,
    conceptUuid: s.conceptUuid,
    reasonUuid: s.reasonUuid,
  });
  test('a pause of an order with a drug (scenario 7)', () =>
    assert.deepEqual(pick(statusEventToSave('paused', { reasonUuid: REASON.clarify.uuid }, order({ uuid: 'order-a3', patientUuid: 'patient-7', drug: DRUG.advil }))), {
      kind: 'paused',
      orderUuid: 'order-a3',
      patientUuid: 'patient-7',
      drugUuid: DRUG.advil.uuid,
      conceptUuid: null,
      reasonUuid: REASON.clarify.uuid,
    }));
  test('a decline of an order with a drug (scenario 10)', () =>
    assert.deepEqual(pick(statusEventToSave('declined', { reasonUuid: REASON.unavailable.uuid }, order({ uuid: 'order-a2', patientUuid: 'patient-7', drug: DRUG.para }))), {
      kind: 'declined',
      orderUuid: 'order-a2',
      patientUuid: 'patient-7',
      drugUuid: DRUG.para.uuid,
      conceptUuid: null,
      reasonUuid: REASON.unavailable.uuid,
    }));
  test('a pause of an order of a concept with no drug', () =>
    assert.deepEqual(pick(statusEventToSave('paused', { reasonUuid: REASON.clarify.uuid }, conceptOrder({ uuid: 'order-azi', patientUuid: 'patient-8' }))), {
      kind: 'paused',
      orderUuid: 'order-azi',
      patientUuid: 'patient-8',
      drugUuid: null,
      conceptUuid: AZITHRO_CONCEPT.uuid,
      reasonUuid: REASON.clarify.uuid,
    }));
});
