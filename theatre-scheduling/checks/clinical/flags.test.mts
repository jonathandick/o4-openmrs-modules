// Rules F1 to F3 of the spec through `src/clinical/flags.ts`: bookingFlag, on the made-up starting
// list at load (Mon 21 Dec 2026, 10:30) and on its edges (scenario 5's pure half, scenario 26's
// setting). Pure: "now" is handed in. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { D, LOAD, addDays, booking, flagFns, plus, seed, seeded, type Booking } from './module.mts';

const { bookingFlag } = await flagFns();
const flag = (b: Booking, now = LOAD, lateStartMinutes = 30) => {
  const f = bookingFlag(b, { now, lateStartMinutes });
  return { flag: f.flag, minutes: f.minutes };
};
const none = { flag: null, minutes: null };

describe('the starting list at load (scenario 5)', () => {
  test('TB-02 over by 5, TB-06 late by 90, TB-12 left open, every other none', () => {
    const got = Object.fromEntries(seed().map((b) => [b.id, flag(b)]));
    assert.deepEqual(got, {
      'TB-01': none,
      'TB-02': { flag: 'over', minutes: 5 },
      'TB-03': none,
      'TB-04': none,
      'TB-05': none,
      'TB-06': { flag: 'late', minutes: 90 },
      'TB-07': none,
      'TB-08': none,
      'TB-09': none,
      'TB-10': none,
      'TB-11': none,
      'TB-12': { flag: 'open', minutes: null },
    });
  });
  test('scenario 26: lateStartMinutes 120: TB-06 none; TB-02 still over', () => {
    assert.deepEqual(flag(seeded('TB-06'), LOAD, 120), none);
    assert.deepEqual(flag(seeded('TB-02'), LOAD, 120), { flag: 'over', minutes: 5 });
  });
});

describe('F1: late, when Booked, dated today, and now − start > lateStartMinutes', () => {
  const b = booking({ id: 'TB-30', date: D, start: '10:00' });
  test('exactly 30 minutes after the start: not late', () => assert.deepEqual(flag(b, '2026-12-21T10:30'), none));
  test('31 minutes after: late by 31', () => assert.deepEqual(flag(b, '2026-12-21T10:31'), { flag: 'late', minutes: 31 }));
  test('before the start: none', () => assert.deepEqual(flag(b, '2026-12-21T09:00'), none));
  test('at the start: none', () => assert.deepEqual(flag(b, '2026-12-21T10:00'), none));
  test('long after its slot ended, the same day: late by the minutes since the start', () => assert.deepEqual(flag(b, '2026-12-21T23:59'), { flag: 'late', minutes: 839 }));
  test('the setting is read: with 60, 60 minutes after is not late, 61 is', () => {
    assert.deepEqual(flag(b, '2026-12-21T11:00', 60), none);
    assert.deepEqual(flag(b, '2026-12-21T11:01', 60), { flag: 'late', minutes: 61 });
  });
  test('a booking dated tomorrow: none', () => assert.deepEqual(flag(booking({ id: 'TB-30', date: addDays(D, 1), start: '08:00' })), none));
  test('In theatre, Done, Postponed, Cancelled long after the start: not late', () => {
    for (const status of ['done', 'postponed', 'cancelled'] as const) assert.deepEqual(flag({ ...b, status }, '2026-12-21T12:00'), none, status);
    assert.deepEqual(flag({ ...b, status: 'inTheatre', inAt: '2026-12-21T11:30' }, '2026-12-21T12:00'), none);
  });
});

describe('F2: over, when In theatre and now − (in + duration) > 0', () => {
  const tb02 = seeded('TB-02'); // in at 09:25, 60 minutes
  test('exactly at in + duration (10:25): not over', () => assert.deepEqual(flag(tb02, '2026-12-21T10:25'), none));
  test('one minute later (10:26): over by 1', () => assert.deepEqual(flag(tb02, '2026-12-21T10:26'), { flag: 'over', minutes: 1 }));
  test('counted from the time in, not the slot start: at 10:30 (the slot end) over by 5', () => assert.deepEqual(flag(tb02, LOAD), { flag: 'over', minutes: 5 }));
  test('in after the slot start: TB-03 (11:00, 120) in at 11:20, at 13:15 not over, at 13:21 over by 1', () => {
    const b = { ...seeded('TB-03'), status: 'inTheatre' as const, inAt: '2026-12-21T11:20', inBy: 'Made-up Nurse' };
    assert.deepEqual(flag(b, '2026-12-21T13:15'), none);
    assert.deepEqual(flag(b, '2026-12-21T13:21'), { flag: 'over', minutes: 1 });
  });
  test('scenario 9: TB-03 in at 10:30: not over at 10:30', () => {
    assert.deepEqual(flag({ ...seeded('TB-03'), status: 'inTheatre', inAt: LOAD }, LOAD), none);
  });
  test('across midnight: in at 23:30 the day before for 60, now 00:45: over by 15', () => {
    const b = booking({ id: 'TB-30', date: addDays(D, -1), start: '23:30', status: 'inTheatre', inAt: '2026-12-20T23:30' });
    assert.deepEqual(flag(b, '2026-12-21T00:45'), { flag: 'over', minutes: 15 });
  });
  test('a case in theatre from an earlier day is over, not left open (F3 is for Booked)', () => {
    const b = booking({ id: 'TB-30', date: addDays(D, -1), start: '14:00', status: 'inTheatre', inAt: '2026-12-20T14:00' });
    assert.deepEqual(flag(b, LOAD), { flag: 'over', minutes: 1170 });
  });
  test('Done (TB-01), past in + duration: not over', () => assert.deepEqual(flag(seeded('TB-01'), plus(LOAD, 600)), none));
  test('the late setting does not move it', () => assert.deepEqual(flag(tb02, '2026-12-21T10:26', 120), { flag: 'over', minutes: 1 }));
});

describe('F3: left open, when Booked and dated before today', () => {
  test('dated yesterday: open, no minutes', () => assert.deepEqual(flag(booking({ id: 'TB-30', date: addDays(D, -1), start: '14:00' })), { flag: 'open', minutes: null }));
  test('dated yesterday at 23:59: open at 00:00 today', () => assert.deepEqual(flag(booking({ id: 'TB-30', date: addDays(D, -1), start: '23:59' }), '2026-12-21T00:00'), { flag: 'open', minutes: null }));
  test('dated today, at its start: not open', () => assert.deepEqual(flag(booking({ id: 'TB-30', date: D, start: '10:30' })), none));
  test('dated tomorrow: not open', () => assert.deepEqual(flag(booking({ id: 'TB-30', date: addDays(D, 1), start: '08:00' })), none));
  test('dated last year: open', () => assert.deepEqual(flag(booking({ id: 'TB-30', date: '2025-12-31', start: '08:00' })), { flag: 'open', minutes: null }));
  test('Postponed or Cancelled from an earlier day: none', () => {
    for (const status of ['postponed', 'cancelled', 'done'] as const) assert.deepEqual(flag(booking({ id: 'TB-30', date: addDays(D, -3), status })), none, status);
  });
});
