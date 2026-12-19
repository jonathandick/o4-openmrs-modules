// Rules L1, U1, U2 and L2 of the spec through `src/clinical/list.ts`: dayList, openEarlier and
// patientList, on the made-up starting list at load (Mon 21 Dec 2026, 10:30) and on made-up
// bookings for the edges (scenarios 3, 4, 6, 7, 12, 13 and 23 as they bear on the lists). Pure.
// Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { D, ELECTIVE_DAYS, THEATRES, addDays, booking, ids, listFns, seed, type Booking, type Patient, type TheatreDay } from './module.mts';

const { dayList, openEarlier, patientList } = await listFns();
const day = (bs: Booking[], date: string, theatres = THEATRES, electiveDays = ELECTIVE_DAYS) =>
  dayList(bs, date, { theatres, electiveDays }).map((t: TheatreDay) => ({
    theatreId: t.theatreId,
    ids: ids(t.bookings),
    cases: t.cases,
    bookedMinutes: t.bookedMinutes,
    hoursMinutes: t.hoursMinutes,
    percent: t.percent,
    closed: t.closed,
  }));
const row = (theatreId: string, bookingIds: string[], cases: number, bookedMinutes: number, hoursMinutes: number, percent: number | null, closed = false) => ({
  theatreId,
  ids: bookingIds,
  cases,
  bookedMinutes,
  hoursMinutes,
  percent,
  closed,
});
const without = (id: string) => seed().filter((b) => b.id !== id);
const changed = (id: string, x: Partial<Booking>) => seed().map((b) => (b.id === id ? { ...b, ...x } : b));

