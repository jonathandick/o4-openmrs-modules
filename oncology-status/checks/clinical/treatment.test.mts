// Rules D1 to D3 and T1 to T7 of the spec (scenarios 4 to 13 as they bear on the diagnosis, the
// plan and its cycles; an incomplete plan; a cycle record with another answer; a deferral with no
// new date; more given than planned), through what its interface gives
// `src/clinical/treatment.ts`: GRACE_DAYS, currentDiagnosis, currentPlan, course and dueState.
// T8 is status.ts's showNext (status.test.mts). Pure: "today" is handed in.
// Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  GRACE_DAYS_RAW,
  addDays,
  ciel,
  courseOf,
  currentDiagnosis,
  currentPlan,
  deferred,
  dueState,
  dx,
  given,
  graceLine,
  medicationsUnavailable,
  other,
  plan,
  scenario7,
  scenario8,
  today,
  type Course,
  type CycleRecord,
} from './module.mts';

describe('GRACE_DAYS: the table of T7', () => {
  test("one line, { rule: 'T7', days: 3 }", () => {
    if (Array.isArray(GRACE_DAYS_RAW)) assert.equal(GRACE_DAYS_RAW.length, 1, 'one line');
    assert.deepEqual({ ...graceLine() }, { rule: 'T7', days: 3 });
  });
});

describe('D1 to D3: the current diagnosis', () => {
  test('D3: no diagnosis record: none', () => assert.equal(currentDiagnosis([]), null));
  test('D1: the record with the latest time, whatever the list order', () => {
    const first = dx('2026-12-18T10:00');
    const second = dx('2026-12-18T10:05', { diagnosisId: ciel(146825), diagnosisName: "Burkitt's lymphoma", stage: null });
    assert.equal(currentDiagnosis([first, second])?.id, second.id);
    assert.equal(currentDiagnosis([second, first])?.id, second.id);
  });
  test('D1: a day before is older than a minute later on the same day, and an earlier year is older', () => {
    const a = dx('2025-12-31T23:59');
    const b = dx('2026-01-01T00:00');
    assert.equal(currentDiagnosis([b, a])?.id, b.id);
  });
  test('D1: at the same time, the later in the list', () => {
    const a = dx('2026-12-18T10:00');
    const b = dx('2026-12-18T10:00', { diagnosisId: ciel(146825) });
    assert.equal(currentDiagnosis([a, b])?.id, b.id);
    assert.equal(currentDiagnosis([b, a])?.id, a.id);
  });
  test('D2: the record is handed back as it is (an answer not on the site list, no date, no stage, no note)', () => {
    const r = dx('2026-12-18T10:00', { diagnosisId: 'made-up-answer', diagnosisName: 'Made-up answer', diagnosed: null, stage: null, note: null });
    assert.deepEqual(currentDiagnosis([r]), r);
  });
});

describe('T1: the current plan', () => {
  test('no plan record: none', () => assert.equal(currentPlan([]), null));
  test('the complete one with the latest time, whatever the list order', () => {
    const a = plan('2026-10-01T09:00');
    const b = plan('2026-12-18T10:00', { name: 'Made-up plan B', intent: 'palliative', cycles: 4, lengthDays: 28 });
    assert.equal(currentPlan([a, b])?.id, b.id);
    assert.equal(currentPlan([b, a])?.id, b.id);
  });
  test('at the same time, the later in the list', () => {
    const a = plan('2026-12-18T10:00');
    const b = plan('2026-12-18T10:00', { name: 'Made-up plan B' });
    assert.equal(currentPlan([a, b])?.id, b.id);
    assert.equal(currentPlan([b, a])?.id, a.id);
  });
  const incomplete: [string, Parameters<typeof plan>[1]][] = [
    ['no intent', { intent: null }],
    ['no number of cycles', { cycles: null }],
    ['0 cycles', { cycles: 0 }],
    ['1.5 cycles (not a whole number)', { cycles: 1.5 }],
    ['no cycle length', { lengthDays: null }],
    ['a cycle length of 0', { lengthDays: 0 }],
    ['a cycle length of 2.5 (not a whole number)', { lengthDays: 2.5 }],
  ];
  for (const [what, x] of incomplete) {
    test(`an incomplete plan record (${what}) is ignored, though it is later`, () => {
      const complete = plan('2026-10-01T09:00');
      const later = plan('2026-12-01T09:00', { name: 'Made-up incomplete plan', ...x });
      assert.equal(currentPlan([complete, later])?.id, complete.id);
      assert.equal(currentPlan([later]), null);
    });
  }
  test('1 cycle of 1 day is complete (the lowest whole numbers T1 takes)', () => {
    const p = plan('2026-12-01T09:00', { cycles: 1, lengthDays: 1 });
    assert.equal(currentPlan([p])?.id, p.id);
  });
});

