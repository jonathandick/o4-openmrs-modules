// Rules R3 to R6 of the spec through `src/clinical/times.ts`: inAtRefusal, outAtRefusal,
// stopRefusals and signInRefusal; the edges of scenarios 10, 11 and 12. Pure: "now" is handed in.
// Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { D, LOAD, OTHER, REASON, timesFns } from './module.mts';

const { inAtRefusal, outAtRefusal, stopRefusals, signInRefusal } = await timesFns();

describe("R3: into theatre not before 00:00 of the booking's day, not after now", () => {
  // Scenario 10: TB-03, dated 21 Dec 2026, now 10:30.
  const o = { date: D, now: LOAD };
  test('2026-12-20T23:59: beforeDay', () => assert.equal(inAtRefusal('2026-12-20T23:59', o), 'beforeDay'));
  test('2026-12-21T00:00: accepted', () => assert.equal(inAtRefusal('2026-12-21T00:00', o), null));
  test('2026-12-21T10:31: future', () => assert.equal(inAtRefusal('2026-12-21T10:31', o), 'future'));
  test('2026-12-21T10:30 (now): accepted', () => assert.equal(inAtRefusal('2026-12-21T10:30', o), null));
  test('2026-12-21T08:00: accepted', () => assert.equal(inAtRefusal('2026-12-21T08:00', o), null));
  test('the next day: future', () => assert.equal(inAtRefusal('2026-12-22T08:00', o), 'future'));
  test('beforeDay is checked first: a booking dated tomorrow, in at 10:31 today, is beforeDay', () => {
    assert.equal(inAtRefusal('2026-12-21T10:31', { date: '2026-12-22', now: LOAD }), 'beforeDay');
  });
  test('across a month: a booking dated 1 Jan 2027, 31 Dec 2026 23:59 is beforeDay', () => {
    assert.equal(inAtRefusal('2026-12-31T23:59', { date: '2027-01-01', now: '2027-01-01T09:00' }), 'beforeDay');
    assert.equal(inAtRefusal('2027-01-01T00:00', { date: '2027-01-01', now: '2027-01-01T09:00' }), null);
  });
  test('"now" is handed in', () => assert.equal(inAtRefusal('2026-12-21T10:31', { date: D, now: '2026-12-21T10:31' }), null));
});

describe('R4: out of theatre not before in, not after now', () => {
  // Scenario 11: TB-02, in at 09:25, now 10:30.
  const o = { inAt: '2026-12-21T09:25', now: LOAD };
  test('09:24: beforeIn', () => assert.equal(outAtRefusal('2026-12-21T09:24', o), 'beforeIn'));
  test('09:25 (equal to in): accepted', () => assert.equal(outAtRefusal('2026-12-21T09:25', o), null));
  test('10:31: future', () => assert.equal(outAtRefusal('2026-12-21T10:31', o), 'future'));
  test('10:30 (now): accepted', () => assert.equal(outAtRefusal('2026-12-21T10:30', o), null));
  test('the day before: beforeIn', () => assert.equal(outAtRefusal('2026-12-20T23:00', o), 'beforeIn'));
  test('after midnight, in at 23:40 the day before: accepted', () => {
    assert.equal(outAtRefusal('2026-12-22T00:20', { inAt: '2026-12-21T23:40', now: '2026-12-22T00:30' }), null);
  });
  test('beforeIn is checked first: in at 11:00 (after now), out at 10:45', () => {
    assert.equal(outAtRefusal('2026-12-21T10:45', { inAt: '2026-12-21T11:00', now: LOAD }), 'beforeIn');
  });
});

describe('R5: postpone and cancel need a reason, and a note after "Other"', () => {
  const plain = (rs: { field: string; reason: string }[]) => rs.map((x) => ({ field: x.field, reason: x.reason }));
  test('no reason: reason required', () => assert.deepEqual(plain(stopRefusals({ reasonId: null, note: '' }, OTHER)), [{ field: 'reason', reason: 'required' }]));
  test('an empty reason: reason required', () => assert.deepEqual(plain(stopRefusals({ reasonId: '', note: 'Made-up note' }, OTHER)), [{ field: 'reason', reason: 'required' }]));
  test('"Other" and no note: note required', () => assert.deepEqual(plain(stopRefusals({ reasonId: OTHER, note: '' }, OTHER)), [{ field: 'note', reason: 'required' }]));
  test('"Other" and a null note: note required', () => assert.deepEqual(plain(stopRefusals({ reasonId: OTHER, note: null }, OTHER)), [{ field: 'note', reason: 'required' }]));
  test('"Other" and only spaces: note required', () => assert.deepEqual(plain(stopRefusals({ reasonId: OTHER, note: '   ' }, OTHER)), [{ field: 'note', reason: 'required' }]));
  test('"Other" with a note: accepted', () => assert.deepEqual(plain(stopRefusals({ reasonId: OTHER, note: 'Made-up: surgeon called away.' }, OTHER)), []));
  test('scenario 13: "Patient declined", no note: accepted', () => assert.deepEqual(plain(stopRefusals({ reasonId: REASON.declined, note: '' }, OTHER)), []));
  test('"Theatre time ran out", no note: accepted', () => assert.deepEqual(plain(stopRefusals({ reasonId: REASON.timeRanOut, note: '' }, OTHER)), []));
  test('otherReason is handed in: "Patient declined" as the other reason needs a note', () => {
    assert.deepEqual(plain(stopRefusals({ reasonId: REASON.declined, note: ' ' }, REASON.declined)), [{ field: 'note', reason: 'required' }]);
    assert.deepEqual(plain(stopRefusals({ reasonId: OTHER, note: '' }, REASON.declined)), []);
  });
});

describe('R6: all three sign-in checks ticked', () => {
  const refused = { field: 'signIn', reason: 'required' };
  const cases: [boolean, boolean, boolean][] = [
    [false, false, false],
    [true, false, false],
    [false, true, false],
    [false, false, true],
    [true, true, false],
    [true, false, true],
    [false, true, true],
  ];
  for (const [identity, siteMarked, anaesthesiaCheck] of cases) {
    test(`${String(identity)}, ${String(siteMarked)}, ${String(anaesthesiaCheck)}: refused`, () => {
      const x = signInRefusal({ identity, siteMarked, anaesthesiaCheck });
      assert.deepEqual(x && { field: x.field, reason: x.reason }, refused);
    });
  }
  test('all three: accepted (null)', () => assert.equal(signInRefusal({ identity: true, siteMarked: true, anaesthesiaCheck: true }), null));
});
