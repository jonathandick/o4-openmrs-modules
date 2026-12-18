// Waiting, rules W1 to W4 of the spec (with the edges of scenarios 5 and 6), through what the
// spec's interface gives `src/clinical/waiting.ts`: waiting. Pure: "now" is handed in. Not proven
// by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DAY, defaults, H, minus, order_, plus, specText, waiting, type Order, type Waiting } from './module.mts';

const now = '2026-12-18T10:30';
const w = (o: Order, at = now, s: Partial<typeof defaults> = {}): Waiting => waiting(o, { now: at, ...defaults, ...s });
const stat = (minutesAgo: number, at = now): Order => order_({ urgency: 'STAT', orderedAt: minus(at, minutesAgo) });
const routine = (minutesAgo: number, at = now): Order => order_({ urgency: 'ROUTINE', orderedAt: minus(at, minutesAgo) });

describe('The spec', () => {
  test('has rules W1 to W4 and the defaults 60 and 24', () => {
    for (const r of ['W1', 'W2', 'W3', 'W4']) assert.match(specText, new RegExp(`\\| ${r} \\|`), r);
    assert.match(specText, /`statWaitMinutes` \| W2, C3 \| `60`/);
    assert.match(specText, /`routineWaitHours` \| W3, C3 \| `24`/);
  });
});

describe('W1: whole minutes since the order became due', () => {
  test('the starting list at load (scenario 4): MOCK-01 80, MOCK-02 1590, MOCK-03 25', () => {
    assert.deepEqual(w(order_({ urgency: 'STAT', orderedAt: '2026-12-18T09:10' })), { notYetDue: false, minutes: 80, over: 'stat' });
    assert.deepEqual(w(order_({ urgency: 'ROUTINE', orderedAt: '2026-12-17T08:00' })), { notYetDue: false, minutes: 1590, over: 'routine' });
    assert.deepEqual(w(order_({ urgency: 'ROUTINE', orderedAt: '2026-12-18T10:05' })), { notYetDue: false, minutes: 25, over: null });
  });

  test('ordered this minute: 0', () => {
    assert.deepEqual(w(routine(0)), { notYetDue: false, minutes: 0, over: null });
    assert.deepEqual(w(stat(0)), { notYetDue: false, minutes: 0, over: null });
  });

  test('across midnight and a month end', () => {
    const o = order_({ orderedAt: '2026-11-30T23:50' });
    assert.equal((w(o, '2026-12-01T00:15') as { minutes: number }).minutes, 25);
  });

  test('a scheduled order once due counts from 00:00 of its date, not from when it was ordered', () => {
    const o = order_({ urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-16T11:00', scheduledDate: '2026-12-22' });
    assert.deepEqual(w(o, '2026-12-22T01:00'), { notYetDue: false, minutes: 60, over: null });
  });
});

describe('W2: a stat order over statWaitMinutes', () => {
  test('exactly 60 minutes is not over; 61 is (scenario 5)', () => {
    assert.deepEqual(w(stat(60)), { notYetDue: false, minutes: 60, over: null });
    assert.deepEqual(w(stat(61)), { notYetDue: false, minutes: 61, over: 'stat' });
  });

  test('59 minutes is not over', () => assert.deepEqual(w(stat(59)), { notYetDue: false, minutes: 59, over: null }));

  test('a stat order over 60 minutes is "stat", not "routine", even after a day', () => {
    assert.deepEqual(w(stat(DAY + 30)), { notYetDue: false, minutes: DAY + 30, over: 'stat' });
  });

  test('the setting is read: with 90, 80 minutes is not over (scenario 5), 90 is not, 91 is', () => {
    assert.equal((w(stat(80), now, { statWaitMinutes: 90 }) as { over: unknown }).over, null);
    assert.equal((w(stat(90), now, { statWaitMinutes: 90 }) as { over: unknown }).over, null);
    assert.equal((w(stat(91), now, { statWaitMinutes: 90 }) as { over: unknown }).over, 'stat');
  });

  test('a smaller setting: with 30, 31 minutes is over', () => {
    assert.equal((w(stat(31), now, { statWaitMinutes: 30 }) as { over: unknown }).over, 'stat');
  });

  test('routineWaitHours does not touch a stat order', () => {
    assert.equal((w(stat(61), now, { routineWaitHours: 1000 }) as { over: unknown }).over, 'stat');
    assert.equal((w(stat(30), now, { routineWaitHours: 0 }) as { over: unknown }).over, null);
  });
});

describe('W3: a routine order, or a scheduled one once due, over routineWaitHours', () => {
  test('exactly 24 h is not over; 24 h 1 min is (scenario 5)', () => {
    assert.deepEqual(w(routine(DAY)), { notYetDue: false, minutes: DAY, over: null });
    assert.deepEqual(w(routine(DAY + 1)), { notYetDue: false, minutes: DAY + 1, over: 'routine' });
  });

  test('a routine order is not flagged at the stat threshold', () => {
    assert.equal((w(routine(61)) as { over: unknown }).over, null);
    assert.equal((w(routine(5 * H)) as { over: unknown }).over, null);
  });

  test('a scheduled order once due: 24 h after 00:00 of its date is not over, 1 min later it is', () => {
    const o = order_({ urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-01T09:00', scheduledDate: '2026-12-17' });
    assert.deepEqual(w(o, '2026-12-18T00:00'), { notYetDue: false, minutes: DAY, over: null });
    assert.deepEqual(w(o, '2026-12-18T00:01'), { notYetDue: false, minutes: DAY + 1, over: 'routine' });
  });

  test('the setting is read: with 48 h, 30 h is not over, 48 h 1 min is', () => {
    assert.equal((w(routine(30 * H), now, { routineWaitHours: 48 }) as { over: unknown }).over, null);
    assert.equal((w(routine(48 * H + 1), now, { routineWaitHours: 48 }) as { over: unknown }).over, 'routine');
  });

  test('statWaitMinutes does not touch a routine order', () => {
    assert.equal((w(routine(DAY + 1), now, { statWaitMinutes: 100_000 }) as { over: unknown }).over, 'routine');
  });
});

describe('W4: a scheduled order before 00:00 of its date', () => {
  test('MOCK-04 at load: not yet due, no waiting time', () => {
    const o = order_({ urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-16T11:00', scheduledDate: '2026-12-22' });
    assert.deepEqual(w(o), { notYetDue: true });
  });

  test('one minute before 00:00 of its date: not yet due; at 00:00: due, 0 minutes', () => {
    const o = order_({ urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-01T09:00', scheduledDate: '2026-12-22' });
    assert.deepEqual(w(o, '2026-12-21T23:59'), { notYetDue: true });
    assert.deepEqual(w(o, '2026-12-22T00:00'), { notYetDue: false, minutes: 0, over: null });
  });

  test('never over, however long ago it was ordered', () => {
    const o = order_({ urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-01-01T09:00', scheduledDate: '2026-12-30' });
    assert.deepEqual(w(o, now, { statWaitMinutes: 1, routineWaitHours: 1 }), { notYetDue: true });
  });

  test('scenario 6: from load to 22 Dec 2026, 01:00, MOCK-04 waits 60 minutes, not flagged', () => {
    const o = order_({ urgency: 'ON_SCHEDULED_DATE', orderedAt: '2026-12-16T11:00', scheduledDate: '2026-12-22' });
    const at = plus('2026-12-22T00:00', 60);
    assert.deepEqual(w(o, at), { notYetDue: false, minutes: 60, over: null });
  });
});
