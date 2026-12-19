// Rules P1 to P4, L1 to L3, C1 and C2 of the spec through `src/clinical/prescription.ts` (scenario 22's
// P1 and P2, and scenario 24's lists). Pure. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  AZITHRO_CONCEPT,
  DRUG,
  SETTINGS,
  TODAY,
  conceptOrder,
  declined,
  dispensed,
  order,
  paused,
  prescription,
  prescriptionFns,
  uuids,
  type OrderStatus,
  type Prescription,
} from './module.mts';

const {
  prescriptionStatus,
  orderCounts,
  drugNames,
  prescriberNames,
  ordersInPrescription,
  prescriptionList,
  byTab,
  matchesSearch,
  lastDispensed,
  chartOrders,
  chartEvents,
} = await prescriptionFns();

describe('prescriptionStatus (P1)', () => {
  const cases: [OrderStatus[], string][] = [
    [['awaiting'], 'toDispense'],
    [['partlyDispensed'], 'toDispense'],
    [['awaiting', 'awaiting', 'paused'], 'toDispense'],
    [['dispensed', 'declined', 'partlyDispensed'], 'toDispense'],
    [['paused', 'stopped', 'awaiting'], 'toDispense'],
    [['paused'], 'paused'],
    [['dispensed', 'paused', 'declined'], 'paused'],
    [['expired', 'paused'], 'paused'],
    [['dispensed'], 'done'],
    [['dispensed', 'declined', 'stopped', 'expired'], 'done'],
    [['declined', 'declined'], 'done'],
    [['expired'], 'done'],
    [[], 'done'],
  ];
  for (const [statuses, want] of cases) test(`[${statuses.join(', ')}] → ${want}`, () => assert.equal(prescriptionStatus(statuses), want));
});

describe('orderCounts (P2)', () => {
  const counts = (s: OrderStatus[]) => {
    const c = orderCounts(s);
    return { toDispense: c.toDispense, paused: c.paused, done: c.done };
  };
  test('Prescription A as it starts: 3 to dispense', () => assert.deepEqual(counts(['awaiting', 'awaiting', 'awaiting']), { toDispense: 3, paused: 0, done: 0 }));
  test('a mixed list', () =>
    assert.deepEqual(counts(['awaiting', 'partlyDispensed', 'paused', 'dispensed', 'declined', 'stopped', 'expired']), { toDispense: 2, paused: 1, done: 4 }));
  test('2 to dispense · 1 paused', () => assert.deepEqual(counts(['partlyDispensed', 'awaiting', 'paused']), { toDispense: 2, paused: 1, done: 0 }));
  test('3 done', () => assert.deepEqual(counts(['dispensed', 'declined', 'declined']), { toDispense: 0, paused: 0, done: 3 }));
  test('none', () => assert.deepEqual(counts([]), { toDispense: 0, paused: 0, done: 0 }));
});

describe('drugNames and prescriberNames (P3)', () => {
  test("Prescription A's drugs by name ignoring letter case", () => {
    const p = prescription([order({ drug: DRUG.amox }), order({ drug: DRUG.para }), order({ drug: DRUG.advil })]);
    assert.deepEqual(drugNames(p), ['Acetaminophen 325 mg', 'Advil 400mg', 'Amoxicillin 500mg']);
  });
  test('letter case ignored: "advil" between "Acetaminophen" and "Amoxicillin"', () => {
    const p = prescription([order({ drug: { uuid: 'd1', name: 'Amoxicillin 500mg' } }), order({ drug: { uuid: 'd2', name: 'advil 200mg' } }), order({ drug: { uuid: 'd3', name: 'Acetaminophen 325 mg' } })]);
    assert.deepEqual(drugNames(p), ['Acetaminophen 325 mg', 'advil 200mg', 'Amoxicillin 500mg']);
  });
  test("an order with no drug gives its concept's name", () => {
    const p = prescription([order({ drug: DRUG.para }), conceptOrder()]);
    assert.deepEqual(drugNames(p), ['Acetaminophen 325 mg', AZITHRO_CONCEPT.name]);
  });
  test('without repeats', () => {
    const p = prescription([order({ drug: DRUG.amox }), order({ drug: DRUG.amox }), order({ drug: DRUG.para })]);
    assert.deepEqual(drugNames(p), ['Acetaminophen 325 mg', 'Amoxicillin 500mg']);
  });
  test("prescriberNames: each order's prescriber, without repeats, in P4's order", () => {
    const p = prescription([
      order({ orderNumber: 'ORD-12', prescriber: 'Prescriber Mock B' }),
      order({ orderNumber: 'ORD-9', prescriber: 'Prescriber Mock R' }),
      order({ orderNumber: 'ORD-10', prescriber: 'Prescriber Mock B' }),
      order({ orderNumber: 'ORD-11', prescriber: 'Prescriber Mock A' }),
    ]);
    assert.deepEqual(prescriberNames(p), ['Prescriber Mock R', 'Prescriber Mock B', 'Prescriber Mock A']);
  });
  test('one prescriber for all', () =>
    assert.deepEqual(prescriberNames(prescription([order({ prescriber: 'Super User' }), order({ prescriber: 'Super User' })])), ['Super User']));
});

