// Rules O1, O2, D1, S1 and A1 of the spec through `src/clinical/order.ts`: orderFigures, isCounted,
// sortEvents, sinceDate, isExpired, ORDER_STATUS_RULES, orderStatus and actionsFor (scenario 22, and
// D1's examples of scenario 24). Pure. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  BOX,
  DRUG,
  ORDER_STATUSES,
  SETTINGS,
  TABLET,
  TODAY,
  declined,
  dispensed,
  ev,
  order,
  orderFns,
  paused,
  type Order,
  type OrderStatus,
} from './module.mts';

const { orderFigures, isCounted, sortEvents, sinceDate, isExpired, ORDER_STATUS_RULES, orderStatus, actionsFor } = await orderFns();

const figures = (o: Order) => {
  const f = orderFigures(o);
  return { perFill: f.perFill, refills: f.refills, authorised: f.authorised, dispensed: f.dispensed, left: f.left };
};

describe('orderFigures and isCounted (O1)', () => {
  test('21 Tablet, no refill, nothing dispensed', () =>
    assert.deepEqual(figures(order()), { perFill: 2100, refills: 0, authorised: 2100, dispensed: 0, left: 2100 }));
  test('30 Tablet with 1 refill: authorised 6000', () =>
    assert.deepEqual(figures(order({ quantity: 3000, refills: 1 })), { perFill: 3000, refills: 1, authorised: 6000, dispensed: 0, left: 6000 }));
  test('15 Tablet with 3 refills: authorised 6000', () => assert.equal(orderFigures(order({ quantity: 1500, refills: 3 })).authorised, 6000));
  test('dispensed is the sum of the counted dispenses; left what remains', () =>
    assert.deepEqual(figures(order({ events: [dispensed(1000, '2026-12-21T09:00'), dispensed(250, '2026-12-21T09:30')] })), {
      perFill: 2100,
      refills: 0,
      authorised: 2100,
      dispensed: 1250,
      left: 850,
    }));
  test('a dispense in another unit is not counted', () => {
    const o = order({ events: [dispensed(1000), dispensed(100, '2026-12-21T09:10', { unitCode: BOX.code, unitName: BOX.name })] });
    assert.deepEqual(figures(o), { perFill: 2100, refills: 0, authorised: 2100, dispensed: 1000, left: 1100 });
  });
  test('a dispense with no quantity is not counted', () => {
    const o = order({ events: [dispensed(1000), ev('dispensed', { quantity: null, unitCode: null, at: '2026-12-21T09:10' })] });
    assert.equal(orderFigures(o).dispensed, 1000);
  });
  test('a dispense with a quantity but no unit is not counted', () =>
    assert.equal(orderFigures(order({ events: [ev('dispensed', { quantity: 500, unitCode: null })] })).dispensed, 0));
  test('a pause or a decline is never counted, even with a quantity', () => {
    const o = order({ events: [paused('2026-12-21T09:00', { quantity: 500, unitCode: TABLET.code }), declined('2026-12-21T09:10', { quantity: 300, unitCode: TABLET.code })] });
    assert.equal(orderFigures(o).dispensed, 0);
  });
  test('left is never below 0 (2200 of 2100)', () =>
    assert.deepEqual(figures(order({ events: [dispensed(2200)] })), { perFill: 2100, refills: 0, authorised: 2100, dispensed: 2200, left: 0 }));
  test('the refills count towards what is left (3000 dispensed of 30 Tablet + 1 refill)', () =>
    assert.equal(orderFigures(order({ quantity: 3000, refills: 1, events: [dispensed(3000)] })).left, 3000));
  test('an order of quantity 0 is authorised 0, left 0', () => assert.deepEqual(figures(order({ quantity: 0 })), { perFill: 0, refills: 0, authorised: 0, dispensed: 0, left: 0 }));
  test('a substituted dispense of the order\'s unit counts', () =>
    assert.equal(orderFigures(order({ events: [dispensed(1100, '2026-12-21T09:00', { drug: DRUG.amoxCo, substitution: { typeName: 'Generic composition substitution', reasonName: 'Supplies not available' } })] })).dispensed, 1100));

  describe('isCounted', () => {
    const o = order();
    test('a dispense in the order\'s unit', () => assert.equal(isCounted(dispensed(1000), o), true));
    test('a dispense of 0 in the order\'s unit (counted, adds nothing)', () => assert.equal(isCounted(dispensed(0), o), true));
    test('another unit', () => assert.equal(isCounted(dispensed(100, '2026-12-21T09:00', { unitCode: BOX.code, unitName: BOX.name }), o), false));
    test('no quantity', () => assert.equal(isCounted(ev('dispensed', { quantity: null }), o), false));
    test('a unit code compared exactly ("UNIT-TABLET" is not "unit-tablet")', () =>
      assert.equal(isCounted(dispensed(100, '2026-12-21T09:00', { unitCode: TABLET.code.toUpperCase() }), o), false));
    test('a pause, a decline', () => {
      assert.equal(isCounted(paused(), o), false);
      assert.equal(isCounted(declined(), o), false);
    });
  });
});

