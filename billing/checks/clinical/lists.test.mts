// Rules L1, L2, U1, U2 and D1 of the spec through `src/clinical/lists.ts`: dayList, patientList,
// filterByStatus, dayTotals, patientTotals and dayBounds (scenario 23's list part, on the figures of
// scenarios 16 and 17). Pure. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { MODE, bill, billA, line, listFns, pay, uuids, waiver, type Bill } from './module.mts';

const { dayList, patientList, filterByStatus, dayTotals, patientTotals, dayBounds } = await listFns();

const at = (uuid: string, createdAt: string, receiptNumber: string): Bill => bill({ uuid, createdAt, receiptNumber });

describe('dayList and patientList (L1, L2: by createdAt, newest first; ties by receipt number, the greater first, as text)', () => {
  const bs = [
    at('b1', '2026-12-21T08:05', '0001-3'),
    at('b2', '2026-12-21T10:30', '0001-7'),
    at('b3', '2026-12-21T09:15', '0001-5'),
    at('b4', '2026-12-21T10:30', '0001-8'),
    at('b5', '2026-12-20T23:59', '0001-2'),
  ];
  const want = ['b4', 'b2', 'b3', 'b1', 'b5'];
  test('dayList', () => assert.deepEqual(uuids(dayList(bs)), want));
  test('dayList, handed in the other way round', () => assert.deepEqual(uuids(dayList([...bs].reverse())), want));
  test('patientList: the same order', () => {
    assert.deepEqual(uuids(patientList(bs)), want);
    assert.deepEqual(uuids(patientList([...bs].reverse())), want);
  });
  test('receipt numbers compared as text: "0001-9" before "0001-10"', () => {
    const t = [at('ten', '2026-12-21T10:30', '0001-10'), at('nine', '2026-12-21T10:30', '0001-9')];
    assert.deepEqual(uuids(dayList(t)), ['nine', 'ten']);
    assert.deepEqual(uuids(patientList(t)), ['nine', 'ten']);
  });
  test('the list handed in is left as it was', () => {
    const copy = [...bs];
    dayList(copy);
    patientList(copy);
    assert.deepEqual(uuids(copy), uuids(bs));
  });
});

/** Scenario 16's four bills: 7 (partly paid), 9 (paid by two modes), 12 (wholly waived), 13 (a waiver awaiting approval). */
const sixteen = (): Bill[] => [
  billA({ uuid: 's7', payments: [pay(40000)] }),
  billA({ uuid: 's9', payments: [pay(40000), pay(75050, '2026-12-21T10:05', MODE.mobile)] }),
  bill({ uuid: 's12', lines: [line(50000)], waiver: waiver(50000) }),
  bill({ uuid: 's13', lines: [line(50000)], waiver: waiver(10000, 'PENDING') }),
];

describe('filterByStatus (L1)', () => {
  test('all: every bill, in the order handed in', () => assert.deepEqual(uuids(filterByStatus(sixteen(), 'all')), ['s7', 's9', 's12', 's13']));
  test('each status: the bills of that S2 status', () => {
    assert.deepEqual(uuids(filterByStatus(sixteen(), 'pending')), ['s13']);
    assert.deepEqual(uuids(filterByStatus(sixteen(), 'partlyPaid')), ['s7']);
    assert.deepEqual(uuids(filterByStatus(sixteen(), 'paid')), ['s9']);
    assert.deepEqual(uuids(filterByStatus(sixteen(), 'waived')), ['s12']);
  });
  test("the module's status, not the backend's (a bill the backend holds PAID with nothing paid is pending)", () =>
    assert.deepEqual(uuids(filterByStatus([bill({ uuid: 'bp', backendStatus: 'PAID' })], 'paid')), []));
  test('no bill of a status: an empty list', () => assert.deepEqual(filterByStatus([billA()], 'waived'), []));
});

