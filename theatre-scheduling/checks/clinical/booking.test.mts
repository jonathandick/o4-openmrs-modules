// Rules T1 and B1 to B7 of the spec through `src/clinical/booking.ts`: slotOf, occupiedUntil and
// bookingRefusals, on the made-up starting list at load (Mon 21 Dec 2026, 10:30) unless a test
// says otherwise; the edges of scenarios 17 to 21. Pure: "now" is handed in. Not proven by
// planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { D, LOAD, booking, bookingFns, cand, ctx, plain, r, seed, seeded, type Booking, type BookingContext, type Candidate } from './module.mts';

const { slotOf, occupiedUntil, bookingRefusals } = await bookingFns();
const refusals = (c: Partial<Candidate>, x: Partial<BookingContext> = {}) => plain(bookingRefusals(cand(c), ctx(x)));
const accepted = (c: Partial<Candidate>, x: Partial<BookingContext> = {}) => assert.deepEqual(refusals(c, x), []);

const tomorrow = '2026-12-22';
const saturday = '2026-12-26';

describe('slotOf (T1)', () => {
  test('TB-01: 08:00 to 09:30 on its day', () => assert.deepEqual({ ...slotOf(seeded('TB-01')) }, { start: '2026-12-21T08:00', end: '2026-12-21T09:30' }));
  test('TB-05: 06:40 to 07:30', () => assert.deepEqual({ ...slotOf(seeded('TB-05')) }, { start: '2026-12-21T06:40', end: '2026-12-21T07:30' }));
  test('an end on the next day', () =>
    assert.deepEqual({ ...slotOf(booking({ id: 'TB-30', date: tomorrow, start: '23:30', durationMinutes: 60 })) }, { start: '2026-12-22T23:30', end: '2026-12-23T00:30' }));
  test('12 hours from 00:00', () => assert.deepEqual({ ...slotOf(booking({ id: 'TB-30', date: tomorrow, start: '00:00', durationMinutes: 720 })) }, { start: '2026-12-22T00:00', end: '2026-12-22T12:00' }));
});

describe('occupiedUntil (B6)', () => {
  test('Booked: its slot end', () => assert.equal(occupiedUntil(seeded('TB-03'), '2026-12-21T12:30'), '2026-12-21T13:00'));
  test('Booked, past its end: still its slot end', () => assert.equal(occupiedUntil(seeded('TB-06'), LOAD), '2026-12-21T09:45'));
  test('Done: its slot end', () => assert.equal(occupiedUntil(seeded('TB-01'), LOAD), '2026-12-21T09:30'));
  test('In theatre before its slot end: the slot end', () => assert.equal(occupiedUntil(seeded('TB-02'), '2026-12-21T10:00'), '2026-12-21T10:30'));
  test('In theatre at its slot end: the slot end', () => assert.equal(occupiedUntil(seeded('TB-02'), LOAD), '2026-12-21T10:30'));
  test('In theatre past its slot end: now', () => assert.equal(occupiedUntil(seeded('TB-02'), '2026-12-21T10:45'), '2026-12-21T10:45'));
});