describe('sortEvents (O2)', () => {
  test('by at, oldest first', () => {
    const a = dispensed(100, '2026-12-21T09:00');
    const b = dispensed(100, '2026-12-20T09:00');
    const c = paused('2026-12-21T08:59');
    assert.deepEqual(sortEvents([a, b, c]).map((e) => e.uuid), [b.uuid, c.uuid, a.uuid]);
  });
  test('ties of at by recordedAt', () => {
    const a = dispensed(100, '2026-12-21T09:00', { recordedAt: '2026-12-21T09:05' });
    const b = dispensed(100, '2026-12-21T09:00', { recordedAt: '2026-12-21T09:01' });
    assert.deepEqual(sortEvents([a, b]).map((e) => e.uuid), [b.uuid, a.uuid]);
  });
  test('ties of at and recordedAt by uuid as text', () => {
    const a = dispensed(100, '2026-12-21T09:00', { uuid: 'ev-b' });
    const b = dispensed(100, '2026-12-21T09:00', { uuid: 'ev-a' });
    const c = dispensed(100, '2026-12-21T09:00', { uuid: 'ev-10' });
    assert.deepEqual(sortEvents([a, b, c]).map((e) => e.uuid), ['ev-10', 'ev-a', 'ev-b']);
  });
  test('the list handed in is not changed', () => {
    const list = [dispensed(100, '2026-12-21T10:00'), dispensed(100, '2026-12-21T09:00')];
    const before = list.map((e) => e.uuid);
    sortEvents(list);
    assert.deepEqual(list.map((e) => e.uuid), before);
  });
  test('none', () => assert.deepEqual(sortEvents([]), []));
});

describe('sinceDate and isExpired (D1)', () => {
  const since: [string, number, string][] = [
    ['2026-12-21', 90, '2026-09-22'],
    ['2028-03-01', 1, '2028-02-29'],
    ['2027-03-01', 1, '2027-02-28'],
    ['2026-12-21', 0, '2026-12-21'],
    ['2026-01-01', 1, '2025-12-31'],
    ['2026-03-29', 90, '2025-12-29'],
    ['2026-12-21', 365, '2025-12-21'],
    ['2024-03-01', 366, '2023-03-01'],
  ];
  for (const [today, days, want] of since) test(`sinceDate('${today}', ${String(days)}) → '${want}'`, () => assert.equal(sinceDate(today, days), want));

  test("with today 2026-12-21 and 90, '2026-09-22T00:05' is not expired", () => assert.equal(isExpired('2026-09-22T00:05', TODAY, 90), false));
  test("with today 2026-12-21 and 90, '2026-09-21T23:59' is expired", () => assert.equal(isExpired('2026-09-21T23:59', TODAY, 90), true));
  test('only the date part counts', () => {
    assert.equal(isExpired('2026-09-22T23:59', TODAY, 90), false);
    assert.equal(isExpired('2026-09-21T00:00', TODAY, 90), true);
  });
  test('today itself, with 0 days, is not expired; yesterday is', () => {
    assert.equal(isExpired('2026-12-21T00:00', TODAY, 0), false);
    assert.equal(isExpired('2026-12-20T23:59', TODAY, 0), true);
  });
  test('a date across a year and a month', () => {
    assert.equal(isExpired('2025-12-31T12:00', '2026-01-01', 1), false);
    assert.equal(isExpired('2025-12-30T12:00', '2026-01-01', 1), true);
  });
});

