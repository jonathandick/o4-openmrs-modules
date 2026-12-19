// Rules S1, S2 and A1 of the spec through `src/clinical/bill.ts`: billFigures, STATUS_RULES and
// actionsFor (scenario 21). Pure. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { bill, billA, billFns, line, pay, waiver, type Bill, type Figures } from './module.mts';

const { STATUS_RULES, billFigures, actionsFor } = await billFns();

const figures = (b: Bill): Figures => {
  const f = billFigures(b);
  return { total: f.total, paid: f.paid, waived: f.waived, balance: f.balance, credit: f.credit, status: f.status };
};

describe('billFigures (S1 and S2), the cases of scenario 21', () => {
  test('no payment: pending', () =>
    assert.deepEqual(figures(billA()), { total: 115050, paid: 0, waived: 0, balance: 115050, credit: 0, status: 'pending' }));
  test('paid 1 minor unit of 115050: partlyPaid', () =>
    assert.deepEqual(figures(billA({ payments: [pay(1)] })), { total: 115050, paid: 1, waived: 0, balance: 115049, credit: 0, status: 'partlyPaid' }));
  test('waived 100 of 50000, nothing paid: partlyPaid', () =>
    assert.deepEqual(figures(bill({ waiver: waiver(100) })), { total: 50000, paid: 0, waived: 100, balance: 49900, credit: 0, status: 'partlyPaid' }));
  test('paid 30000 and waived 20000 of 50000: paid', () =>
    assert.deepEqual(figures(bill({ payments: [pay(30000)], waiver: waiver(20000) })), { total: 50000, paid: 30000, waived: 20000, balance: 0, credit: 0, status: 'paid' }));
  test('waived 50000 of 50000: waived', () =>
    assert.deepEqual(figures(bill({ waiver: waiver(50000) })), { total: 50000, paid: 0, waived: 50000, balance: 0, credit: 0, status: 'waived' }));
  test('paid 60000 of 50000: paid, credit 10000', () =>
    assert.deepEqual(figures(bill({ payments: [pay(60000)] })), { total: 50000, paid: 60000, waived: 0, balance: 0, credit: 10000, status: 'paid' }));
  test('total 0: paid', () => {
    assert.deepEqual(figures(bill({ lines: [] })), { total: 0, paid: 0, waived: 0, balance: 0, credit: 0, status: 'paid' });
    assert.equal(figures(bill({ lines: [line(0, 3)] })).status, 'paid');
  });
  test('a PENDING waiver counts 0', () =>
    assert.deepEqual(figures(bill({ waiver: waiver(10000, 'PENDING') })), { total: 50000, paid: 0, waived: 0, balance: 50000, credit: 0, status: 'pending' }));
  test('a REJECTED waiver counts 0', () =>
    assert.deepEqual(figures(bill({ waiver: waiver(50000, 'REJECTED') })), { total: 50000, paid: 0, waived: 0, balance: 50000, credit: 0, status: 'pending' }));
});

describe('billFigures (S1): each figure', () => {
  test('total: the sum of unitPrice × quantity over the lines (Cash bill A: 50000 + 25000 × 2 + 15050)', () => assert.equal(billFigures(billA()).total, 115050));
  test('paid: the sum of the payments (several payments, several modes)', () =>
    assert.equal(billFigures(billA({ payments: [pay(40000), pay(75050), pay(1)] })).paid, 115051));
  test('balance never below 0, credit never below 0', () => {
    const f = billFigures(bill({ payments: [pay(45000)], waiver: waiver(10000) }));
    assert.equal(f.balance, 0);
    assert.equal(f.credit, 5000);
    const g = billFigures(bill({ payments: [pay(10000)] }));
    assert.equal(g.credit, 0);
    assert.equal(g.balance, 40000);
  });
  test('paid in part and waived for the rest (the backend keeps it POSTED): paid', () =>
    assert.equal(billFigures(bill({ lines: [line(100000)], payments: [pay(40000)], waiver: waiver(60000), backendStatus: 'POSTED' })).status, 'paid'));
  test('wholly waived (the backend keeps it PENDING): waived, whatever the backend says', () =>
    assert.equal(billFigures(bill({ waiver: waiver(50000), backendStatus: 'PENDING' })).status, 'waived'));
  test("the backend's status is not read: PAID with nothing paid is pending", () => assert.equal(billFigures(bill({ backendStatus: 'PAID' })).status, 'pending'));
  test('waived more than the balance with nothing paid: waived', () => assert.equal(billFigures(bill({ waiver: waiver(60000) })).status, 'waived'));
});