describe('dueState (T7)', () => {
  test('before the due date: not yet due', () => {
    assert.deepEqual({ ...dueState('2026-12-31', today) }, { dueState: 'notYetDue', daysLate: null });
    assert.deepEqual({ ...dueState('2026-12-19', today) }, { dueState: 'notYetDue', daysLate: null });
  });
  test('on the due date: due', () => assert.deepEqual({ ...dueState(today, today) }, { dueState: 'due', daysLate: null }));
  test('1, 2 and 3 days after it: due (both ends included)', () => {
    for (const d of [1, 2, 3]) assert.deepEqual({ ...dueState(addDays(today, -d), today) }, { dueState: 'due', daysLate: null }, `${String(d)} days after`);
  });
  test('the 4th day after it: overdue, 4 days late (scenario 8: due 14 Dec)', () => {
    assert.deepEqual({ ...dueState('2026-12-14', today) }, { dueState: 'overdue', daysLate: 4 });
  });
  test('scenario 8: due 15 Dec, today 18 Dec: due', () => assert.deepEqual({ ...dueState('2026-12-15', today) }, { dueState: 'due', daysLate: null }));
  test('scenario 13: due 5 Nov, today 18 Dec: overdue, 43 days', () => {
    assert.deepEqual({ ...dueState('2026-11-05', today) }, { dueState: 'overdue', daysLate: 43 });
  });
  test('calendar days across a year end and a leap day', () => {
    assert.deepEqual({ ...dueState('2026-12-30', '2027-01-02') }, { dueState: 'due', daysLate: null });
    assert.deepEqual({ ...dueState('2026-12-30', '2027-01-03') }, { dueState: 'overdue', daysLate: 4 });
    assert.deepEqual({ ...dueState('2028-02-27', '2028-03-02') }, { dueState: 'overdue', daysLate: 4 });
    assert.deepEqual({ ...dueState('2028-02-28', '2028-03-02') }, { dueState: 'due', daysLate: null });
  });
});

/** What the page reads of a course: everything but the records themselves. */
const shape = (c: Course) => ({
  given: c.given,
  planned: c.planned,
  last: c.last,
  complete: c.complete,
  moreThanPlanned: c.moreThanPlanned,
  next: c.next && { number: c.next.number, due: c.next.due, dueState: c.next.dueState, daysLate: c.next.daysLate, deferral: c.next.deferral?.id ?? null },
  rows: c.rows.map((r) => [r.record.id, r.day, r.number]),
});

describe('course: no plan (T1)', () => {
  test('the empty course, whatever cycle records there are', () => {
    const empty = { rows: [], given: 0, planned: 0, last: null, complete: false, moreThanPlanned: false, next: null };
    assert.deepEqual({ ...courseOf(null, []) }, empty);
    assert.deepEqual({ ...courseOf(null, [given('2026-12-01')]) }, empty);
  });
});

