// Rules F1 to F6 of the spec (scenarios 3, 4, 5, 10, 11, 12, 15, 16 and 17 as they bear on what is
// offered and what is refused), through what its interface gives `src/clinical/forms.ts`: offers,
// recordTime, diagnosisRefusals, planRefusals, cycleRefusals and statusRefusals. The order of the
// refusals in a list is not checked; one refusal per field is (see ../README.md).
// Pure: "today" and "now" are handed in. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  courseOf,
  cycleRefusals,
  diagnosisRefusals,
  given,
  now,
  offers,
  other,
  neutropaenia,
  plan,
  planRefusals,
  recordTime,
  refusal,
  scenario7,
  sorted,
  st,
  statusRefusals,
  today,
  type Course,
  type Offers,
  type PlanRecord,
  type Refusal,
  type Shown,
  type Status,
} from './module.mts';

const none: Offers = { diagnosis: false, plan: false, cycle: false, status: false };
const s7 = scenario7();
const midCourse = courseOf(s7.plan, s7.cycles);
const noPlan = courseOf(null, []);
const plain = (o: Offers): Offers => ({ diagnosis: o.diagnosis, plan: o.plan, cycle: o.cycle, status: o.status });
const offered = (x: { active?: boolean; status?: Shown; recorded?: Status | null; plan?: PlanRecord | null; course?: Course }): Offers =>
  plain(
    offers({
      active: x.active ?? true,
      status: x.status ?? 'onTreatment',
      recorded: x.recorded === undefined ? 'onTreatment' : x.recorded,
      plan: x.plan === undefined ? s7.plan : x.plan,
      course: x.course ?? midCourse,
    }),
  );

describe('F1: what is offered', () => {
  test('E1: no enrolment (active false): nothing', () => {
    assert.deepEqual(offered({ active: false, status: 'notRecorded', recorded: null, plan: null, course: noPlan }), none);
  });
  test('scenario 16: a completed enrolment (Died): nothing', () => {
    assert.deepEqual(offered({ active: false, status: 'died', recorded: 'died' }), none);
  });
  test('a completed enrolment, On treatment recorded, with a plan mid-course: nothing', () => {
    assert.deepEqual(offered({ active: false }), none);
  });
  test('scenario 3: no state and no plan: Change status, Set diagnosis, Set plan; not Record a cycle', () => {
    assert.deepEqual(offered({ status: 'notRecorded', recorded: null, plan: null, course: noPlan }), {
      diagnosis: true,
      plan: true,
      cycle: false,
      status: true,
    });
  });
  test('scenario 7: On treatment, a plan, cycle 4 of 6: all four', () => {
    assert.deepEqual(offered({}), { diagnosis: true, plan: true, cycle: true, status: true });
  });
  test('scenario 5: a plan, no cycle given, no status recorded: all four', () => {
    const p = plan('2026-12-18T10:00');
    assert.deepEqual(offered({ status: 'notRecorded', recorded: null, plan: p, course: courseOf(p, []) }), {
      diagnosis: true,
      plan: true,
      cycle: true,
      status: true,
    });
  });
  test('scenario 11: all cycles given: not Record a cycle', () => {
    const p = plan('2026-10-01T09:00', { cycles: 3 });
    const c = courseOf(p, [given('2026-10-01'), given('2026-10-22'), given('2026-11-12')]);
    assert.deepEqual(offered({ plan: p, course: c }), { diagnosis: true, plan: true, cycle: false, status: true });
  });
  test('scenario 15: In follow-up recorded, a plan mid-course: not Record a cycle', () => {
    assert.deepEqual(offered({ status: 'followUp', recorded: 'followUp' }), { diagnosis: true, plan: true, cycle: false, status: true });
  });
  test('Palliative care or Lost to follow-up recorded: not Record a cycle', () => {
    for (const s of ['palliativeCare', 'lostToFollowUp'] as const) {
      assert.deepEqual(offered({ status: s, recorded: s }), { diagnosis: true, plan: true, cycle: false, status: true }, s);
    }
  });
  test('scenario 13: On treatment recorded, lost to follow-up worked out: all four', () => {
    assert.deepEqual(offered({ status: 'lostToFollowUp', recorded: 'onTreatment' }), { diagnosis: true, plan: true, cycle: true, status: true });
  });
  test('scenario 17: the person marked dead, On treatment recorded: Change status only', () => {
    assert.deepEqual(offered({ status: 'died', recorded: 'onTreatment' }), { diagnosis: false, plan: false, cycle: false, status: true });
  });
  test('Died recorded on an enrolment still active (completed after today): Change status only', () => {
    assert.deepEqual(offered({ status: 'died', recorded: 'died' }), { diagnosis: false, plan: false, cycle: false, status: true });
  });
});

