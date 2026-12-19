// Rules E1 to E3 and S1 to S2 of the spec, through what its interface gives
// `src/clinical/enrolment.ts`: currentEnrolment and recordedState. E4 (the records are the
// patient's, whatever their dates) has no function of its own: the other files hand in records
// dated before the enrolment, and the browser scenarios 7 and 14 read them.
// Pure: "today" is handed in. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { currentEnrolment, recordedState, st, today, type Enrolment } from './module.mts';

const enr = (id: string, enrolled: string, completed: string | null = null, states = [st('onTreatment', enrolled)]): Enrolment => ({
  id,
  enrolled,
  completed,
  states,
});

describe('E1: no enrolment', () => {
  test('none handed in: null (the page says the patient is not in the programme)', () => {
    assert.equal(currentEnrolment([], today), null);
  });
});

describe('E2: the enrolment used', () => {
  test('one: that one', () => {
    const e = enr('e1', '2026-10-01');
    assert.equal(currentEnrolment([e], today)?.enrolment.id, 'e1');
  });
  test('two open enrolments: the one with the latest date enrolled, whatever the list order', () => {
    const a = enr('older', '2026-03-01');
    const b = enr('newer', '2026-10-01');
    assert.equal(currentEnrolment([a, b], today)?.enrolment.id, 'newer');
    assert.equal(currentEnrolment([b, a], today)?.enrolment.id, 'newer');
  });
  test('two on the same date: the later in the list', () => {
    const a = enr('first', '2026-10-01');
    const b = enr('second', '2026-10-01');
    assert.equal(currentEnrolment([a, b], today)?.enrolment.id, 'second');
    assert.equal(currentEnrolment([b, a], today)?.enrolment.id, 'first');
  });
  test('a completed enrolment enrolled later wins over an open one enrolled earlier', () => {
    const open = enr('open', '2026-01-01');
    const done = enr('done', '2026-06-01', '2026-11-30');
    const r = currentEnrolment([done, open], today);
    assert.equal(r?.enrolment.id, 'done');
    assert.equal(r?.active, false);
  });
  test('the enrolment is handed back as it was given (its states included)', () => {
    const e = enr('e1', '2026-10-01', null, [st('onTreatment', '2026-10-01'), st('followUp', '2026-12-01')]);
    assert.deepEqual(currentEnrolment([e], today)?.enrolment, e);
  });
});

describe('E3: active or completed', () => {
  test('no date completed: active', () => assert.equal(currentEnrolment([enr('e', '2026-10-01')], today)?.active, true));
  test('completed after today (a date in the future): active', () => {
    assert.equal(currentEnrolment([enr('e', '2026-10-01', '2026-12-19')], today)?.active, true);
  });
  test('completed today: completed', () => assert.equal(currentEnrolment([enr('e', '2026-10-01', today)], today)?.active, false));
  test('completed before today (scenario 16: 14 Dec): completed', () => {
    assert.equal(currentEnrolment([enr('e', '2026-10-01', '2026-12-14')], today)?.active, false);
  });
});

describe('S2: the recorded status', () => {
  test('no state: none', () => assert.equal(recordedState([], today), null));
  test('one state: that one', () => {
    assert.deepEqual(recordedState([st('onTreatment', '2026-10-01')], today), st('onTreatment', '2026-10-01'));
  });
  test('the latest start date, whatever the list order (the backend lists them in no order)', () => {
    const a = st('onTreatment', '2026-10-01', '2026-12-18');
    const b = st('followUp', '2026-12-18');
    const c = st('palliativeCare', '2026-06-01', '2026-10-01');
    assert.deepEqual(recordedState([b, a, c], today), b);
    assert.deepEqual(recordedState([c, b, a], today), b);
  });
  test('a state starting today counts', () => assert.equal(recordedState([st('onTreatment', '2026-10-01', today), st('followUp', today)], today)?.status, 'followUp'));
  test('a state starting after today is not counted (the backend accepts one)', () => {
    const now = st('onTreatment', '2026-10-01', '2026-12-19');
    const later = st('followUp', '2026-12-19');
    assert.deepEqual(recordedState([now, later], today), now);
    assert.equal(recordedState([later], today), null);
  });
  test('two states on one day: the one with no end date (as the backend leaves a same-day change)', () => {
    const ended = st('onTreatment', '2026-12-10', '2026-12-10');
    const open = st('followUp', '2026-12-10');
    assert.deepEqual(recordedState([ended, open], today), open);
    assert.deepEqual(recordedState([open, ended], today), open);
  });
  test('two ended states on one day: the one with the later end date', () => {
    const early = st('onTreatment', '2026-12-01', '2026-12-01');
    const late = st('followUp', '2026-12-01', '2026-12-05');
    assert.deepEqual(recordedState([late, early], today), late);
    assert.deepEqual(recordedState([early, late], today), late);
  });
  test('the same start and the same end: the later in the list', () => {
    const a = st('onTreatment', '2026-12-01', '2026-12-05');
    const b = st('followUp', '2026-12-01', '2026-12-05');
    assert.deepEqual(recordedState([a, b], today), b);
    assert.deepEqual(recordedState([b, a], today), a);
  });
  test('scenario 16: Died, started and ended on 14 Dec, after On treatment', () => {
    const on = st('onTreatment', '2026-10-01', '2026-12-14');
    const died = st('died', '2026-12-14', '2026-12-14');
    assert.deepEqual(recordedState([on, died], today), died);
  });
});

describe('S1: a state not among the five counts as no state', () => {
  test('the only state is not among the five: none', () => assert.equal(recordedState([st(null, '2026-10-01')], today), null));
  test('a later state not among the five is passed over: the latest of the five is recorded', () => {
    const on = st('onTreatment', '2026-10-01');
    const unknown = st(null, '2026-11-01');
    assert.deepEqual(recordedState([on, unknown], today), on);
    assert.deepEqual(recordedState([unknown, on], today), on);
  });
});