describe('course: the scenarios', () => {
  test('scenario 5: a plan set today, no cycle: n = 0, cycle 1 next with no due date', () => {
    assert.deepEqual(shape(courseOf(plan('2026-12-18T10:00'), [])), {
      given: 0,
      planned: 6,
      last: null,
      complete: false,
      moreThanPlanned: false,
      next: { number: 1, due: null, dueState: null, daysLate: null, deferral: null },
      rows: [],
    });
  });
  test('scenario 6: cycle 1 given today: cycle 2 due 8 Jan 2027, not yet due', () => {
    const c = given('2026-12-18T10:00', { ecog: 1 });
    assert.deepEqual(shape(courseOf(plan('2026-12-18T10:00'), [c])), {
      given: 1,
      planned: 6,
      last: '2026-12-18',
      complete: false,
      moreThanPlanned: false,
      next: { number: 2, due: '2027-01-08', dueState: 'notYetDue', daysLate: null, deferral: null },
      rows: [[c.id, '2026-12-18', 1]],
    });
  });
  test('scenario 7: cycle 4 of 6, last 10 Dec, cycle 5 due 31 Dec; the deferral before the last given is listed, not used', () => {
    const s = scenario7();
    const [c1, c2, c3, d, c4] = s.cycles as [CycleRecord, CycleRecord, CycleRecord, CycleRecord, CycleRecord];
    assert.deepEqual(shape(courseOf(s.plan, s.cycles)), {
      given: 4,
      planned: 6,
      last: '2026-12-10',
      complete: false,
      moreThanPlanned: false,
      next: { number: 5, due: '2026-12-31', dueState: 'notYetDue', daysLate: null, deferral: null },
      rows: [
        [c1.id, '2026-10-01', 1],
        [c2.id, '2026-10-22', 2],
        [c3.id, '2026-11-12', 3],
        [d.id, '2026-12-03', null],
        [c4.id, '2026-12-10', 4],
      ],
    });
  });
  test('scenario 7: the rows hold the records themselves (reason, new date, ECOG, who)', () => {
    const s = scenario7();
    const rows = courseOf(s.plan, s.cycles).rows;
    assert.deepEqual(rows[3]?.record, s.cycles[3]);
    assert.deepEqual(rows[4]?.record, s.cycles[4]);
  });
  test('scenario 7 handed in out of order: the same rows, in order of time', () => {
    const s = scenario7();
    const shuffled = [s.cycles[4], s.cycles[2], s.cycles[0], s.cycles[3], s.cycles[1]] as CycleRecord[];
    assert.deepEqual(shape(courseOf(s.plan, shuffled)), shape(courseOf(s.plan, s.cycles)));
  });
  test('scenario 8: given 1 Oct, 22 Oct, 23 Nov: cycle 4 due 14 Dec, overdue, 4 days', () => {
    const s = scenario8();
    const c = courseOf(s.plan, s.cycles);
    assert.equal(c.given, 3);
    assert.equal(c.last, '2026-11-23');
    assert.deepEqual(shape(c).next, { number: 4, due: '2026-12-14', dueState: 'overdue', daysLate: 4, deferral: null });
  });
  test('scenario 8: the last given on 24 Nov instead: due 15 Dec, due', () => {
    const p = plan('2026-10-01T09:00');
    const c = courseOf(p, [given('2026-10-01'), given('2026-10-22'), given('2026-11-24')]);
    assert.deepEqual(shape(c).next, { number: 4, due: '2026-12-15', dueState: 'due', daysLate: null, deferral: null });
  });
  test('scenario 9: a deferral on 15 Dec to 21 Dec sets the due date: 21 Dec, not yet due, with the deferral', () => {
    const s = scenario8();
    const d = deferred('2026-12-15', '2026-12-21', { reasonId: medicationsUnavailable, reasonName: 'Medications unavailable' });
    const c = courseOf(s.plan, [...s.cycles, d]);
    assert.equal(c.given, 3);
    assert.deepEqual(shape(c).next, { number: 4, due: '2026-12-21', dueState: 'notYetDue', daysLate: null, deferral: d.id });
    assert.deepEqual(c.next?.deferral, d);
    assert.deepEqual(c.rows.map((r) => r.number), [1, 2, 3, null]);
  });
  test('scenario 10: a deferral today to 22 Dec: cycle 4 due 22 Dec', () => {
    const s = scenario8();
    const d = deferred('2026-12-18T10:00', '2026-12-22', { reasonId: other, reasonName: 'Other', note: 'Made-up: patient travelling' });
    assert.deepEqual(shape(courseOf(s.plan, [...s.cycles, d])).next, { number: 4, due: '2026-12-22', dueState: 'notYetDue', daysLate: null, deferral: d.id });
  });
  test('scenario 11: a plan of 3 cycles with three given: complete, no next cycle', () => {
    const p = plan('2026-10-01T09:00', { cycles: 3 });
    const c = courseOf(p, [given('2026-10-01'), given('2026-10-22'), given('2026-11-12')]);
    assert.deepEqual(
      { given: c.given, planned: c.planned, last: c.last, complete: c.complete, moreThanPlanned: c.moreThanPlanned, next: c.next },
      { given: 3, planned: 3, last: '2026-11-12', complete: true, moreThanPlanned: false, next: null },
    );
  });
  test('scenario 12: a new plan today restarts the count; the old cycles are not listed', () => {
    const s = scenario7();
    const b = plan('2026-12-18T10:00', { name: 'Made-up plan B', intent: 'palliative', cycles: 4, lengthDays: 28 });
    assert.deepEqual(shape(courseOf(b, s.cycles)), {
      given: 0,
      planned: 4,
      last: null,
      complete: false,
      moreThanPlanned: false,
      next: { number: 1, due: null, dueState: null, daysLate: null, deferral: null },
      rows: [],
    });
  });
  test('scenario 13: given 1 Oct and 15 Oct: cycle 3 due 5 Nov, overdue, 43 days', () => {
    const c = courseOf(plan('2026-10-01T09:00'), [given('2026-10-01'), given('2026-10-15')]);
    assert.deepEqual(shape(c).next, { number: 3, due: '2026-11-05', dueState: 'overdue', daysLate: 43, deferral: null });
  });
});