describe('B1: each field required (empty or only spaces is missing), in the order of the fields', () => {
  test('all missing: the eight, in order, and nothing of B3 to B7', () => {
    assert.deepEqual(
      refusals({ procedureId: null, priority: null, date: null, theatreId: null, start: null, duration: null, surgeonId: null, anaesthesiaId: null }),
      ['procedure', 'priority', 'date', 'theatre', 'start', 'duration', 'surgeon', 'anaesthesia'].map((f) => r(f, 'required')),
    );
  });
  test('empty strings are missing', () => {
    assert.deepEqual(
      refusals({ procedureId: '', date: '', theatreId: '', start: '', duration: '', surgeonId: '', anaesthesiaId: '' }),
      ['procedure', 'date', 'theatre', 'start', 'duration', 'surgeon', 'anaesthesia'].map((f) => r(f, 'required')),
    );
  });
  test('only spaces is missing', () => {
    assert.deepEqual(refusals({ procedureId: '  ', duration: '   ', surgeonId: ' ' }), [r('procedure', 'required'), r('duration', 'required'), r('surgeon', 'required')]);
  });
  test('scenario 16: a new form (Elective, 60) lacks procedure, day, theatre, start, surgeon, anaesthesia', () => {
    assert.deepEqual(
      refusals({ procedureId: null, date: null, theatreId: null, start: null, surgeonId: null, anaesthesiaId: null }),
      ['procedure', 'date', 'theatre', 'start', 'surgeon', 'anaesthesia'].map((f) => r(f, 'required')),
    );
  });
  test('scenario 15: a rebooking form lacks day, theatre and start', () => {
    assert.deepEqual(refusals({ date: null, theatreId: null, start: null }), [r('date', 'required'), r('theatre', 'required'), r('start', 'required')]);
  });
  test('surgeon alone missing', () => assert.deepEqual(refusals({ surgeonId: null }), [r('surgeon', 'required')]));
  test('surgeon and anaesthesia missing do not stop B3 to B7 (not among the five they need)', () => {
    assert.deepEqual(refusals({ surgeonId: null, anaesthesiaId: null, priority: 'emergency', date: D, start: '10:00' }), [
      r('surgeon', 'required'),
      r('anaesthesia', 'required'),
      r('start', 'past'),
    ]);
  });
  test('procedure missing does not stop B3 to B7', () => {
    assert.deepEqual(refusals({ procedureId: null, date: saturday, theatreId: 'T1', start: '16:30' }), [
      r('procedure', 'required'),
      r('date', 'closedDay'),
      r('start', 'outsideHours'),
    ]);
  });
});

describe('B2: expected minutes a whole number from 15 to 720', () => {
  // Scenario 20: an Emergency on 22 Dec 2026 in Theatre 2 at 00:00.
  const at = { priority: 'emergency' as const, date: tomorrow, theatreId: 'T2', start: '00:00' };
  for (const d of ['14', '721', '60.5', 'abc', '0', '-30', '15 min']) {
    test(`"${d}": outOfRange`, () => assert.deepEqual(refusals({ ...at, duration: d }), [r('duration', 'outOfRange')]));
  }
  for (const d of ['15', '720', '60', '16', '719']) test(`"${d}": accepted`, () => accepted({ ...at, duration: d }));
  test('B1 before B2: surgeon missing and "721": surgeon required, then duration outOfRange', () => {
    assert.deepEqual(refusals({ ...at, surgeonId: null, duration: '721' }), [r('surgeon', 'required'), r('duration', 'outOfRange')]);
  });
  test('empty: required, not outOfRange', () => assert.deepEqual(refusals({ ...at, duration: '' }), [r('duration', 'required')]));
});

describe('B3 to B7 are worked out only with day, theatre, start, priority and an accepted duration', () => {
  const wrong = { date: saturday, theatreId: 'T1', start: '16:30' }; // B4 and B5 for an elective
  test('priority missing', () => assert.deepEqual(refusals({ ...wrong, priority: null }), [r('priority', 'required')]));
  test('duration refused by B2', () => assert.deepEqual(refusals({ ...wrong, duration: '14' }), [r('duration', 'outOfRange')]));
  test('duration missing', () => assert.deepEqual(refusals({ ...wrong, duration: null }), [r('duration', 'required')]));
  test('theatre missing, start in the past', () => assert.deepEqual(refusals({ theatreId: null, date: D, start: '08:00' }), [r('theatre', 'required')]));
  test('day missing', () => assert.deepEqual(refusals({ date: null, theatreId: 'T1', start: '08:30' }), [r('date', 'required')]));
  test('start missing', () => assert.deepEqual(refusals({ start: null, date: saturday }), [r('start', 'required')]));
});

describe('B3: not before now (to the minute)', () => {
  // Scenario 19: an Emergency on 21 Dec 2026 in Theatre 2, 60 minutes (Theatre 2 is free: TB-07 is postponed).
  const e = { priority: 'emergency' as const, date: D, theatreId: 'T2' };
  test('10:29: past', () => assert.deepEqual(refusals({ ...e, start: '10:29' }), [r('start', 'past')]));
  test('10:30 (now): accepted', () => accepted({ ...e, start: '10:30' }));
  test('10:31: accepted', () => accepted({ ...e, start: '10:31' }));
  test('a day before: past', () => assert.deepEqual(refusals({ ...e, date: '2026-12-20', start: '23:00' }), [r('start', 'past')]));
  test('"now" is handed in: 10:29 accepted with now 10:29', () => accepted({ ...e, start: '10:29' }, { now: '2026-12-21T10:29' }));
});