// S1's cases of scenario 22. Today is 2026-12-21 with expiryDays 90; orders of 21 Tablet unless told.
const D91 = '2026-09-21T10:00'; // 91 days before today
const D90 = '2026-09-22T10:00'; // 90 days before today
const s1Cases: [string, Order, OrderStatus][] = [
  ['nothing dispensed: awaiting', order(), 'awaiting'],
  ['1000 of 2100: partlyDispensed', order({ events: [dispensed(1000)] }), 'partlyDispensed'],
  ['2100 of 2100: dispensed', order({ events: [dispensed(2100)] }), 'dispensed'],
  ['2200 of 2100: dispensed (left 0)', order({ events: [dispensed(2200)] }), 'dispensed'],
  ['backend completed with nothing dispensed: dispensed', order({ backendStatus: 'completed' }), 'dispensed'],
  ['backend cancelled: stopped', order({ backendStatus: 'cancelled' }), 'stopped'],
  ['backend entered-in-error: stopped', order({ backendStatus: 'entered-in-error' }), 'stopped'],
  ['backend stopped (its duration has run out): awaiting', order({ backendStatus: 'stopped' }), 'awaiting'],
  ['backend stopped, dispensed in part: partlyDispensed', order({ backendStatus: 'stopped', events: [dispensed(500)] }), 'partlyDispensed'],
  ['latest event paused: paused', order({ events: [paused()] }), 'paused'],
  ['dispensed in part, then paused: paused', order({ events: [dispensed(500, '2026-12-21T08:30'), paused('2026-12-21T09:00')] }), 'paused'],
  ['paused, then dispensed in part: partlyDispensed', order({ events: [paused('2026-12-21T08:30'), dispensed(500, '2026-12-21T09:00')] }), 'partlyDispensed'],
  ['paused, then dispensed in full: dispensed', order({ events: [paused('2026-12-21T08:30'), dispensed(2100, '2026-12-21T09:00')] }), 'dispensed'],
  ['declined: declined', order({ events: [declined()] }), 'declined'],
  ['paused, then declined: declined', order({ events: [paused('2026-12-21T08:30'), declined('2026-12-21T09:00')] }), 'declined'],
  ['declined, then dispensed by another program: partlyDispensed (the latest event decides)', order({ events: [declined('2026-12-21T08:30'), dispensed(500, '2026-12-21T09:00')] }), 'partlyDispensed'],
  ['declined, then paused by another program: paused', order({ events: [declined('2026-12-21T08:30'), paused('2026-12-21T09:00')] }), 'paused'],
  ['prescribed 91 days before today with 90: expired', order({ prescribedAt: D91 }), 'expired'],
  ['prescribed 90 days before today with 90: awaiting', order({ prescribedAt: D90 }), 'awaiting'],
  ['expired and declined: declined', order({ prescribedAt: D91, events: [declined()] }), 'declined'],
  ['expired and paused: expired', order({ prescribedAt: D91, events: [paused()] }), 'expired'],
  ['expired and dispensed in part: expired', order({ prescribedAt: D91, events: [dispensed(500)] }), 'expired'],
  ['expired and dispensed in full: dispensed', order({ prescribedAt: D91, events: [dispensed(2100)] }), 'dispensed'],
  ['expired and cancelled: stopped', order({ prescribedAt: D91, backendStatus: 'cancelled' }), 'stopped'],
  ['fully dispensed and cancelled: dispensed', order({ backendStatus: 'cancelled', events: [dispensed(2100)] }), 'dispensed'],
  ['cancelled and declined: stopped', order({ backendStatus: 'cancelled', events: [declined()] }), 'stopped'],
  ['dispensed in full, then declined: dispensed', order({ events: [dispensed(2100, '2026-12-21T08:30'), declined('2026-12-21T09:00')] }), 'dispensed'],
  ['authorised 0: dispensed', order({ quantity: 0 }), 'dispensed'],
  ['only a dispense in another unit: awaiting', order({ events: [dispensed(100, '2026-12-21T09:00', { unitCode: BOX.code })] }), 'awaiting'],
  ['30 Tablet + 1 refill, 3000 dispensed: partlyDispensed', order({ quantity: 3000, refills: 1, events: [dispensed(3000)] }), 'partlyDispensed'],
  ['30 Tablet + 1 refill, 6000 dispensed: dispensed', order({ quantity: 3000, refills: 1, events: [dispensed(3000, '2026-12-21T08:00'), dispensed(3000, '2026-12-21T09:00')] }), 'dispensed'],
  [
    'the latest event by O2, not by the list\'s order (a pause listed first but later)',
    order({ events: [paused('2026-12-21T10:00'), declined('2026-12-21T09:00')] }),
    'paused',
  ],
  [
    'the latest event by recordedAt when at ties',
    order({ events: [paused('2026-12-21T09:00', { recordedAt: '2026-12-21T09:20' }), declined('2026-12-21T09:00', { recordedAt: '2026-12-21T09:10' })] }),
    'paused',
  ],
];