describe('course: T2 and T3, which records count', () => {
  test('T2: a cycle record with another answer is ignored: not listed, not counted', () => {
    const p = plan('2026-10-01T09:00');
    const odd = given('2026-10-22', { outcome: null });
    const c = courseOf(p, [given('2026-10-01'), odd, given('2026-11-12')]);
    assert.equal(c.given, 2);
    assert.deepEqual(c.rows.map((r) => r.record.id).includes(odd.id), false);
    assert.equal(c.rows.length, 2);
    assert.equal(c.last, '2026-11-12');
    assert.equal(c.next?.due, '2026-12-03');
  });
  test('T3: cycle records before the plan day belong to an earlier plan', () => {
    const p = plan('2026-11-01T09:00');
    const early = given('2026-10-31T23:59');
    const c = courseOf(p, [given('2026-10-01'), early, given('2026-11-05')]);
    assert.equal(c.given, 1);
    assert.deepEqual(c.rows.map((r) => r.number), [1]);
    assert.equal(c.last, '2026-11-05');
  });
  test('T3: a cycle on the plan day counts, even at an earlier time of that day', () => {
    const p = plan('2026-12-01T15:00');
    const c = courseOf(p, [given('2026-12-01T08:00')]);
    assert.equal(c.given, 1);
    assert.equal(c.last, '2026-12-01');
  });
  test('T4: cycles at the same time are numbered in list order', () => {
    const p = plan('2026-10-01T09:00');
    const a = given('2026-10-01T10:00');
    const b = given('2026-10-01T10:00');
    assert.deepEqual(courseOf(p, [a, b]).rows.map((r) => [r.record.id, r.number]), [[a.id, 1], [b.id, 2]]);
    assert.deepEqual(courseOf(p, [b, a]).rows.map((r) => [r.record.id, r.number]), [[b.id, 1], [a.id, 2]]);
  });
  test("T2: a record's day is the day of its time", () => {
    const p = plan('2026-10-01T09:00');
    assert.deepEqual(courseOf(p, [given('2026-11-30T23:59')]).rows.map((r) => r.day), ['2026-11-30']);
  });
});

