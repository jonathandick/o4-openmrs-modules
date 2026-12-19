// Rules D1 to D4 of the spec (scenario 8's edges; scenario 7's note; scenarios 10, 11, 15 and 16 as
// they bear on what can be recorded), through what its interface gives
// `src/clinical/recording.ts`: canRecord, givenTimeRefusal and recordRefusals. D5 (the record's
// time) has no function of its own; the browser scenarios 4, 6 and 10 read it from the backend.
// Pure: "now" is handed in. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  A,
  B,
  C,
  D,
  D18,
  E,
  H,
  J,
  canRecord,
  ciel,
  givenTimeRefusal,
  medicationsUnavailable,
  nothingByMouth,
  now,
  order,
  other,
  rec,
  recordRefusals,
  today,
  yesterday,
  type FieldRefusal,
  type Kind,
  type Order,
  type Status,
} from './module.mts';

const can = (o: Order, due: string | null, x: { records?: ReturnType<typeof rec>[]; day?: string; now?: string } = {}) =>
  canRecord({ order: o, due, records: x.records ?? [], day: x.day ?? today, now: x.now ?? now });

describe('D1: a scheduled dose can be recorded when it is due or missed and has no record', () => {
  test("A's 12:00, due at 11:20", () => assert.equal(can(A, `${today}T12:00`), true));
  test("A's 06:00 and B's 08:00, missed", () => {
    assert.equal(can(A, `${today}T06:00`), true);
    assert.equal(can(B, `${today}T08:00`), true);
  });
  test("A's 18:00, not yet due: no", () => assert.equal(can(A, `${today}T18:00`), false));
  test("A's 12:00 at 10:59 (not yet due): no; at 11:00 (due): yes", () => {
    assert.equal(can(A, `${today}T12:00`, { now: `${today}T10:59` }), false);
    assert.equal(can(A, `${today}T12:00`, { now: `${today}T11:00` }), true);
  });
  test("a missed dose on the day before's page (scenario 12): yes", () => {
    assert.equal(can(A, `${yesterday}T12:00`, { day: yesterday }), true);
    assert.equal(can(C, `${yesterday}T20:00`, { day: yesterday }), true);
  });
  for (const status of ['given', 'notGiven', 'held'] as const) {
    test(`a dose already recorded as ${status}: no`, () => {
      const r = rec(A, `${today}T06:30`, { scheduled: `${today}T06:00`, status, reason: status === 'given' ? null : nothingByMouth });
      assert.equal(can(A, `${today}T06:00`, { records: [r] }), false);
    });
  }
  test('scenario 15: a dose with two records: no', () => {
    const records = [
      rec(A, `${today}T06:10`, { scheduled: `${today}T06:00` }),
      rec(A, `${today}T06:30`, { scheduled: `${today}T06:00`, status: 'notGiven', reason: ciel(127750) }),
    ];
    assert.equal(can(A, `${today}T06:00`, { records }), false);
  });
  test('scenario 16: a dose whose only record has no status (W5): yes', () => {
    assert.equal(can(A, `${today}T06:00`, { records: [rec(A, `${today}T06:15`, { scheduled: `${today}T06:00`, status: null })] }), true);
  });
  test("records of other doses, or of another order at the same time, do not stop it", () => {
    const records = [
      rec(A, `${today}T00:20`, { scheduled: `${today}T00:00` }),
      rec(A, `${yesterday}T06:05`, { scheduled: `${yesterday}T06:00` }),
      rec(B, `${today}T06:05`, { scheduled: `${today}T06:00` }),
      rec(A, `${today}T06:10`),
    ];
    assert.equal(can(A, `${today}T06:00`, { records }), true);
  });
  test("scenario 13: J's 10:00 missed and 11:00 due: yes; 12:00 not yet due: no", () => {
    assert.equal(can(J, `${today}T10:00`), true);
    assert.equal(can(J, `${today}T11:00`), true);
    assert.equal(can(J, `${today}T12:00`), false);
  });
  test('a scheduled order offers no new dose without a due time', () => assert.equal(can(A, null), false));
});