describe('F2: the time saved', () => {
  test('today: now, to the minute', () => assert.equal(recordTime(today, now), '2026-12-18T10:00'));
  test('today at another minute: that minute', () => assert.equal(recordTime(today, '2026-12-18T16:47'), '2026-12-18T16:47'));
  test('a day before today: 12:00 on that day', () => {
    assert.equal(recordTime('2026-12-17', now), '2026-12-17T12:00');
    assert.equal(recordTime('2026-09-30', now), '2026-09-30T12:00');
  });
});

const cervix = '116023AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const dxR = (x: Partial<Parameters<typeof diagnosisRefusals>[0]>): Refusal[] =>
  sorted(
    diagnosisRefusals({
      diagnosis: x.diagnosis === undefined ? cervix : x.diagnosis,
      diagnosed: x.diagnosed === undefined ? '2026-09-02' : x.diagnosed,
      note: x.note === undefined ? 'Made-up: IIB on examination' : x.note,
      today: x.today ?? today,
    }),
  );

describe('F3: Set diagnosis, refused', () => {
  test('scenario 4: all given: nothing refused', () => assert.deepEqual(dxR({}), []));
  test('stage and note are optional: no note', () => assert.deepEqual(dxR({ note: null }), []));
  test('the diagnosis missing', () => assert.deepEqual(dxR({ diagnosis: null }), [refusal('diagnosis', 'required')]));
  test('the date of diagnosis missing', () => assert.deepEqual(dxR({ diagnosed: null }), [refusal('diagnosed', 'required')]));
  test('scenario 4: the date of diagnosis 19 Dec 2026, after today: future', () => {
    assert.deepEqual(dxR({ diagnosed: '2026-12-19' }), [refusal('diagnosed', 'future')]);
  });
  test('the date of diagnosis today: accepted', () => assert.deepEqual(dxR({ diagnosed: today }), []));
  test('a note of 255 characters: accepted; 256: too long', () => {
    assert.deepEqual(dxR({ note: 'x'.repeat(255) }), []);
    assert.deepEqual(dxR({ note: 'x'.repeat(256) }), [refusal('note', 'tooLong')]);
  });
  test('everything missing at once: each named', () => {
    assert.deepEqual(dxR({ diagnosis: null, diagnosed: null, note: null }), sorted([refusal('diagnosis', 'required'), refusal('diagnosed', 'required')]));
  });
  test('reads "today" as handed in', () => assert.deepEqual(dxR({ diagnosed: '2026-12-19', today: '2026-12-19' }), []));
});

const current = plan('2026-10-01T09:00');
const planR = (x: Partial<Parameters<typeof planRefusals>[0]>): Refusal[] =>
  sorted(
    planRefusals({
      name: x.name === undefined ? 'Made-up plan A' : x.name,
      intent: x.intent === undefined ? 'curative' : x.intent,
      cycles: x.cycles === undefined ? '6' : x.cycles,
      length: x.length === undefined ? '21' : x.length,
      date: x.date === undefined ? today : x.date,
      current: x.current === undefined ? null : x.current,
      today: x.today ?? today,
    }),
  );

