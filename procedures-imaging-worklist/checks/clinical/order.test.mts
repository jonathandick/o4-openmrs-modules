// The order of each tab, rules L1 to L4 of the spec, through what the spec's interface gives
// `src/clinical/order.ts`: sortForTab and dueAt. Pure: "now" is handed in. Not proven by planted
// faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { dueAt, ids, order_, sortForTab, specText, type Order } from './module.mts';

const now = '2026-12-18T10:30';

/** The ids in the tab's order, given the orders in this order and, again, reversed. */
function sorted(tab: Parameters<typeof sortForTab>[0], orders: Order[], at = now): string[] {
  const a = ids(sortForTab(tab, orders, at));
  const b = ids(sortForTab(tab, [...orders].reverse(), at));
  assert.deepEqual(b, a, 'the order does not depend on the order given');
  return a;
}

describe('The spec', () => {
  test('has rules L1 to L4', () => {
    for (const r of ['L1', 'L2', 'L3', 'L4']) assert.match(specText, new RegExp(`\\| ${r} \\|`), r);
  });
});

describe('dueAt (L1)', () => {
  test('a routine order is due when ordered', () => {
    assert.equal(dueAt(order_({ urgency: 'ROUTINE', orderedAt: '2026-12-17T08:00' })), '2026-12-17T08:00');
  });
  test('a stat order is due when ordered', () => {
    assert.equal(dueAt(order_({ urgency: 'STAT', orderedAt: '2026-12-18T09:10' })), '2026-12-18T09:10');
  });
  test('a scheduled order is due at 00:00 of its date, whenever it was ordered', () => {
    assert.equal(
      dueAt(order_({ urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-16T11:00', scheduledDate: '2026-12-22' })),
      '2026-12-22T00:00',
    );
  });
});

describe('Ordered (L1, L4)', () => {
  test('the starting list at load: MOCK-01 (stat), MOCK-02, MOCK-03 (routine, oldest first), MOCK-04 (scheduled, not yet due)', () => {
    const list = [
      order_({ id: 'MOCK-04', number: 4, urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-16T11:00', scheduledDate: '2026-12-22' }),
      order_({ id: 'MOCK-03', number: 3, urgency: 'ROUTINE', orderedAt: '2026-12-18T10:05' }),
      order_({ id: 'MOCK-02', number: 2, urgency: 'ROUTINE', orderedAt: '2026-12-17T08:00' }),
      order_({ id: 'MOCK-01', number: 1, urgency: 'STAT', orderedAt: '2026-12-18T09:10' }),
    ];
    assert.deepEqual(sorted('ordered', list), ['MOCK-01', 'MOCK-02', 'MOCK-03', 'MOCK-04']);
    // Scenario 6: on 22 Dec at 01:00 MOCK-04 is due (00:00 of 22 Dec), after the other two routine orders.
    assert.deepEqual(sorted('ordered', list, '2026-12-22T01:00'), ['MOCK-01', 'MOCK-02', 'MOCK-03', 'MOCK-04']);
  });

  test('every stat order first, oldest ordered first, even before an older routine order', () => {
    const r = order_({ id: 'r', urgency: 'ROUTINE', orderedAt: '2026-12-10T08:00' });
    const s1 = order_({ id: 's1', urgency: 'STAT', orderedAt: '2026-12-18T10:00' });
    const s2 = order_({ id: 's2', urgency: 'STAT', orderedAt: '2026-12-18T09:00' });
    assert.deepEqual(sorted('ordered', [r, s1, s2]), ['s2', 's1', 'r']);
  });

  test('routine and due scheduled orders together, by the time they became due', () => {
    // Scheduled for 18 Dec: due 00:00 of 18 Dec, after a routine order of 17 Dec 23:00 and before one of 18 Dec 00:30,
    // although it was ordered before both.
    const sch = order_({ id: 'sch', urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-01T08:00', scheduledDate: '2026-12-18' });
    const early = order_({ id: 'early', urgency: 'ROUTINE', orderedAt: '2026-12-17T23:00' });
    const late = order_({ id: 'late', urgency: 'ROUTINE', orderedAt: '2026-12-18T00:30' });
    assert.deepEqual(sorted('ordered', [late, sch, early]), ['early', 'sch', 'late']);
  });

  test('a scheduled order whose date has not come is last, even when ordered first', () => {
    const notYet = order_({ id: 'notYet', urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-11-01T08:00', scheduledDate: '2026-12-19' });
    const r = order_({ id: 'r', urgency: 'ROUTINE', orderedAt: '2026-12-18T10:29' });
    const s = order_({ id: 's', urgency: 'STAT', orderedAt: '2026-12-18T10:29' });
    assert.deepEqual(sorted('ordered', [notYet, r, s]), ['s', 'r', 'notYet']);
  });

  test('a scheduled order is due from 00:00 of its date: at 23:59 the day before it is last, at 00:00 it is among the routine', () => {
    const sch = order_({ id: 'sch', urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-01T08:00', scheduledDate: '2026-12-19' });
    const r = order_({ id: 'r', urgency: 'ROUTINE', orderedAt: '2026-12-18T23:30' });
    const later = order_({ id: 'later', urgency: 'ROUTINE', orderedAt: '2026-12-19T00:10' });
    assert.deepEqual(sorted('ordered', [sch, r], '2026-12-18T23:59'), ['r', 'sch']);
    assert.deepEqual(sorted('ordered', [sch, r, later], '2026-12-19T00:20'), ['r', 'sch', 'later']);
  });

  test('scheduled orders not yet due: by scheduled date, then by ordered time', () => {
    const a = order_({ id: 'a', urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-17T09:00', scheduledDate: '2026-12-21' });
    const b = order_({ id: 'b', urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-10T09:00', scheduledDate: '2026-12-23' });
    const c = order_({ id: 'c', urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-15T09:00', scheduledDate: '2026-12-21' });
    assert.deepEqual(sorted('ordered', [a, b, c]), ['c', 'a', 'b']);
  });

  test('L4: ties keep the order number, smallest first', () => {
    const t = '2026-12-18T08:00';
    const s7 = order_({ id: 's7', number: 7, urgency: 'STAT', orderedAt: t });
    const s3 = order_({ id: 's3', number: 3, urgency: 'STAT', orderedAt: t });
    const r9 = order_({ id: 'r9', number: 9, urgency: 'ROUTINE', orderedAt: '2026-12-18T00:00' });
    const d2 = order_({ id: 'd2', number: 2, urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-01T00:00', scheduledDate: '2026-12-18' });
    const n8 = order_({ id: 'n8', number: 8, urgency: 'ON_SCHEDULED_DATE', orderedAt: t, scheduledDate: '2026-12-20' });
    const n5 = order_({ id: 'n5', number: 5, urgency: 'ON_SCHEDULED_DATE', orderedAt: t, scheduledDate: '2026-12-20' });
    assert.deepEqual(sorted('ordered', [s7, s3, r9, d2, n8, n5]), ['s3', 's7', 'd2', 'r9', 'n5', 'n8']);
  });
});

describe('In progress (L2, L4)', () => {
  test('the starting list after scenario 7: MOCK-05 (stat), MOCK-06, MOCK-03 (oldest started first)', () => {
    const list = [
      order_({ id: 'MOCK-03', number: 3, urgency: 'ROUTINE', orderedAt: '2026-12-18T10:05', startedAt: '2026-12-18T10:30' }),
      order_({ id: 'MOCK-06', number: 6, urgency: 'ROUTINE', orderedAt: '2026-12-17T16:30', startedAt: '2026-12-18T09:00' }),
      order_({ id: 'MOCK-05', number: 5, urgency: 'STAT', orderedAt: '2026-12-18T10:12', startedAt: '2026-12-18T10:20' }),
    ];
    assert.deepEqual(sorted('inProgress', list), ['MOCK-05', 'MOCK-06', 'MOCK-03']);
  });

  test('stat first, even started later; within each, by start, oldest first; not by the time ordered', () => {
    const s1 = order_({ id: 's1', urgency: 'STAT', orderedAt: '2026-12-18T07:00', startedAt: '2026-12-18T10:10' });
    const s2 = order_({ id: 's2', urgency: 'STAT', orderedAt: '2026-12-18T09:00', startedAt: '2026-12-18T09:30' });
    const r1 = order_({ id: 'r1', urgency: 'ROUTINE', orderedAt: '2026-12-17T07:00', startedAt: '2026-12-18T08:00' });
    const r2 = order_({ id: 'r2', urgency: 'ROUTINE', orderedAt: '2026-12-16T07:00', startedAt: '2026-12-18T08:30' });
    const sch = order_({ id: 'sch', urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-01T07:00', scheduledDate: '2026-12-18', startedAt: '2026-12-18T08:15' });
    assert.deepEqual(sorted('inProgress', [r2, s1, r1, sch, s2]), ['s2', 's1', 'r1', 'sch', 'r2']);
  });

  test('L4: the same start, by order number', () => {
    const a = order_({ id: 'a', number: 12, startedAt: '2026-12-18T09:00' });
    const b = order_({ id: 'b', number: 11, startedAt: '2026-12-18T09:00' });
    assert.deepEqual(sorted('inProgress', [a, b]), ['b', 'a']);
  });
});

describe('Done and Not done (L3, L4)', () => {
  test('Done: newest done first, whatever the urgency or start', () => {
    const a = order_({ id: 'a', urgency: 'STAT', startedAt: '2026-12-16T14:20', doneAt: '2026-12-16T14:45' });
    const b = order_({ id: 'b', startedAt: '2026-12-17T15:10', doneAt: '2026-12-17T15:40' });
    const c = order_({ id: 'c', startedAt: '2026-12-18T09:00', doneAt: '2026-12-18T10:30' });
    assert.deepEqual(sorted('done', [a, b, c]), ['c', 'b', 'a']);
  });

  test('Not done: newest first, by the time marked', () => {
    const a = order_({ id: 'a', urgency: 'STAT', notDoneAt: '2026-12-17T21:30' });
    const b = order_({ id: 'b', notDoneAt: '2026-12-18T10:30' });
    const c = order_({ id: 'c', startedAt: '2026-12-18T09:00', notDoneAt: '2026-12-18T10:00' });
    assert.deepEqual(sorted('notDone', [a, b, c]), ['b', 'c', 'a']);
  });

  test('L4: the same time, by order number, smallest first', () => {
    const a = order_({ id: 'a', number: 9, doneAt: '2026-12-18T10:00', notDoneAt: null });
    const b = order_({ id: 'b', number: 4, doneAt: '2026-12-18T10:00' });
    assert.deepEqual(sorted('done', [a, b]), ['b', 'a']);
    const c = order_({ id: 'c', number: 9, notDoneAt: '2026-12-18T10:00' });
    const d = order_({ id: 'd', number: 4, notDoneAt: '2026-12-18T10:00' });
    assert.deepEqual(sorted('notDone', [c, d]), ['d', 'c']);
  });
});

describe('sortForTab', () => {
  test('gives back every order handed in, once', () => {
    const list = [order_(), order_({ urgency: 'STAT' }), order_({ urgency: 'ON_SCHEDULED_DATE', scheduledDate: '2026-12-25' })];
    assert.deepEqual([...ids(sortForTab('ordered', list, now))].sort(), [...ids(list)].sort());
  });
});