describe('D1: a new dose of an as-needed or no-set-times order, while active now, from today’s page only', () => {
  test('scenario 10: D, as needed, on today’s page: yes', () => assert.equal(can(D, null), true));
  test('scenario 11: H, no set times, on today’s page: yes', () => assert.equal(can(H, null), true));
  test('as many times as wanted: no limit per day (C5)', () => {
    const records = [rec(D, `${today}T03:00`), rec(D, `${today}T07:00`), rec(D, `${today}T09:40`)];
    assert.equal(can(D, null, { records }), true);
  });
  test('on the day before’s page: no', () => {
    assert.equal(can(D, null, { day: yesterday }), false);
    assert.equal(can(H, null, { day: yesterday }), false);
  });
  test('scenario 8: D started 18 Dec 09:00: not at 08:59, yes at 09:00', () => {
    assert.equal(can(D18, null, { now: `${today}T08:59` }), false);
    assert.equal(can(D18, null, { now: `${today}T09:00` }), true);
  });
  test('ended at now: no; ending one minute after now: yes', () => {
    assert.equal(can({ ...D, end: now }, null), false);
    assert.equal(can({ ...D, end: `${today}T11:21` }, null), true);
    assert.equal(can({ ...H, end: `${today}T10:00` }, null), false);
  });
});

describe('D2: the time given, for Given', () => {
  const a12 = (t: string | null) => givenTimeRefusal(t === null ? null : `${today}T${t}`, { order: A, due: `${today}T12:00`, now });
  test('scenario 8: A’s 12:00: 10:59 too early, 11:00 accepted', () => {
    assert.equal(a12('10:59'), 'tooEarly');
    assert.equal(a12('11:00'), null);
  });
  test('scenario 8: 11:21 in the future; 11:20, now, accepted', () => {
    assert.equal(a12('11:21'), 'future');
    assert.equal(a12('11:20'), null);
  });
  test('scenario 8: no time is required', () => assert.equal(a12(null), 'required'));
  test('scenario 4: 11:15 accepted', () => assert.equal(a12('11:15'), null));
  test('a time the next day is in the future', () => assert.equal(givenTimeRefusal('2026-12-19T00:00', { order: A, due: `${today}T12:00`, now }), 'future'));
  test('scenario 8: D started 18 Dec 09:00 (as needed): 08:59 before its start, 09:00 accepted', () => {
    assert.equal(givenTimeRefusal(`${today}T08:59`, { order: D18, due: null, now }), 'beforeStart');
    assert.equal(givenTimeRefusal(`${today}T09:00`, { order: D18, due: null, now }), null);
  });
  test('as needed and no set times: never too early', () => {
    assert.equal(givenTimeRefusal(`${yesterday}T07:00`, { order: D, due: null, now }), null);
    assert.equal(givenTimeRefusal(`${yesterday}T06:59`, { order: D, due: null, now }), 'beforeStart');
    assert.equal(givenTimeRefusal(`${today}T00:01`, { order: H, due: null, now }), null);
  });
  test('past the window is accepted (it is then given late): A’s 06:00 at 07:30 and at 11:20', () => {
    assert.equal(givenTimeRefusal(`${today}T07:30`, { order: A, due: `${today}T06:00`, now }), null);
    assert.equal(givenTimeRefusal(now, { order: A, due: `${today}T06:00`, now }), null);
  });
  test('scenario 13: J’s 10:00 at 11:10 accepted; 09:29 too early, 09:30 accepted', () => {
    const j10 = (t: string) => givenTimeRefusal(`${today}T${t}`, { order: J, due: `${today}T10:00`, now });
    assert.equal(j10('11:10'), null);
    assert.equal(j10('09:29'), 'tooEarly');
    assert.equal(j10('09:30'), null);
  });
  test('scenario 14: B’s 08:00 (120 minutes): 05:59 too early, 06:00 and 10:01 accepted', () => {
    const b08 = (t: string) => givenTimeRefusal(`${today}T${t}`, { order: B, due: `${today}T08:00`, now });
    assert.equal(b08('05:59'), 'tooEarly');
    assert.equal(b08('06:00'), null);
    assert.equal(b08('10:01'), null);
  });
  test('a dose of the day before, recorded today: accepted after its window opened', () => {
    assert.equal(givenTimeRefusal(`${today}T00:30`, { order: C, due: `${yesterday}T20:00`, now }), null);
    assert.equal(givenTimeRefusal(`${yesterday}T18:59`, { order: C, due: `${yesterday}T20:00`, now }), 'tooEarly');
  });
  test('checked in order: before its start is said before too early', () => {
    // E started 09:00; its 12:00 dose opens at 11:00. 08:30 is both.
    assert.equal(givenTimeRefusal(`${today}T08:30`, { order: E, due: `${today}T12:00`, now }), 'beforeStart');
    assert.equal(givenTimeRefusal(`${today}T09:30`, { order: E, due: `${today}T12:00`, now }), 'tooEarly');
  });
  test('checked in order: in the future is said before before its start', () => {
    const later = order('later', { start: `${today}T12:00`, perDay: 4 });
    assert.equal(givenTimeRefusal(`${today}T11:30`, { order: later, due: `${today}T12:00`, now }), 'future');
  });
  test('a time exactly at the order’s start is accepted', () => {
    assert.equal(givenTimeRefusal(D.start, { order: D, due: null, now }), null);
  });
});