describe('B4: an elective day must be in electiveDays', () => {
  test('scenario 18: elective, Saturday 26 Dec, Theatre 1, 16:30, 60: closedDay and outsideHours', () => {
    assert.deepEqual(refusals({ date: saturday, theatreId: 'T1', start: '16:30' }), [r('date', 'closedDay'), r('start', 'outsideHours')]);
  });
  test('the same as an emergency: accepted', () => accepted({ priority: 'emergency', date: saturday, theatreId: 'T1', start: '16:30' }));
  test('elective on Saturday within the hours: closedDay alone', () => assert.deepEqual(refusals({ date: saturday, theatreId: 'T1', start: '10:00' }), [r('date', 'closedDay')]));
  test('elective on Sunday: closedDay', () => assert.deepEqual(refusals({ date: '2026-12-27', theatreId: 'T1', start: '10:00' }), [r('date', 'closedDay')]));
  test('electiveDays [1..6]: Saturday at 16:30 is outsideHours alone', () => {
    assert.deepEqual(refusals({ date: saturday, theatreId: 'T1', start: '16:30' }, { electiveDays: [1, 2, 3, 4, 5, 6] }), [r('start', 'outsideHours')]);
  });
  test('electiveDays [1..6]: Saturday at 10:00 accepted', () => accepted({ date: saturday, theatreId: 'T1', start: '10:00' }, { electiveDays: [1, 2, 3, 4, 5, 6] }));
  test('electiveDays [2..6]: Monday 28 Dec closedDay, Saturday accepted', () => {
    assert.deepEqual(refusals({ date: '2026-12-28', theatreId: 'T1', start: '10:00' }, { electiveDays: [2, 3, 4, 5, 6] }), [r('date', 'closedDay')]);
    accepted({ date: saturday, theatreId: 'T1', start: '10:00' }, { electiveDays: [2, 3, 4, 5, 6] });
  });
  test('an emergency on Sunday at 03:00: accepted', () => accepted({ priority: 'emergency', date: '2026-12-27', theatreId: 'T1', start: '03:00' }));
});

describe("B5: an elective slot within the theatre's hours", () => {
  const mt = { date: tomorrow, theatreId: 'MT', duration: '30' };
  test('scenario 18: Minor theatre 12:30 for 30 (ends 13:00, its closing): accepted', () => accepted({ ...mt, start: '12:30' }));
  test('scenario 18: Minor theatre 12:45 for 30: outsideHours', () => assert.deepEqual(refusals({ ...mt, start: '12:45' }), [r('start', 'outsideHours')]));
  test('scenario 18: Minor theatre 07:55 for 30: outsideHours', () => assert.deepEqual(refusals({ ...mt, start: '07:55' }), [r('start', 'outsideHours')]));
  test('scenario 18: Minor theatre 08:00 for 30 (its opening): accepted', () => accepted({ ...mt, start: '08:00' }));
  test('Theatre 2 16:00 for 60 (ends 17:00): accepted', () => accepted({ date: tomorrow, theatreId: 'T2', start: '16:00' }));
  test('Theatre 2 16:01 for 60: outsideHours', () => assert.deepEqual(refusals({ date: tomorrow, theatreId: 'T2', start: '16:01' }), [r('start', 'outsideHours')]));
  test('Theatre 2 07:59 for 15: outsideHours', () => assert.deepEqual(refusals({ date: tomorrow, theatreId: 'T2', start: '07:59', duration: '15' }), [r('start', 'outsideHours')]));
  test('elective 23:30 for 60 (ends the next day): outsideHours', () => assert.deepEqual(refusals({ date: tomorrow, theatreId: 'T2', start: '23:30' }), [r('start', 'outsideHours')]));
  test('scenario 18: emergency, Theatre 2, 23:30 for 60 (ends 00:30 the next day): accepted', () => accepted({ priority: 'emergency', date: tomorrow, theatreId: 'T2', start: '23:30' }));
  test('emergency at 06:00 in Minor theatre: accepted', () => accepted({ priority: 'emergency', date: tomorrow, theatreId: 'MT', start: '06:00' }));
  test("the theatres' hours are read: opening at 07:30 and closing at 20:00", () => {
    const theatres = [
      { id: 'T1', name: 'Theatre 1', opens: '08:00', closes: '17:00' },
      { id: 'T2', name: 'Theatre 2', opens: '07:30', closes: '20:00' },
    ];
    accepted({ date: tomorrow, theatreId: 'T2', start: '07:30' }, { theatres });
    accepted({ date: tomorrow, theatreId: 'T2', start: '19:00' }, { theatres });
    assert.deepEqual(refusals({ date: tomorrow, theatreId: 'T2', start: '19:01' }, { theatres }), [r('start', 'outsideHours')]);
  });
});