describe('F4: Set plan, refused', () => {
  test('scenario 5: all given, no plan current: nothing refused', () => assert.deepEqual(planR({}), []));
  test('scenario 12: Made-up plan B, palliative, 4 × 28, today, over plan A: nothing refused', () => {
    assert.deepEqual(planR({ name: 'Made-up plan B', intent: 'palliative', cycles: '4', length: '28', current }), []);
  });
  test('the name missing, empty or blank after trimming', () => {
    for (const name of [null, '', '   ']) assert.deepEqual(planR({ name }), [refusal('name', 'required')], JSON.stringify(name));
  });
  test('a name of 100 characters: accepted; 101: too long', () => {
    assert.deepEqual(planR({ name: 'p'.repeat(100) }), []);
    assert.deepEqual(planR({ name: 'p'.repeat(101) }), [refusal('name', 'tooLong')]);
  });
  test('the intent missing', () => assert.deepEqual(planR({ intent: null }), [refusal('intent', 'required')]));
  test('the number of cycles missing', () => {
    assert.deepEqual(planR({ cycles: null }), [refusal('cycles', 'required')]);
    assert.deepEqual(planR({ cycles: '' }), [refusal('cycles', 'required')]);
  });
  test('scenario 5: 0 or 31 cycles: out of range', () => {
    assert.deepEqual(planR({ cycles: '0' }), [refusal('cycles', 'range')]);
    assert.deepEqual(planR({ cycles: '31' }), [refusal('cycles', 'range')]);
  });
  test('1 and 30 cycles: accepted', () => {
    assert.deepEqual(planR({ cycles: '1' }), []);
    assert.deepEqual(planR({ cycles: '30' }), []);
  });
  test('cycles not a whole number (2.5, -3, "six"): out of range', () => {
    for (const cycles of ['2.5', '-3', 'six']) assert.deepEqual(planR({ cycles }), [refusal('cycles', 'range')], cycles);
  });
  test('the cycle length missing', () => {
    assert.deepEqual(planR({ length: null }), [refusal('length', 'required')]);
    assert.deepEqual(planR({ length: '' }), [refusal('length', 'required')]);
  });
  test('scenario 5: a length of 6 or 91 days: out of range', () => {
    assert.deepEqual(planR({ length: '6' }), [refusal('length', 'range')]);
    assert.deepEqual(planR({ length: '91' }), [refusal('length', 'range')]);
  });
  test('7 and 90 days: accepted', () => {
    assert.deepEqual(planR({ length: '7' }), []);
    assert.deepEqual(planR({ length: '90' }), []);
  });
  test('a length not a whole number (21.5, "three weeks"): out of range', () => {
    for (const length of ['21.5', 'three weeks']) assert.deepEqual(planR({ length }), [refusal('length', 'range')], length);
  });
  test('the start date missing', () => assert.deepEqual(planR({ date: null }), [refusal('date', 'required')]));
  test('the start date after today: future', () => assert.deepEqual(planR({ date: '2026-12-19' }), [refusal('date', 'future')]));
  test('scenario 12: 30 Sep, before the current plan day (1 Oct): before the current plan', () => {
    assert.deepEqual(planR({ date: '2026-09-30', current }), [refusal('date', 'beforeCurrent')]);
  });
  test('the same day as the current plan: accepted', () => assert.deepEqual(planR({ date: '2026-10-01', current }), []));
  test('with no current plan, any past day is accepted', () => assert.deepEqual(planR({ date: '2025-01-01' }), []));
  test('everything missing at once: each named', () => {
    assert.deepEqual(
      planR({ name: null, intent: null, cycles: null, length: null, date: null }),
      sorted([
        refusal('name', 'required'),
        refusal('intent', 'required'),
        refusal('cycles', 'required'),
        refusal('length', 'required'),
        refusal('date', 'required'),
      ]),
    );
  });
});