describe('dayList (L1, U1)', () => {
  test('scenarios 3 and 4: 21 Dec 2026, every status listed, by start; Theatre 1 4 cases 360 of 540 (67), Theatre 2 2 cases 45 (8), Minor theatre 1 case 30 of 300 (10)', () => {
    assert.deepEqual(day(seed(), D), [
      row('T1', ['TB-01', 'TB-02', 'TB-03', 'TB-04'], 4, 360, 540, 67),
      row('T2', ['TB-05', 'TB-06', 'TB-07', 'TB-08'], 2, 45, 540, 8),
      row('MT', ['TB-09'], 1, 30, 300, 10),
    ]);
  });
  test('the list given in another order: the same', () => assert.deepEqual(day([...seed()].reverse(), D), day(seed(), D)));
  test('scenario 7: 22 Dec 2026: TB-10 and TB-11 in Theatre 1 (150 of 540, 28), the others empty', () => {
    assert.deepEqual(day(seed(), addDays(D, 1)), [row('T1', ['TB-10', 'TB-11'], 2, 150, 540, 28), row('T2', [], 0, 0, 540, 0), row('MT', [], 0, 0, 300, 0)]);
  });
  test('scenario 6: 18 Dec 2026: TB-12 in Theatre 2 (60 of 540, 11)', () => {
    assert.deepEqual(day(seed(), addDays(D, -3)), [row('T1', [], 0, 0, 540, 0), row('T2', ['TB-12'], 1, 60, 540, 11), row('MT', [], 0, 0, 300, 0)]);
  });
  test('scenario 7: Saturday 26 Dec: every theatre closed, no percent', () => {
    assert.deepEqual(day(seed(), '2026-12-26'), [row('T1', [], 0, 0, 540, null, true), row('T2', [], 0, 0, 540, null, true), row('MT', [], 0, 0, 300, null, true)]);
  });
  test('a closed day still counts cases and booked minutes (an emergency 16:30 to 17:30 on Saturday: 1 case, 30)', () => {
    const e = booking({ id: 'TB-30', date: '2026-12-26', theatreId: 'T1', start: '16:30', priority: 'emergency' });
    assert.deepEqual(day([...seed(), e], '2026-12-26')[0], row('T1', ['TB-30'], 1, 30, 540, null, true));
  });
  test('electiveDays is read: Saturday open with [1..6], Monday closed with [2..6]', () => {
    assert.deepEqual(day(seed(), '2026-12-26', THEATRES, [1, 2, 3, 4, 5, 6]).map((t) => [t.closed, t.percent]), [[false, 0], [false, 0], [false, 0]]);
    assert.deepEqual(day(seed(), D, THEATRES, [2, 3, 4, 5, 6]).map((t) => [t.theatreId, t.cases, t.bookedMinutes, t.percent, t.closed]), [
      ['T1', 4, 360, null, true],
      ['T2', 2, 45, null, true],
      ['MT', 1, 30, null, true],
    ]);
  });
  test("theatres in the settings' order; a theatre not in the settings is left out", () => {
    const stray = booking({ id: 'TB-30', theatreId: 'T9', start: '09:00' });
    assert.deepEqual(day([...seed(), stray], D, [THEATRES[2]!, THEATRES[0]!]).map((t) => [t.theatreId, t.ids]), [
      ['MT', ['TB-09']],
      ['T1', ['TB-01', 'TB-02', 'TB-03', 'TB-04']],
    ]);
  });
  test('ties by start: by booking number', () => {
    const bs = [booking({ id: 'TB-31', date: '2026-12-23', start: '08:00' }), booking({ id: 'TB-24', date: '2026-12-23', start: '08:00' }), booking({ id: 'TB-40', date: '2026-12-23', start: '07:00' })];
    assert.deepEqual(day(bs, '2026-12-23')[0]?.ids, ['TB-40', 'TB-24', 'TB-31']);
  });
  test('a booking ending the next day is listed on its own day only', () => {
    const e = booking({ id: 'TB-30', date: '2026-12-22', theatreId: 'T2', start: '23:30', priority: 'emergency' });
    assert.deepEqual(day([...seed(), e], '2026-12-22')[1], row('T2', ['TB-30'], 1, 0, 540, 0));
    assert.deepEqual(day([...seed(), e], '2026-12-23')[1], row('T2', [], 0, 0, 540, 0));
  });
  test('scenario 12: TB-06 postponed: Theatre 2 1 case, 0 minutes within hours, 0 %', () => {
    assert.deepEqual(day(changed('TB-06', { status: 'postponed' }), D)[1], row('T2', ['TB-05', 'TB-06', 'TB-07', 'TB-08'], 1, 0, 540, 0));
  });
  test('scenario 13: TB-09 cancelled: Minor theatre 0 cases, 0 %', () => {
    assert.deepEqual(day(changed('TB-09', { status: 'cancelled' }), D)[2], row('MT', ['TB-09'], 0, 0, 300, 0));
  });
  test('scenario 11: TB-02 done: Theatre 1 still 4 cases, 360', () => {
    assert.deepEqual(day(changed('TB-02', { status: 'done', outAt: '2026-12-21T10:30' }), D)[0], row('T1', ['TB-01', 'TB-02', 'TB-03', 'TB-04'], 4, 360, 540, 67));
  });
  test('scenario 9: TB-03 in theatre: still its planned minutes', () => {
    assert.deepEqual(day(changed('TB-03', { status: 'inTheatre', inAt: '2026-12-21T10:30' }), D)[0], row('T1', ['TB-01', 'TB-02', 'TB-03', 'TB-04'], 4, 360, 540, 67));
  });
  test('an In theatre booking past its slot counts its slot, not the time since (TB-02 is 60)', () => {
    assert.deepEqual(day(without('TB-01'), D)[0], row('T1', ['TB-02', 'TB-03', 'TB-04'], 3, 270, 540, 50));
  });
  describe("U1: booked minutes are the slot's minutes within the theatre's hours", () => {
    const one = (start: string, durationMinutes: number, theatreId = 'MT') =>
      day([booking({ id: 'TB-30', date: '2026-12-23', theatreId, start, durationMinutes, priority: 'emergency' })], '2026-12-23').find((t) => t.theatreId === theatreId)?.bookedMinutes;
    test('across the opening: 07:30 for 60 adds 30', () => assert.equal(one('07:30', 60), 30));
    test('across the closing: 12:30 for 60 in Minor theatre adds 30', () => assert.equal(one('12:30', 60), 30));
    test('over the whole day: 07:00 for 420 in Minor theatre adds 300', () => assert.equal(one('07:00', 420), 300));
    test('before the opening: 06:40 for 50 adds 0', () => assert.equal(one('06:40', 50), 0));
    test('touching the opening: 07:00 for 60 adds 0', () => assert.equal(one('07:00', 60), 0));
    test('after the closing: 13:00 for 60 in Minor theatre adds 0', () => assert.equal(one('13:00', 60), 0));
    test('into the next day: 16:30 for 120 in Theatre 1 adds 30', () => assert.equal(one('16:30', 120, 'T1'), 30));
  });
  describe('U1: percent rounded half up', () => {
    // A theatre open 200 minutes, so that 1, 3, 5 and 7 minutes are 0.5, 1.5, 2.5 and 3.5 %.
    const short = [{ id: 'T1', name: 'Theatre 1', opens: '08:00', closes: '11:20' }];
    const pct = (minutes: number) => day([booking({ id: 'TB-30', date: '2026-12-23', start: '08:00', durationMinutes: minutes })], '2026-12-23', short)[0];
    for (const [m, p] of [
      [1, 1],
      [3, 2],
      [5, 3],
      [7, 4],
      [4, 2],
      [200, 100],
    ] as const) {
      test(`${String(m)} of 200: ${String(p)}`, () => {
        assert.equal(pct(m)?.hoursMinutes, 200);
        assert.equal(pct(m)?.percent, p);
      });
    }
  });
});