describe('B6: no overlap with an active booking in the same theatre', () => {
  const s17 = { date: tomorrow, theatreId: 'T1', start: '08:30' };
  test('scenario 17: 08:30 for 60 in Theatre 1 on 22 Dec: TB-10, then TB-11', () => {
    assert.deepEqual(refusals(s17), [r('start', 'theatreOverlap', 'TB-10'), r('start', 'theatreOverlap', 'TB-11')]);
  });
  test("scenario 17: 10:30 (touching TB-11's end): accepted", () => accepted({ ...s17, start: '10:30' }));
  test("touching TB-10's start (07:00 for 60, emergency): accepted", () => accepted({ ...s17, priority: 'emergency', start: '07:00' }));
  test('07:01 for 60, emergency: TB-10', () => assert.deepEqual(refusals({ ...s17, priority: 'emergency', start: '07:01' }), [r('start', 'theatreOverlap', 'TB-10')]));
  test('inside a booking (09:15 for 15): TB-11', () => assert.deepEqual(refusals({ ...s17, start: '09:15', duration: '15' }), [r('start', 'theatreOverlap', 'TB-11')]));
  test('around a booking (07:30 for 240, emergency): TB-10 and TB-11', () =>
    assert.deepEqual(refusals({ ...s17, priority: 'emergency', start: '07:30', duration: '240' }), [r('start', 'theatreOverlap', 'TB-10'), r('start', 'theatreOverlap', 'TB-11')]));
  test('another theatre: accepted', () => accepted({ ...s17, theatreId: 'T2' }));
  test('a postponed booking does not occupy (TB-07, 10:00 to 11:00): accepted at 10:30', () => accepted({ priority: 'emergency', date: D, theatreId: 'T2', start: '10:30' }));
  test('a cancelled booking does not occupy (TB-08, 13:00 to 14:00): accepted', () => accepted({ date: D, theatreId: 'T2', start: '13:00' }));
  test('a Done booking occupies its slot (TB-01): past and TB-01', () => {
    assert.deepEqual(refusals({ priority: 'emergency', date: D, theatreId: 'T1', start: '09:00', duration: '30' }), [r('start', 'past'), r('start', 'theatreOverlap', 'TB-01')]);
  });
  test('an In theatre booking occupies its slot: from now 10:30 for 30 in Theatre 1, accepted (TB-02 to 10:30, TB-03 from 11:00)', () => {
    accepted({ priority: 'emergency', date: D, theatreId: 'T1', start: '10:30', duration: '30' });
  });
  test('an In theatre booking past its end occupies until now: now 10:45, 10:35 for 15: past and TB-02', () => {
    assert.deepEqual(refusals({ priority: 'emergency', date: D, theatreId: 'T1', start: '10:35', duration: '15' }, { now: '2026-12-21T10:45' }), [
      r('start', 'past'),
      r('start', 'theatreOverlap', 'TB-02'),
    ]);
  });
  test('an In theatre booking occupies from its slot start, not from its time in: TB-02 moved to 09:45 (in at 09:25), 09:30 for 15 with now 09:00, accepted', () => {
    const bookings = seed()
      .filter((b) => b.id !== 'TB-01')
      .map((b) => (b.id === 'TB-02' ? { ...b, start: '09:45' } : b));
    accepted({ priority: 'emergency', date: D, theatreId: 'T1', start: '09:30', duration: '15' }, { now: '2026-12-21T09:00', bookings });
  });
  test('a booking ending the next day occupies past midnight', () => {
    const late = booking({ id: 'TB-30', date: tomorrow, theatreId: 'T2', start: '23:30', durationMinutes: 120, priority: 'emergency' });
    assert.deepEqual(refusals({ priority: 'emergency', date: '2026-12-23', theatreId: 'T2', start: '01:00' }, { bookings: [...seed(), late] }), [r('start', 'theatreOverlap', 'TB-30')]);
    accepted({ priority: 'emergency', date: '2026-12-23', theatreId: 'T2', start: '01:30' }, { bookings: [...seed(), late] });
  });
  test('one refusal per booking, by slot start, then booking number (the list given in another order)', () => {
    const bs: Booking[] = [
      booking({ id: 'TB-31', date: '2026-12-23', theatreId: 'T2', start: '08:00' }),
      booking({ id: 'TB-40', date: '2026-12-23', theatreId: 'T2', start: '07:00', durationMinutes: 120, priority: 'emergency' }),
      booking({ id: 'TB-24', date: '2026-12-23', theatreId: 'T2', start: '08:00' }),
    ];
    assert.deepEqual(refusals({ priority: 'emergency', date: '2026-12-23', theatreId: 'T2', start: '08:30' }, { bookings: [...seed(), ...bs] }), [
      r('start', 'theatreOverlap', 'TB-40'),
      r('start', 'theatreOverlap', 'TB-24'),
      r('start', 'theatreOverlap', 'TB-31'),
    ]);
  });
  test('excludeId leaves that booking out', () => assert.deepEqual(refusals(s17, { excludeId: 'TB-10' }), [r('start', 'theatreOverlap', 'TB-11')]));
});