describe('course: T4 to T6, the count and the next cycle', () => {
  test('T4: more given than planned: n > N, complete, more than planned, no next cycle', () => {
    const p = plan('2026-10-01T09:00', { cycles: 3 });
    const c = courseOf(p, [given('2026-10-01'), given('2026-10-22'), given('2026-11-12'), given('2026-12-03')]);
    assert.equal(c.given, 4);
    assert.equal(c.planned, 3);
    assert.equal(c.complete, true);
    assert.equal(c.moreThanPlanned, true);
    assert.equal(c.next, null);
    assert.deepEqual(c.rows.map((r) => r.number), [1, 2, 3, 4]);
  });
  test('T4: one short of the plan: not complete', () => {
    const p = plan('2026-10-01T09:00', { cycles: 3 });
    const c = courseOf(p, [given('2026-10-01'), given('2026-10-22')]);
    assert.equal(c.complete, false);
    assert.equal(c.moreThanPlanned, false);
    assert.equal(c.next?.number, 3);
  });
  test('T6: before cycle 1, a deferral with a new date sets its due date', () => {
    const p = plan('2026-12-01T09:00');
    const d = deferred('2026-12-02', '2026-12-09');
    const c = courseOf(p, [d]);
    assert.equal(c.given, 0);
    assert.deepEqual(shape(c).next, { number: 1, due: '2026-12-09', dueState: 'overdue', daysLate: 9, deferral: d.id });
    assert.deepEqual(c.rows.map((r) => [r.record.id, r.number]), [[d.id, null]]);
  });
  test('T6: before cycle 1, the latest of two deferrals sets the due date', () => {
    const p = plan('2026-12-01T09:00');
    const d1 = deferred('2026-12-02', '2026-12-09');
    const d2 = deferred('2026-12-09', '2026-12-20');
    const c = courseOf(p, [d2, d1]);
    assert.deepEqual(shape(c).next, { number: 1, due: '2026-12-20', dueState: 'notYetDue', daysLate: null, deferral: d2.id });
  });
  test('T6: a deferral with no new date counts as no deferral for the due date, and is still listed', () => {
    const p = plan('2026-10-01T09:00');
    const g = given('2026-11-30');
    const d = deferred('2026-12-10', null);
    const c = courseOf(p, [g, d]);
    assert.deepEqual(shape(c).next, { number: 2, due: '2026-12-21', dueState: 'notYetDue', daysLate: null, deferral: null });
    assert.deepEqual(c.rows.map((r) => [r.record.id, r.number]), [[g.id, 1], [d.id, null]]);
  });
  test('T6: before cycle 1, a deferral with no new date leaves no due date', () => {
    const p = plan('2026-12-01T09:00');
    const c = courseOf(p, [deferred('2026-12-02', null)]);
    assert.deepEqual(shape(c).next, { number: 1, due: null, dueState: null, daysLate: null, deferral: null });
    assert.equal(c.rows.length, 1);
  });
  test('T6: of two deferrals after the last given, the latest sets the due date', () => {
    const p = plan('2026-10-01T09:00');
    const d1 = deferred('2026-12-08', '2026-12-15');
    const d2 = deferred('2026-12-15', '2026-12-22');
    const c = courseOf(p, [given('2026-11-17'), d1, d2]);
    assert.deepEqual(shape(c).next, { number: 2, due: '2026-12-22', dueState: 'notYetDue', daysLate: null, deferral: d2.id });
  });
  test('T6: a deferral on the same day as the last given cycle, at a later time, sets the due date (F5 allows it)', () => {
    const p = plan('2026-10-01T09:00');
    const d = deferred('2026-12-10T11:00', '2026-12-24');
    const c = courseOf(p, [given('2026-12-10T10:00'), d]);
    assert.equal(c.next?.due, '2026-12-24');
    assert.equal(c.next?.deferral?.id, d.id);
  });
  test('T5: the last cycle is the last given, not a later deferral', () => {
    const p = plan('2026-10-01T09:00');
    const c = courseOf(p, [given('2026-11-30'), deferred('2026-12-10', '2026-12-24')]);
    assert.equal(c.last, '2026-11-30');
  });
  test('T6: the due date counts from the day given, across a month end (30 Nov + 21 = 21 Dec)', () => {
    const p = plan('2026-10-01T09:00', { lengthDays: 21 });
    assert.equal(courseOf(p, [given('2026-11-30T23:00')]).next?.due, '2026-12-21');
  });
  test('T6: other cycle lengths (7 and 90 days)', () => {
    assert.equal(courseOf(plan('2026-10-01T09:00', { lengthDays: 7 }), [given('2026-12-14')]).next?.due, '2026-12-21');
    assert.equal(courseOf(plan('2026-10-01T09:00', { lengthDays: 90 }), [given('2026-12-14')]).next?.due, '2027-03-14');
  });
  test('T7 inside the course: due today is due; 3 days ago due; 4 days ago overdue', () => {
    const p = plan('2026-10-01T09:00', { lengthDays: 21 });
    assert.deepEqual(shape(courseOf(p, [given('2026-11-27')])).next?.dueState, 'due');
    assert.deepEqual(shape(courseOf(p, [given('2026-11-24')])).next?.dueState, 'due');
    assert.deepEqual(shape(courseOf(p, [given('2026-11-23')])).next?.daysLate, 4);
  });
  test('the course reads "today" as handed in, not the clock', () => {
    const s = scenario8();
    assert.equal(courseOf(s.plan, s.cycles, '2026-12-10').next?.dueState, 'notYetDue');
    assert.equal(courseOf(s.plan, s.cycles, '2026-12-17').next?.dueState, 'due');
  });
});