describe('ordersInPrescription (P4)', () => {
  const nums = (xs: { orderNumber: string }[]) => xs.map((o) => o.orderNumber);
  test('"ORD-9" before "ORD-10"', () =>
    assert.deepEqual(nums(ordersInPrescription([order({ orderNumber: 'ORD-10' }), order({ orderNumber: 'ORD-9' }), order({ orderNumber: 'ORD-100' })])), ['ORD-9', 'ORD-10', 'ORD-100']));
  test('by the last run of digits', () =>
    assert.deepEqual(nums(ordersInPrescription([order({ orderNumber: 'ORD-2-10' }), order({ orderNumber: 'ORD-30-3' })])), ['ORD-30-3', 'ORD-2-10']));
  test('orders with no digits last', () =>
    assert.deepEqual(nums(ordersInPrescription([order({ orderNumber: 'ORD-X' }), order({ orderNumber: 'ORD-500' }), order({ orderNumber: 'ORD-7' })])), ['ORD-7', 'ORD-500', 'ORD-X']));
  test('ties by the order number as text', () =>
    assert.deepEqual(nums(ordersInPrescription([order({ orderNumber: 'X-5' }), order({ orderNumber: 'A-5' }), order({ orderNumber: 'X-05' })])), ['A-5', 'X-05', 'X-5']));
  test('orders with no digits among themselves by text', () =>
    assert.deepEqual(nums(ordersInPrescription([order({ orderNumber: 'ORD-B' }), order({ orderNumber: 'ORD-A' })])), ['ORD-A', 'ORD-B']));
  test('then by uuid', () =>
    assert.deepEqual(uuids(ordersInPrescription([order({ uuid: 'order-b', orderNumber: 'ORD-1' }), order({ uuid: 'order-a', orderNumber: 'ORD-1' })])), ['order-a', 'order-b']));
  test('the list handed in is not changed', () => {
    const list = [order({ orderNumber: 'ORD-10' }), order({ orderNumber: 'ORD-9' })];
    ordersInPrescription(list);
    assert.deepEqual(nums(list), ['ORD-10', 'ORD-9']);
  });
});