describe('B7: no overlap with an active booking of the same patient, in any theatre', () => {
  test('MOCK-2010 (TB-10, Theatre 1, 08:00 to 09:00 on 22 Dec) in Theatre 2 at 08:30: TB-10', () => {
    assert.deepEqual(refusals({ patientKey: 'MOCK-2010', date: tomorrow, theatreId: 'T2', start: '08:30' }), [r('start', 'patientOverlap', 'TB-10')]);
  });
  test('the same in Theatre 1: TB-10 and TB-11 under B6, TB-10 not again under B7', () => {
    assert.deepEqual(refusals({ patientKey: 'MOCK-2010', date: tomorrow, theatreId: 'T1', start: '08:30' }), [r('start', 'theatreOverlap', 'TB-10'), r('start', 'theatreOverlap', 'TB-11')]);
  });
  test('touching (09:00): accepted', () => accepted({ patientKey: 'MOCK-2010', date: tomorrow, theatreId: 'T2', start: '09:00' }));
  test("scenario 21: a chart patient's emergency TB-13 (Theatre 2, 11:00, 60 on 21 Dec); Minor theatre 11:30 for 30: TB-13; at 12:00 accepted", () => {
    const tb13 = booking({ id: 'TB-13', date: D, theatreId: 'T2', start: '11:00', priority: 'emergency', patient: { key: 'made-up-uuid-1', uuid: 'made-up-uuid-1', name: 'Madeup Theatrecheck', identifier: '10000X', sex: 'F', age: 36 } });
    const x = { bookings: [...seed(), tb13] };
    const c = { patientKey: 'made-up-uuid-1', date: D, theatreId: 'MT', start: '11:30', duration: '30' };
    assert.deepEqual(refusals(c, x), [r('start', 'patientOverlap', 'TB-13')]);
    accepted({ ...c, start: '12:00' }, x);
  });
  test("the patient's cancelled booking does not count (MOCK-2008, TB-08)", () => accepted({ patientKey: 'MOCK-2008', priority: 'emergency', date: D, theatreId: 'MT', start: '13:00' }));
  test("the patient's postponed booking does not count (MOCK-2007, TB-07)", () => accepted({ patientKey: 'MOCK-2007', priority: 'emergency', date: D, theatreId: 'T1', start: '10:30', duration: '30' }));
  test("the patient's Done booking counts (MOCK-2001, TB-01): past and TB-01", () => {
    assert.deepEqual(refusals({ patientKey: 'MOCK-2001', priority: 'emergency', date: D, theatreId: 'MT', start: '09:00', duration: '30' }), [r('start', 'past'), r('start', 'patientOverlap', 'TB-01')]);
  });
  test("the patient's In theatre booking counts until now (MOCK-2002, TB-02, now 10:45): past and TB-02", () => {
    assert.deepEqual(refusals({ patientKey: 'MOCK-2002', priority: 'emergency', date: D, theatreId: 'T2', start: '10:35', duration: '15' }, { now: '2026-12-21T10:45' }), [
      r('start', 'past'),
      r('start', 'patientOverlap', 'TB-02'),
    ]);
  });
  test('patients are the same by key alone, not by identifier', () => {
    const other = booking({ id: 'TB-30', date: tomorrow, theatreId: 'MT', start: '08:00', patient: { key: 'made-up-uuid-2', uuid: 'made-up-uuid-2', name: 'Madeup Other', identifier: 'MOCK-9900', sex: 'M', age: 50 } });
    accepted({ patientKey: 'MOCK-9900', date: tomorrow, theatreId: 'T2', start: '08:00' }, { bookings: [...seed(), other] });
  });
  test('two of the patient’s bookings: by slot start', () => {
    const p = { key: 'P-1', uuid: null, name: 'Made-up Two', identifier: 'P-1', sex: 'U' as const, age: null };
    const bs = [
      booking({ id: 'TB-42', date: '2026-12-23', theatreId: 'MT', start: '08:30', patient: p }),
      booking({ id: 'TB-41', date: '2026-12-23', theatreId: 'T1', start: '08:00', patient: p }),
    ];
    assert.deepEqual(refusals({ patientKey: 'P-1', priority: 'emergency', date: '2026-12-23', theatreId: 'T2', start: '08:15' }, { bookings: [...seed(), ...bs] }), [
      r('start', 'patientOverlap', 'TB-41'),
      r('start', 'patientOverlap', 'TB-42'),
    ]);
  });
  test('excludeId leaves the patient’s booking out too', () => accepted({ patientKey: 'MOCK-2010', date: tomorrow, theatreId: 'T2', start: '08:30' }, { excludeId: 'TB-10' }));
});