const p8 = plan('2026-10-01T09:00');
const cyR = (x: Partial<Parameters<typeof cycleRefusals>[0]>): Refusal[] =>
  sorted(
    cycleRefusals({
      outcome: x.outcome === undefined ? 'given' : x.outcome,
      date: x.date === undefined ? today : x.date,
      reason: x.reason === undefined ? null : x.reason,
      newDate: x.newDate === undefined ? null : x.newDate,
      note: x.note === undefined ? null : x.note,
      otherReason: x.otherReason ?? other,
      plan: x.plan ?? p8,
      last: x.last === undefined ? '2026-11-23' : x.last,
      today: x.today ?? today,
    }),
  );
const deferredR = (x: Partial<Parameters<typeof cycleRefusals>[0]>): Refusal[] =>
  cyR({ outcome: 'deferred', reason: neutropaenia, newDate: '2026-12-22', ...x });

describe('F5: Record a cycle, refused', () => {
  test('scenario 6: Given today, nothing else: nothing refused', () => assert.deepEqual(cyR({ last: null, plan: plan('2026-12-18T10:00') }), []));
  test('the outcome missing', () => assert.deepEqual(cyR({ outcome: null, last: null }), [refusal('outcome', 'required')]));
  test('the date missing', () => assert.deepEqual(cyR({ date: null }), [refusal('date', 'required')]));
  test('scenario 10: 19 Dec, after today: future', () => assert.deepEqual(cyR({ date: '2026-12-19' }), [refusal('date', 'future')]));
  test('scenario 10: 30 Sep, before the plan (1 Oct), and so before the last cycle too: before the plan, alone', () => {
    assert.deepEqual(cyR({ date: '2026-09-30' }), [refusal('date', 'beforePlan')]);
  });
  test('before the plan with no cycle given yet: before the plan', () => {
    assert.deepEqual(cyR({ date: '2026-09-30', last: null }), [refusal('date', 'beforePlan')]);
  });
  test('the plan day itself: accepted', () => assert.deepEqual(cyR({ date: '2026-10-01', last: null }), []));
  test('scenario 10: Given on 23 Nov, the last cycle day: not after the last cycle', () => {
    assert.deepEqual(cyR({ date: '2026-11-23' }), [refusal('date', 'beforeLast')]);
  });
  test('Given before the last cycle day: not after it', () => assert.deepEqual(cyR({ date: '2026-11-20' }), [refusal('date', 'beforeLast')]));
  test('Given the day after the last cycle: accepted', () => assert.deepEqual(cyR({ date: '2026-11-24' }), []));
  test('Deferred on the last cycle day: accepted', () => assert.deepEqual(deferredR({ date: '2026-11-23', newDate: '2026-12-14' }), []));
  test('Deferred the day before the last cycle: before the last', () => {
    assert.deepEqual(deferredR({ date: '2026-11-22', newDate: '2026-12-14' }), [refusal('date', 'beforeLast')]);
  });
  test('Deferred with a reason and a new date after the date: nothing refused', () => assert.deepEqual(deferredR({}), []));
  test('Deferred: the reason missing', () => assert.deepEqual(deferredR({ reason: null }), [refusal('reason', 'required')]));
  test('Deferred: the new date missing', () => assert.deepEqual(deferredR({ newDate: null }), [refusal('newDate', 'required')]));
  test('Deferred: the new date the same as the date: not after it', () => {
    assert.deepEqual(deferredR({ newDate: today }), [refusal('newDate', 'notAfter')]);
  });
  test('Deferred: the new date the day after the date: accepted', () => assert.deepEqual(deferredR({ newDate: '2026-12-19' }), []));
  test('scenario 10: Deferred today, Other, new date 15 Dec, no note: the new date not after, the note required', () => {
    assert.deepEqual(deferredR({ reason: other, newDate: '2026-12-15', note: null }), sorted([refusal('newDate', 'notAfter'), refusal('note', 'required')]));
  });
  test('scenario 10: then new date 22 Dec and a note: nothing refused', () => {
    assert.deepEqual(deferredR({ reason: other, newDate: '2026-12-22', note: 'Made-up: patient travelling' }), []);
  });
  test('Other with an empty note: the note required', () => {
    assert.deepEqual(deferredR({ reason: other, note: '' }), [refusal('note', 'required')]);
  });
  test('another reason with no note: accepted (optional)', () => assert.deepEqual(deferredR({ reason: neutropaenia, note: null }), []));
  test('the otherReason handed in is the one checked (a site with another "Other")', () => {
    assert.deepEqual(deferredR({ reason: 'site-other', otherReason: 'site-other', note: null }), [refusal('note', 'required')]);
    assert.deepEqual(deferredR({ reason: other, otherReason: 'site-other', note: null }), []);
  });
  test('a note of 255 characters: accepted; 256: too long (Given or Deferred)', () => {
    assert.deepEqual(cyR({ note: 'n'.repeat(255) }), []);
    assert.deepEqual(cyR({ note: 'n'.repeat(256) }), [refusal('note', 'tooLong')]);
    assert.deepEqual(deferredR({ reason: other, note: 'n'.repeat(256) }), [refusal('note', 'tooLong')]);
  });
  test('Given: no reason and no new date are asked for', () => assert.deepEqual(cyR({ reason: null, newDate: null }), []));
  test('Deferred with nothing else: the reason and the new date named', () => {
    assert.deepEqual(cyR({ outcome: 'deferred', reason: null, newDate: null }), sorted([refusal('reason', 'required'), refusal('newDate', 'required')]));
  });
  test('reads "today" as handed in', () => assert.deepEqual(cyR({ date: '2026-12-19', today: '2026-12-19' }), []));
});