describe('openEarlier (U2)', () => {
  test('scenario 6: at load, TB-12 alone: 1, 18 Dec 2026', () => assert.deepEqual({ ...openEarlier(seed(), D) }, { count: 1, dates: ['2026-12-18'] }));
  test('scenario 6: after TB-12 is cancelled: none', () => assert.deepEqual({ ...openEarlier(changed('TB-12', { status: 'cancelled' }), D) }, { count: 0, dates: [] }));
  test('count of bookings, their distinct dates oldest first; Booked only, before today only', () => {
    const bs = [
      ...seed(),
      booking({ id: 'TB-30', date: '2026-12-18', theatreId: 'T1', start: '09:00' }),
      booking({ id: 'TB-31', date: '2026-12-11', theatreId: 'T1', start: '09:00' }),
      booking({ id: 'TB-32', date: '2026-12-20', theatreId: 'T1', start: '09:00', status: 'inTheatre', inAt: '2026-12-20T09:00' }),
      booking({ id: 'TB-33', date: '2026-12-19', theatreId: 'T1', start: '09:00', status: 'postponed' }),
      booking({ id: 'TB-34', date: '2026-12-17', theatreId: 'T1', start: '09:00', status: 'done' }),
      booking({ id: 'TB-35', date: '2026-12-16', theatreId: 'T1', start: '09:00', status: 'cancelled' }),
    ];
    assert.deepEqual({ ...openEarlier(bs, D) }, { count: 3, dates: ['2026-12-11', '2026-12-18'] });
  });
  test('"today" is handed in: on 22 Dec, the Booked of 21 Dec count too (TB-03, TB-04, TB-06, TB-09, TB-12)', () => {
    assert.deepEqual({ ...openEarlier(seed(), addDays(D, 1)) }, { count: 5, dates: ['2026-12-18', '2026-12-21'] });
  });
});

describe('patientList (L2)', () => {
  const p: Patient = { key: 'made-up-uuid-3', uuid: 'made-up-uuid-3', name: 'Madeup Theatrecheck', identifier: '10000Y', sex: 'F', age: 36 };
  const mine = (x: Parameters<typeof booking>[0]) => booking({ ...x, patient: p });
  const bs = [
    ...seed(),
    mine({ id: 'TB-22', date: addDays(D, 2), start: '08:00' }),
    mine({ id: 'TB-20', date: addDays(D, -2), start: '08:00' }),
    mine({ id: 'TB-15', date: addDays(D, -5), start: '10:00', status: 'done' }),
    mine({ id: 'TB-23', date: addDays(D, 1), start: '08:00', status: 'postponed', rebookedAs: 'TB-30' }),
    mine({ id: 'TB-19', date: addDays(D, 2), start: '08:00', theatreId: 'T2' }),
    mine({ id: 'TB-21', date: D, start: '09:00', status: 'inTheatre', inAt: '2026-12-21T09:00' }),
    mine({ id: 'TB-16', date: addDays(D, -5), start: '10:00', theatreId: 'T2', status: 'cancelled' }),
    mine({ id: 'TB-30', date: addDays(D, 3), start: '08:00', status: 'cancelled', rebookedFrom: 'TB-23' }),
  ];
  test('open: Booked and In theatre, oldest first (an earlier day left open first), ties by number; closed: Done, Postponed, Cancelled, newest first, ties by number the same way', () => {
    const l = patientList(bs, p.key);
    assert.deepEqual({ open: ids(l.open), closed: ids(l.closed) }, { open: ['TB-20', 'TB-21', 'TB-19', 'TB-22'], closed: ['TB-30', 'TB-23', 'TB-16', 'TB-15'] });
  });
  test('the list given in another order: the same', () => {
    const l = patientList([...bs].reverse(), p.key);
    assert.deepEqual({ open: ids(l.open), closed: ids(l.closed) }, { open: ['TB-20', 'TB-21', 'TB-19', 'TB-22'], closed: ['TB-30', 'TB-23', 'TB-16', 'TB-15'] });
  });
  test('a made-up patient of the starting list, by identifier as key: MOCK-2007 has TB-07 closed', () => {
    const l = patientList(seed(), 'MOCK-2007');
    assert.deepEqual({ open: ids(l.open), closed: ids(l.closed) }, { open: [], closed: ['TB-07'] });
  });
  test('no booking: both empty', () => {
    const l = patientList(seed(), 'made-up-uuid-none');
    assert.deepEqual({ open: ids(l.open), closed: ids(l.closed) }, { open: [], closed: [] });
  });
  test('scenario 23: TB-13 (23 Dec), TB-14 postponed (22 Dec) rebooked as TB-15 (24 Dec): open TB-13, TB-15; closed TB-14', () => {
    const s = [
      ...seed(),
      mine({ id: 'TB-13', date: '2026-12-23', start: '08:00' }),
      mine({ id: 'TB-14', date: '2026-12-22', theatreId: 'T2', start: '11:00', status: 'postponed', rebookedAs: 'TB-15' }),
      mine({ id: 'TB-15', date: '2026-12-24', theatreId: 'T2', start: '08:00', rebookedFrom: 'TB-14' }),
    ];
    const l = patientList(s, p.key);
    assert.deepEqual({ open: ids(l.open), closed: ids(l.closed) }, { open: ['TB-13', 'TB-15'], closed: ['TB-14'] });
  });
});