describe('every refusal, in the order of the rules', () => {
  test('B1, B4, B5, B6, B7 together', () => {
    const p = { key: 'P-2', uuid: null, name: 'Made-up Three', identifier: 'P-2', sex: 'F' as const, age: 30 };
    const bs = [
      booking({ id: 'TB-61', date: saturday, theatreId: 'MT', start: '17:00', priority: 'emergency', patient: p }),
      booking({ id: 'TB-60', date: saturday, theatreId: 'T1', start: '16:00', priority: 'emergency' }),
    ];
    assert.deepEqual(refusals({ patientKey: 'P-2', surgeonId: null, date: saturday, theatreId: 'T1', start: '16:30' }, { bookings: [...seed(), ...bs] }), [
      r('surgeon', 'required'),
      r('date', 'closedDay'),
      r('start', 'outsideHours'),
      r('start', 'theatreOverlap', 'TB-60'),
      r('start', 'patientOverlap', 'TB-61'),
    ]);
  });
  test('B1, B3, B5, B6 together (an elective today at 07:30)', () => {
    assert.deepEqual(refusals({ anaesthesiaId: '', date: D, theatreId: 'T1', start: '07:30' }), [
      r('anaesthesia', 'required'),
      r('start', 'past'),
      r('start', 'outsideHours'),
      r('start', 'theatreOverlap', 'TB-01'),
    ]);
  });
  test('an empty list when all is well (scenario 15: 22 Dec, Theatre 2, 10:00 for 60)', () => accepted({ patientKey: 'MOCK-2007', procedureId: cand().procedureId }));
});