describe('STATUS_RULES (S2: one table, in this order)', () => {
  test('exactly S2a waived, S2b paid, S2c partlyPaid, S2d pending', () =>
    assert.deepEqual(
      STATUS_RULES.map((r) => ({ rule: r.rule, status: r.status })),
      [
        { rule: 'S2a', status: 'waived' },
        { rule: 'S2b', status: 'paid' },
        { rule: 'S2c', status: 'partlyPaid' },
        { rule: 'S2d', status: 'pending' },
      ],
    ));
  test('each line has a when(figures)', () => {
    for (const r of STATUS_RULES) assert.equal(typeof r.when, 'function', r.rule);
  });
  const f = (total: number, paid: number, waived: number, balance: number, credit = 0) => ({ total, paid, waived, balance, credit });
  test('S2a applies only when balance is 0, paid is 0 and waived is above 0', () => {
    const [a] = STATUS_RULES;
    assert.equal(a!.when(f(50000, 0, 50000, 0)), true);
    assert.equal(a!.when(f(50000, 1, 49999, 0)), false);
    assert.equal(a!.when(f(0, 0, 0, 0)), false);
    assert.equal(a!.when(f(50000, 0, 100, 49900)), false);
  });
  test('S2b applies when balance is 0', () => {
    const b = STATUS_RULES[1]!;
    assert.equal(b.when(f(50000, 50000, 0, 0)), true);
    assert.equal(b.when(f(0, 0, 0, 0)), true);
    assert.equal(b.when(f(50000, 1, 0, 49999)), false);
  });
  test('S2c applies when paid + waived is above 0', () => {
    const c = STATUS_RULES[2]!;
    assert.equal(c.when(f(50000, 1, 0, 49999)), true);
    assert.equal(c.when(f(50000, 0, 1, 49999)), true);
    assert.equal(c.when(f(50000, 0, 0, 50000)), false);
  });
  test('S2d applies always', () => assert.equal(STATUS_RULES[3]!.when(f(50000, 0, 0, 50000)), true));
});

describe('actionsFor (A1, in this order)', () => {
  test('balance above 0, no waiver: recordPayment, waive, close', () => assert.deepEqual(actionsFor(billA()), ['recordPayment', 'waive', 'close']));
  test('partly paid, no waiver: recordPayment, waive, close', () => assert.deepEqual(actionsFor(billA({ payments: [pay(40000)] })), ['recordPayment', 'waive', 'close']));
  for (const s of ['PENDING', 'APPROVED', 'REJECTED'] as const)
    test(`balance above 0 with a ${s} waiver: recordPayment, close (no waive)`, () =>
      assert.deepEqual(actionsFor(bill({ waiver: waiver(10000, s) })), ['recordPayment', 'close']));
  test('paid: close', () => assert.deepEqual(actionsFor(bill({ payments: [pay(50000)] })), ['close']));
  test('wholly waived: close', () => assert.deepEqual(actionsFor(bill({ waiver: waiver(50000) })), ['close']));
  test('overpaid: close', () => assert.deepEqual(actionsFor(bill({ payments: [pay(60000)] })), ['close']));
  test('total 0: close', () => assert.deepEqual(actionsFor(bill({ lines: [] })), ['close']));
});