describe('prescriptionList and byTab (L1)', () => {
  test('newest first', () => {
    const a = prescription([order()], { encounterUuid: 'enc-a', prescribedAt: '2026-12-20T10:00' });
    const b = prescription([order()], { encounterUuid: 'enc-b', prescribedAt: '2026-12-21T09:00' });
    const c = prescription([order()], { encounterUuid: 'enc-c', prescribedAt: '2026-12-21T08:59' });
    assert.deepEqual(prescriptionList([a, b, c]).map((p) => p.encounterUuid), ['enc-b', 'enc-c', 'enc-a']);
  });
  test('ties by encounterUuid as text, the greater first', () => {
    const a = prescription([order()], { encounterUuid: 'enc-a', prescribedAt: '2026-12-21T09:00' });
    const b = prescription([order()], { encounterUuid: 'enc-b', prescribedAt: '2026-12-21T09:00' });
    const c = prescription([order()], { encounterUuid: 'enc-10', prescribedAt: '2026-12-21T09:00' });
    assert.deepEqual(prescriptionList([a, c, b]).map((p) => p.encounterUuid), ['enc-b', 'enc-a', 'enc-10']);
  });
  test('the list handed in is not changed', () => {
    const list = [prescription([order()], { prescribedAt: '2026-12-20T10:00' }), prescription([order()], { prescribedAt: '2026-12-21T10:00' })];
    const before = list.map((p) => p.encounterUuid);
    prescriptionList(list);
    assert.deepEqual(list.map((p) => p.encounterUuid), before);
  });

  const toDispense = prescription([order(), order({ events: [paused()] })], { encounterUuid: 'enc-todispense' });
  const pausedRx = prescription([order({ events: [paused()] }), order({ events: [dispensed(2100)] })], { encounterUuid: 'enc-paused' });
  const done = prescription([order({ events: [dispensed(2100)] }), order({ events: [declined()] }), order({ backendStatus: 'cancelled' })], { encounterUuid: 'enc-done' });
  const expired = prescription([order({ prescribedAt: '2026-09-01T10:00' })], { encounterUuid: 'enc-expired', prescribedAt: '2026-09-01T10:00' });
  const partly = prescription([order({ events: [dispensed(1000)] })], { encounterUuid: 'enc-partly' });
  const all = [toDispense, pausedRx, done, expired, partly];
  const encs = (ps: Prescription[]) => ps.map((p) => p.encounterUuid);
  test('all: every one, in the order handed in', () => assert.deepEqual(encs(byTab(all, 'all', TODAY, SETTINGS)), encs(all)));
  test('toDispense: those whose P1 status is toDispense', () => assert.deepEqual(encs(byTab(all, 'toDispense', TODAY, SETTINGS)), ['enc-todispense', 'enc-partly']));
  test('paused: those whose P1 status is paused', () => assert.deepEqual(encs(byTab(all, 'paused', TODAY, SETTINGS)), ['enc-paused']));
  test('a done or expired prescription is under all only', () => {
    for (const t of ['toDispense', 'paused'] as const) {
      assert.ok(!encs(byTab(all, t, TODAY, SETTINGS)).includes('enc-done'), t);
      assert.ok(!encs(byTab(all, t, TODAY, SETTINGS)).includes('enc-expired'), t);
    }
  });
  test('today and the settings are read (the expired one is to dispense with expiryDays 365)', () =>
    assert.deepEqual(encs(byTab([expired], 'toDispense', TODAY, { expiryDays: 365 })), ['enc-expired']));
  test('none', () => assert.deepEqual(byTab([], 'toDispense', TODAY, SETTINGS), []));
});

describe('matchesSearch (L2)', () => {
  const p = prescription([order()], { patient: { uuid: 'patient-9', name: 'Madeup Dispcheckabc', identifier: '10001W3' } });
  const yes = ['disp', 'Dispcheckabc', 'MADEUP DISP', 'madeup dispcheckabc', 'up Dis', '10001', '10001W3', 'w3', '  disp  ', '\tdisp\n', '', '   '];
  const no = ['zzz-no-such-patient', 'dispcheckabd', 'madeup  disp', '10001W4', 'patient-9', 'Outpatient', 'Amoxicillin'];
  for (const t of yes) test(`${JSON.stringify(t)} matches`, () => assert.equal(matchesSearch(p, t), true));
  for (const t of no) test(`${JSON.stringify(t)} does not match`, () => assert.equal(matchesSearch(p, t), false));
  test('an empty identifier', () => {
    const q = prescription([order()], { patient: { uuid: 'patient-8', name: 'Madeup Dispcheckxyz', identifier: '' } });
    assert.equal(matchesSearch(q, 'xyz'), true);
    assert.equal(matchesSearch(q, '1000'), false);
  });
});