describe('dayTotals (U1)', () => {
  test("scenario 16's four bills", () =>
    assert.deepEqual(dayTotals(sixteen()), {
      bills: 4,
      billed: 330100,
      collected: 155050,
      waived: 50000,
      outstanding: 125050,
      byStatus: { pending: 1, partlyPaid: 1, paid: 1, waived: 1 },
    }));
  test('after a new bill of 50000: bills +1, billed +50000, outstanding +50000, the rest as they were', () =>
    assert.deepEqual(dayTotals([...sixteen(), bill({ uuid: 'new' })]), {
      bills: 5,
      billed: 380100,
      collected: 155050,
      waived: 50000,
      outstanding: 175050,
      byStatus: { pending: 2, partlyPaid: 1, paid: 1, waived: 1 },
    }));
  test('no bill: all 0', () =>
    assert.deepEqual(dayTotals([]), { bills: 0, billed: 0, collected: 0, waived: 0, outstanding: 0, byStatus: { pending: 0, partlyPaid: 0, paid: 0, waived: 0 } }));
  test('overpaid (scenario 15): collected counts all that was paid; outstanding 0', () => {
    const t = dayTotals([bill({ payments: [pay(60000)] })]);
    assert.equal(t.collected, 60000);
    assert.equal(t.outstanding, 0);
    assert.equal(t.byStatus.paid, 1);
  });
  test('a pending or rejected waiver is not counted as waived', () =>
    assert.equal(dayTotals([bill({ waiver: waiver(10000, 'PENDING') }), bill({ waiver: waiver(20000, 'REJECTED') })]).waived, 0));
  test('a part waiver then paid (scenario 10): collected 90000, waived 25050, outstanding 0', () => {
    const t = dayTotals([billA({ payments: [pay(40000), pay(50000)], waiver: waiver(25050) })]);
    assert.deepEqual([t.collected, t.waived, t.outstanding, t.byStatus.paid], [90000, 25050, 0, 1]);
  });
});

describe('patientTotals (U2)', () => {
  test('scenario 17: 115050 unpaid, 50000 paid in full, 50000 with 20000 paid → owing 145050, unpaid 2', () =>
    assert.deepEqual(patientTotals([billA(), bill({ payments: [pay(50000)] }), bill({ payments: [pay(20000)] })]), { owing: 145050, unpaid: 2 }));
  test('no bill: owing 0, unpaid 0', () => assert.deepEqual(patientTotals([]), { owing: 0, unpaid: 0 }));
  test('an overpaid bill does not lower what is owed elsewhere', () =>
    assert.deepEqual(patientTotals([billA(), bill({ payments: [pay(60000)] })]), { owing: 115050, unpaid: 1 }));
  test('a wholly waived bill is not unpaid; a bill with a pending waiver is', () =>
    assert.deepEqual(patientTotals([bill({ waiver: waiver(50000) }), bill({ waiver: waiver(10000, 'PENDING') })]), { owing: 50000, unpaid: 1 }));
});

describe('dayBounds (D1)', () => {
  test("('2026-12-21', 180): +0300", () => assert.deepEqual(dayBounds('2026-12-21', 180), ['2026-12-21T00:00:00.000+0300', '2026-12-21T23:59:59.999+0300']));
  test("('2026-12-21', -330): -0530", () => assert.deepEqual(dayBounds('2026-12-21', -330), ['2026-12-21T00:00:00.000-0530', '2026-12-21T23:59:59.999-0530']));
  test("('2026-12-21', 0): +0000", () => assert.deepEqual(dayBounds('2026-12-21', 0), ['2026-12-21T00:00:00.000+0000', '2026-12-21T23:59:59.999+0000']));
  test("('2026-03-01', 345): +0545; ('2026-12-31', -600): -1000; ('2026-12-21', 60): +0100", () => {
    assert.deepEqual(dayBounds('2026-03-01', 345), ['2026-03-01T00:00:00.000+0545', '2026-03-01T23:59:59.999+0545']);
    assert.deepEqual(dayBounds('2026-12-31', -600), ['2026-12-31T00:00:00.000-1000', '2026-12-31T23:59:59.999-1000']);
    assert.deepEqual(dayBounds('2026-12-21', 60), ['2026-12-21T00:00:00.000+0100', '2026-12-21T23:59:59.999+0100']);
  });
});