describe('orderStatus (S1)', () => {
  for (const [what, o, want] of s1Cases) test(what, () => assert.equal(orderStatus(o, TODAY, SETTINGS), want));
  test('the settings are read: with expiryDays 30, 31 days old is expired; with 120, 91 days old is awaiting', () => {
    assert.equal(orderStatus(order({ prescribedAt: '2026-11-20T10:00' }), TODAY, { expiryDays: 30 }), 'expired');
    assert.equal(orderStatus(order({ prescribedAt: '2026-11-21T10:00' }), TODAY, { expiryDays: 30 }), 'awaiting');
    assert.equal(orderStatus(order({ prescribedAt: D91 }), TODAY, { expiryDays: 120 }), 'awaiting');
  });
  test('today is read: an order of 2026-12-21 is expired on 2027-03-22 with 90, not on 2027-03-21', () => {
    assert.equal(orderStatus(order({ prescribedAt: '2026-12-21T08:00' }), '2027-03-21', SETTINGS), 'awaiting');
    assert.equal(orderStatus(order({ prescribedAt: '2026-12-21T08:00' }), '2027-03-22', SETTINGS), 'expired');
  });
  test('the fulfiller status is not read', () => {
    assert.equal(orderStatus(order({ fulfillerStatus: 'ON_HOLD' }), TODAY, SETTINGS), 'awaiting');
    assert.equal(orderStatus(order({ fulfillerStatus: 'DECLINED' }), TODAY, SETTINGS), 'awaiting');
    assert.equal(orderStatus(order({ fulfillerStatus: 'COMPLETED' }), TODAY, SETTINGS), 'awaiting');
    assert.equal(orderStatus(order({ fulfillerStatus: 'ON_HOLD', events: [declined()] }), TODAY, SETTINGS), 'declined');
  });
});

describe('ORDER_STATUS_RULES (S1a to S1g)', () => {
  test('exactly S1a to S1g, in that order, each with its status', () =>
    assert.deepEqual(
      ORDER_STATUS_RULES.map((r) => ({ rule: r.rule, status: r.status })),
      [
        { rule: 'S1a', status: 'dispensed' },
        { rule: 'S1b', status: 'stopped' },
        { rule: 'S1c', status: 'declined' },
        { rule: 'S1d', status: 'expired' },
        { rule: 'S1e', status: 'paused' },
        { rule: 'S1f', status: 'partlyDispensed' },
        { rule: 'S1g', status: 'awaiting' },
      ],
    ));
  test('each has a when(order, today, settings)', () => {
    for (const r of ORDER_STATUS_RULES) assert.equal(typeof r.when, 'function', r.rule);
  });
  const when = (rule: string, o: Order): boolean => {
    const r = ORDER_STATUS_RULES.find((x) => x.rule === rule);
    assert.ok(r, `no line ${rule}`);
    return r.when(o, TODAY, SETTINGS);
  };
  test("S1a: left 0, or the backend's status completed", () => {
    assert.equal(when('S1a', order({ events: [dispensed(2100)] })), true);
    assert.equal(when('S1a', order({ backendStatus: 'completed' })), true);
    assert.equal(when('S1a', order({ events: [dispensed(1000)] })), false);
  });
  test("S1b: the backend's status cancelled or entered-in-error", () => {
    assert.equal(when('S1b', order({ backendStatus: 'cancelled' })), true);
    assert.equal(when('S1b', order({ backendStatus: 'entered-in-error' })), true);
    assert.equal(when('S1b', order({ backendStatus: 'stopped' })), false);
    assert.equal(when('S1b', order({ backendStatus: 'active' })), false);
  });
  test('S1c: the latest event declined', () => {
    assert.equal(when('S1c', order({ events: [declined()] })), true);
    assert.equal(when('S1c', order({ events: [declined('2026-12-21T08:00'), paused('2026-12-21T09:00')] })), false);
    assert.equal(when('S1c', order()), false);
  });
  test('S1d: prescribed before sinceDate(today, expiryDays)', () => {
    assert.equal(when('S1d', order({ prescribedAt: D91 })), true);
    assert.equal(when('S1d', order({ prescribedAt: D90 })), false);
  });
  test('S1e: the latest event paused', () => {
    assert.equal(when('S1e', order({ events: [paused()] })), true);
    assert.equal(when('S1e', order({ events: [paused('2026-12-21T08:00'), dispensed(100, '2026-12-21T09:00')] })), false);
  });
  test('S1f: dispensed above 0', () => {
    assert.equal(when('S1f', order({ events: [dispensed(1)] })), true);
    assert.equal(when('S1f', order()), false);
  });
  test('S1g: otherwise', () => assert.equal(when('S1g', order()), true));
  test('orderStatus is the first line that applies', () => {
    for (const [what, o, want] of s1Cases) {
      const first = ORDER_STATUS_RULES.find((r) => r.when(o, TODAY, SETTINGS));
      assert.equal(first?.status, want, what);
    }
  });
});

describe('actionsFor (A1)', () => {
  const want: Record<OrderStatus, string[]> = {
    awaiting: ['dispense', 'pause', 'decline'],
    partlyDispensed: ['dispense', 'pause', 'decline'],
    paused: ['dispense', 'decline'],
    dispensed: [],
    declined: [],
    stopped: [],
    expired: [],
  };
  for (const s of ORDER_STATUSES) test(`${s}: ${want[s].join(', ') || 'none'}`, () => assert.deepEqual(actionsFor(s), want[s]));
});