const sorted = (rs: FieldRefusal[]): FieldRefusal[] => [...rs].sort((a, b) => a.field.localeCompare(b.field));
const refusals = (outcome: Status | null, reason: string | null = null, note: string | null = null, kind: Kind = 'scheduled') =>
  sorted(recordRefusals({ outcome, reason, note, otherReason: other, kind }));

describe('D4: the outcome', () => {
  test('required', () => assert.deepEqual(refusals(null), [{ field: 'outcome', reason: 'required' }]));
  test('required for as needed and no set times too', () => {
    assert.deepEqual(refusals(null, null, null, 'asNeeded'), [{ field: 'outcome', reason: 'required' }]);
    assert.deepEqual(refusals(null, null, null, 'noSetTimes'), [{ field: 'outcome', reason: 'required' }]);
  });
  test('Given, for as needed and no set times: nothing refused', () => {
    assert.deepEqual(refusals('given', null, null, 'asNeeded'), []);
    assert.deepEqual(refusals('given', null, null, 'noSetTimes'), []);
  });
  test('Not given or Held, which as needed and no set times do not offer, is no answer', () => {
    for (const kind of ['asNeeded', 'noSetTimes'] as const) {
      for (const outcome of ['notGiven', 'held'] as const) {
        assert.ok(
          refusals(outcome, medicationsUnavailable, null, kind).some((r) => r.field === 'outcome' && r.reason === 'required'),
          `${outcome} for ${kind}`,
        );
      }
    }
  });
});

describe('D3: the reason and the note', () => {
  test('Given: no reason, no note needed', () => assert.deepEqual(refusals('given'), []));
  test('Given with a note: nothing refused', () => assert.deepEqual(refusals('given', null, 'Made-up: taken with food'), []));
  test('Not given with no reason: the reason is required', () => assert.deepEqual(refusals('notGiven'), [{ field: 'reason', reason: 'required' }]));
  test('Held with no reason: the reason is required', () => assert.deepEqual(refusals('held'), [{ field: 'reason', reason: 'required' }]));
  test('scenario 6: Not given, "Medications unavailable", no note: nothing refused', () => {
    assert.deepEqual(refusals('notGiven', medicationsUnavailable), []);
  });
  test('Held, "Allow nothing by mouth", no note: nothing refused', () => assert.deepEqual(refusals('held', nothingByMouth), []));
  test('scenario 7: Held, "Other", no note: the note is required', () => {
    assert.deepEqual(refusals('held', other), [{ field: 'note', reason: 'required' }]);
    assert.deepEqual(refusals('held', other, ''), [{ field: 'note', reason: 'required' }]);
  });
  test('scenario 7: Held, "Other", with the note: nothing refused', () => {
    assert.deepEqual(refusals('held', other, 'Made-up: pulse 48 before the dose'), []);
  });
  test('Not given, "Other": the note is required, then nothing refused', () => {
    assert.deepEqual(refusals('notGiven', other), [{ field: 'note', reason: 'required' }]);
    assert.deepEqual(refusals('notGiven', other, 'Made-up: other reason'), []);
  });
  test('"Other" is the site’s concepts.otherReason, whatever its id', () => {
    const siteOther = 'made-up-other-reason-concept-id';
    assert.deepEqual(recordRefusals({ outcome: 'held', reason: siteOther, note: null, otherReason: siteOther, kind: 'scheduled' }), [
      { field: 'note', reason: 'required' },
    ]);
    assert.deepEqual(recordRefusals({ outcome: 'held', reason: other, note: null, otherReason: siteOther, kind: 'scheduled' }), []);
  });
});