const onTreatment = st('onTreatment', '2026-10-01');
const stR = (x: Partial<Parameters<typeof statusRefusals>[0]>): Refusal[] =>
  sorted(
    statusRefusals({
      status: x.status === undefined ? 'followUp' : x.status,
      date: x.date === undefined ? today : x.date,
      recorded: x.recorded === undefined ? onTreatment : x.recorded,
      today: x.today ?? today,
    }),
  );

describe('F6: Change status, refused', () => {
  test('scenario 15: In follow-up today, from On treatment: nothing refused', () => assert.deepEqual(stR({}), []));
  test('scenario 16: Died on 14 Dec: nothing refused', () => assert.deepEqual(stR({ status: 'died', date: '2026-12-14' }), []));
  test('the status missing', () => assert.deepEqual(stR({ status: null }), [refusal('status', 'required')]));
  test('the date missing', () => assert.deepEqual(stR({ date: null }), [refusal('date', 'required')]));
  test('scenario 15: 19 Dec, after today: future', () => {
    assert.deepEqual(stR({ status: 'palliativeCare', date: '2026-12-19', recorded: st('followUp', today) }), [refusal('date', 'future')]);
  });
  test('scenario 15: 30 Nov, before the recorded status started (18 Dec): before the current', () => {
    assert.deepEqual(stR({ status: 'palliativeCare', date: '2026-11-30', recorded: st('followUp', today) }), [refusal('date', 'beforeCurrent')]);
  });
  test('the same day as the recorded status started: accepted', () => {
    assert.deepEqual(stR({ status: 'palliativeCare', date: today, recorded: st('followUp', today) }), []);
    assert.deepEqual(stR({ date: '2026-10-01' }), []);
  });
  test('no recorded status: any day up to today is accepted', () => {
    assert.deepEqual(stR({ recorded: null, status: 'onTreatment', date: '2025-01-01' }), []);
  });
  test('reads "today" as handed in', () => assert.deepEqual(stR({ date: '2026-12-19', today: '2026-12-19' }), []));
});