describe('lastDispensed (L3)', () => {
  test('the last dispense by O2 across all the orders', () => {
    const p = prescription([
      order({ events: [dispensed(500, '2026-12-21T09:00', { by: 'Pharmacist Mock P' }), dispensed(500, '2026-12-21T10:15', { by: 'Pharmacist Mock Q' })] }),
      order({ events: [dispensed(500, '2026-12-21T10:10', { by: 'Pharmacist Mock S' })] }),
    ]);
    assert.deepEqual(lastDispensed(p), { at: '2026-12-21T10:15', by: 'Pharmacist Mock Q' });
  });
  test('a later pause or decline is passed over', () => {
    const p = prescription([order({ events: [dispensed(500, '2026-12-21T09:00')] }), order({ events: [paused('2026-12-21T11:00'), declined('2026-12-21T11:30')] })]);
    assert.deepEqual(lastDispensed(p), { at: '2026-12-21T09:00', by: 'Pharmacist Mock P' });
  });
  test('ties of at by recordedAt, then uuid', () => {
    const p = prescription([
      order({ events: [dispensed(500, '2026-12-21T09:00', { recordedAt: '2026-12-21T09:30', by: 'Pharmacist Mock Q', uuid: 'ev-a' })] }),
      order({ events: [dispensed(500, '2026-12-21T09:00', { recordedAt: '2026-12-21T09:10', by: 'Pharmacist Mock S', uuid: 'ev-z' })] }),
    ]);
    assert.deepEqual(lastDispensed(p), { at: '2026-12-21T09:00', by: 'Pharmacist Mock Q' });
    const q = prescription([
      order({ events: [dispensed(500, '2026-12-21T09:00', { by: 'Pharmacist Mock Q', uuid: 'ev-b' })] }),
      order({ events: [dispensed(500, '2026-12-21T09:00', { by: 'Pharmacist Mock S', uuid: 'ev-a' })] }),
    ]);
    assert.deepEqual(lastDispensed(q), { at: '2026-12-21T09:00', by: 'Pharmacist Mock Q' });
  });
  test('a dispense in another unit is a dispense (kind dispensed)', () => {
    const p = prescription([order({ events: [dispensed(500, '2026-12-21T09:00'), dispensed(100, '2026-12-21T09:30', { unitCode: 'unit-box', by: null })] })]);
    assert.deepEqual(lastDispensed(p), { at: '2026-12-21T09:30', by: null });
  });
  test('none when nothing was dispensed', () => {
    assert.equal(lastDispensed(prescription([order(), order({ events: [paused()] })])), null);
    assert.equal(lastDispensed(prescription([])), null);
  });
});

describe('chartOrders (C1)', () => {
  test('newest first; ties by P4 reversed (the later order number first)', () => {
    const a = order({ uuid: 'o-a', orderNumber: 'ORD-9', prescribedAt: '2026-12-21T08:00' });
    const b = order({ uuid: 'o-b', orderNumber: 'ORD-10', prescribedAt: '2026-12-21T08:00' });
    const c = order({ uuid: 'o-c', orderNumber: 'ORD-8', prescribedAt: '2026-12-21T09:00' });
    const d = order({ uuid: 'o-d', orderNumber: 'ORD-50', prescribedAt: '2026-08-01T09:00' });
    const e = order({ uuid: 'o-e', orderNumber: 'ORD-X', prescribedAt: '2026-12-21T08:00' });
    assert.deepEqual(uuids(chartOrders([d, a, e, b, c])), ['o-c', 'o-e', 'o-b', 'o-a', 'o-d']);
  });
  test('the list handed in is not changed', () => {
    const list = [order({ prescribedAt: '2026-12-20T08:00' }), order({ prescribedAt: '2026-12-21T08:00' })];
    const before = uuids(list);
    chartOrders(list);
    assert.deepEqual(uuids(list), before);
  });
});

describe('chartEvents (C2)', () => {
  test('every event of every order, each with its order, newest first', () => {
    const o1 = order({ uuid: 'o-1', events: [dispensed(1000, '2026-12-21T09:00', { uuid: 'ev-1' }), declined('2026-12-21T09:30', { uuid: 'ev-4' })] });
    const o2 = order({ uuid: 'o-2', events: [paused('2026-12-21T09:10', { uuid: 'ev-2' })] });
    const o3 = order({ uuid: 'o-3', events: [paused('2026-12-21T09:00', { uuid: 'ev-3', recordedAt: '2026-12-21T09:05' })] });
    const o4 = order({ uuid: 'o-4' });
    const got = chartEvents([o1, o2, o3, o4]).map((x) => [x.event.uuid, x.order.uuid]);
    assert.deepEqual(got, [
      ['ev-4', 'o-1'],
      ['ev-2', 'o-2'],
      ['ev-3', 'o-3'],
      ['ev-1', 'o-1'],
    ]);
  });
  test('ties of at and recordedAt by uuid reversed', () => {
    const o = order({ events: [dispensed(100, '2026-12-21T09:00', { uuid: 'ev-a' }), dispensed(100, '2026-12-21T09:00', { uuid: 'ev-b' })] });
    assert.deepEqual(chartEvents([o]).map((x) => x.event.uuid), ['ev-b', 'ev-a']);
  });
  test('none', () => {
    assert.deepEqual(chartEvents([]), []);
    assert.deepEqual(chartEvents([order()]), []);
  });
});
