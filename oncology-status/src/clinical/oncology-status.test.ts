import { describe, expect, it } from 'vitest';
import { currentEnrolment, recordedState } from './enrolment.ts';
import { cycleRefusals, diagnosisRefusals, offers, planRefusals, recordTime, statusRefusals } from './forms.ts';
import { ECOG_GRADES, latestEcog } from './performance.ts';
import { LOST_TO_FOLLOW_UP, patientStatus, showNext } from './status.ts';
import { course, currentDiagnosis, currentPlan, dueState, GRACE_DAYS } from './treatment.ts';
import { addDays, daysBetween } from './time.ts';
import type { CycleRecord, DiagnosisRecord, Enrolment, PlanRecord, ProgrammeState } from './types.ts';

const TODAY = '2026-12-18';
const plan = (at: string, more: Partial<PlanRecord> = {}): PlanRecord => ({
  id: at, at, name: 'Made-up plan A', intent: 'curative', cycles: 6, lengthDays: 21, by: null, ...more,
});
const cyc = (at: string, outcome: 'given' | 'deferred' | null, more: Partial<CycleRecord> = {}): CycleRecord => ({
  id: `${at}${String(outcome)}`, at, outcome, reasonId: null, reasonName: null, newDate: null, ecog: null, note: null, by: null, ...more,
});
const state = (status: ProgrammeState['status'], start: string, end: string | null = null): ProgrammeState => ({ status, start, end });
const enrol = (id: string, enrolled: string, completed: string | null = null): Enrolment => ({ id, enrolled, completed, states: [] });

describe('time', () => {
  it('counts calendar days', () => {
    expect(daysBetween('2026-11-05', '2026-12-18')).toBe(43);
    expect(addDays('2026-12-10', 21)).toBe('2026-12-31');
  });
});

describe('enrolment E1 to E3, recorded state S2', () => {
  it('none gives null (E1)', () => expect(currentEnrolment([], TODAY)).toBeNull());
  it('takes the latest enrolled, the later in the list on a tie (E2)', () => {
    expect(currentEnrolment([enrol('a', '2026-10-01'), enrol('b', '2026-11-01')], TODAY)?.enrolment.id).toBe('b');
    expect(currentEnrolment([enrol('a', '2026-11-01'), enrol('b', '2026-10-01')], TODAY)?.enrolment.id).toBe('a');
    expect(currentEnrolment([enrol('a', '2026-10-01'), enrol('b', '2026-10-01')], TODAY)?.enrolment.id).toBe('b');
  });
  it('is active until completed, a completion in the future is still active (E3)', () => {
    expect(currentEnrolment([enrol('a', '2026-10-01')], TODAY)?.active).toBe(true);
    expect(currentEnrolment([enrol('a', '2026-10-01', '2026-12-19')], TODAY)?.active).toBe(true);
    expect(currentEnrolment([enrol('a', '2026-10-01', '2026-12-18')], TODAY)?.active).toBe(false);
    expect(currentEnrolment([enrol('a', '2026-10-01', '2026-12-14')], TODAY)?.active).toBe(false);
  });
  it('S2: latest start not after today', () => {
    expect(recordedState([state('onTreatment', '2026-10-01', '2026-12-01'), state('followUp', '2026-12-01')], TODAY)?.status).toBe('followUp');
    expect(recordedState([state('followUp', '2026-12-19'), state('onTreatment', '2026-10-01')], TODAY)?.status).toBe('onTreatment');
    expect(recordedState([state('followUp', '2026-12-19')], TODAY)).toBeNull();
    expect(recordedState([], TODAY)).toBeNull();
  });
  it('S2: a state that is none of the five counts as none', () => {
    expect(recordedState([state(null, '2026-12-01'), state('onTreatment', '2026-10-01')], TODAY)?.status).toBe('onTreatment');
    expect(recordedState([state(null, '2026-12-01')], TODAY)).toBeNull();
  });
  it('S2: on one start day the open one, then the later end, then the later in the list', () => {
    expect(recordedState([state('onTreatment', '2026-12-18', '2026-12-18'), state('followUp', '2026-12-18')], TODAY)?.status).toBe('followUp');
    expect(recordedState([state('followUp', '2026-12-18'), state('onTreatment', '2026-12-18', '2026-12-18')], TODAY)?.status).toBe('followUp');
    expect(recordedState([state('onTreatment', '2026-12-18', '2026-12-18'), state('palliativeCare', '2026-12-18', '2026-12-20')], TODAY)?.status).toBe('palliativeCare');
    expect(recordedState([state('onTreatment', '2026-12-18', '2026-12-18'), state('palliativeCare', '2026-12-18', '2026-12-18')], TODAY)?.status).toBe('palliativeCare');
  });
});

describe('diagnosis D1', () => {
  const d = (id: string, at: string): DiagnosisRecord => ({ id, at, diagnosisId: id, diagnosisName: id, diagnosed: null, stage: null, note: null, by: null });
  it('is the latest, the later in the list at the same time', () => {
    expect(currentDiagnosis([])).toBeNull();
    expect(currentDiagnosis([d('a', '2026-12-18T10:00'), d('b', '2026-12-18T09:00')])?.id).toBe('a');
    expect(currentDiagnosis([d('a', '2026-12-18T10:00'), d('b', '2026-12-18T10:00')])?.id).toBe('b');
  });
});

describe('plan T1', () => {
  it('ignores incomplete plan records and takes the latest complete one', () => {
    expect(currentPlan([plan('2026-10-01T10:00', { intent: null })])).toBeNull();
    expect(currentPlan([plan('2026-10-01T10:00', { cycles: 0 })])).toBeNull();
    expect(currentPlan([plan('2026-10-01T10:00', { cycles: 2.5 })])).toBeNull();
    expect(currentPlan([plan('2026-10-01T10:00', { lengthDays: null })])).toBeNull();
    expect(currentPlan([plan('2026-10-01T10:00', { name: null })])).toBeNull();
    expect(currentPlan([plan('2026-10-01T10:00', { name: 'A' }), plan('2026-11-01T10:00', { name: 'B' }), plan('2026-12-01T10:00', { cycles: null })])?.name).toBe('B');
    expect(currentPlan([plan('2026-10-01T10:00', { name: 'A' }), plan('2026-10-01T10:00', { name: 'B' })])?.name).toBe('B');
  });
});

describe('dueState T7', () => {
  it('has the grace table', () => expect(GRACE_DAYS).toEqual({ rule: 'T7', days: 3 }));
  it('not yet due before, due on and 3 days after, overdue from the 4th', () => {
    expect(dueState('2026-12-19', TODAY)).toEqual({ dueState: 'notYetDue', daysLate: null });
    expect(dueState('2026-12-18', TODAY)).toEqual({ dueState: 'due', daysLate: null });
    expect(dueState('2026-12-15', TODAY)).toEqual({ dueState: 'due', daysLate: null });
    expect(dueState('2026-12-14', TODAY)).toEqual({ dueState: 'overdue', daysLate: 4 });
  });
});

describe('course T2 to T7', () => {
  const p = plan('2026-10-01T10:00');
  it('no plan: nothing', () => {
    expect(course({ plan: null, cycles: [cyc('2026-10-01T10:00', 'given')], today: TODAY })).toEqual({
      rows: [], given: 0, planned: 0, last: null, complete: false, moreThanPlanned: false, next: null,
    });
  });
  it('scenario 5: no cycle given, cycle 1 not yet given, no due date', () => {
    const c = course({ plan: plan('2026-12-18T10:00'), cycles: [], today: TODAY });
    expect(c.given).toBe(0);
    expect(c.next).toEqual({ number: 1, due: null, dueState: null, daysLate: null, deferral: null });
  });
  it('scenario 6: cycle 1 given today, cycle 2 due 8 Jan 2027', () => {
    const c = course({ plan: plan('2026-12-18T10:00'), cycles: [cyc('2026-12-18T10:00', 'given')], today: TODAY });
    expect(c.given).toBe(1);
    expect(c.last).toBe('2026-12-18');
    expect(c.next).toMatchObject({ number: 2, due: '2027-01-08', dueState: 'notYetDue' });
  });
  it('scenario 7: mid-course, the deferral numbered with a dash', () => {
    const cycles = [
      cyc('2026-10-01T12:00', 'given'), cyc('2026-10-22T12:00', 'given'), cyc('2026-11-12T12:00', 'given'),
      cyc('2026-12-03T12:00', 'deferred', { newDate: '2026-12-10' }), cyc('2026-12-10T12:00', 'given'),
    ];
    const c = course({ plan: p, cycles, today: TODAY });
    expect(c.rows.map((r) => r.number)).toEqual([1, 2, 3, null, 4]);
    expect(c.given).toBe(4);
    expect(c.last).toBe('2026-12-10');
    expect(c.next).toMatchObject({ number: 5, due: '2026-12-31', dueState: 'notYetDue', deferral: null });
    expect(daysBetween(TODAY, c.next?.due ?? '')).toBe(13);
  });
  it('scenario 8: overdue, due, and the edge', () => {
    const base = [cyc('2026-10-01T12:00', 'given'), cyc('2026-10-22T12:00', 'given')];
    expect(course({ plan: p, cycles: [...base, cyc('2026-11-23T12:00', 'given')], today: TODAY }).next).toMatchObject({ due: '2026-12-14', dueState: 'overdue', daysLate: 4 });
    expect(course({ plan: p, cycles: [...base, cyc('2026-11-24T12:00', 'given')], today: TODAY }).next).toMatchObject({ due: '2026-12-15', dueState: 'due', daysLate: null });
  });
  it('scenario 9: a deferral after the last cycle sets the due date', () => {
    const cycles = [cyc('2026-10-01T12:00', 'given'), cyc('2026-10-22T12:00', 'given'), cyc('2026-11-23T12:00', 'given'),
      cyc('2026-12-15T12:00', 'deferred', { newDate: '2026-12-21', reasonName: 'Medications unavailable' })];
    const n = course({ plan: p, cycles, today: TODAY }).next;
    expect(n).toMatchObject({ number: 4, due: '2026-12-21', dueState: 'notYetDue' });
    expect(n?.deferral?.at).toBe('2026-12-15T12:00');
  });
  it('a deferral with no new date is listed but does not move the due date', () => {
    const cycles = [cyc('2026-10-01T12:00', 'given'), cyc('2026-12-01T12:00', 'deferred')];
    const c = course({ plan: p, cycles, today: TODAY });
    expect(c.rows).toHaveLength(2);
    expect(c.next).toMatchObject({ due: '2026-10-22', deferral: null });
  });
  it('the latest deferral with a new date wins; before cycle 1 a deferral gives the date', () => {
    const c = course({ plan: p, cycles: [cyc('2026-10-05T12:00', 'deferred', { newDate: '2026-10-08' }), cyc('2026-10-06T12:00', 'deferred', { newDate: '2026-10-12' })], today: TODAY });
    expect(c.next).toMatchObject({ number: 1, due: '2026-10-12' });
  });
  it('scenario 11: all cycles given, no next', () => {
    const c = course({ plan: plan('2026-10-01T10:00', { cycles: 3 }), cycles: [cyc('2026-10-01T12:00', 'given'), cyc('2026-10-22T12:00', 'given'), cyc('2026-11-12T12:00', 'given')], today: TODAY });
    expect(c).toMatchObject({ given: 3, planned: 3, complete: true, next: null });
  });
  it('more given than planned', () => {
    const c = course({ plan: plan('2026-10-01T10:00', { cycles: 1 }), cycles: [cyc('2026-10-01T12:00', 'given'), cyc('2026-10-22T12:00', 'given')], today: TODAY });
    expect(c).toMatchObject({ given: 2, moreThanPlanned: true, complete: true, next: null });
  });
  it('scenario 12: cycles before the plan day belong to earlier plans; ignores another answer', () => {
    const c = course({ plan: plan('2026-12-18T10:00'), cycles: [cyc('2026-12-10T12:00', 'given'), cyc('2026-12-18T10:30', null)], today: TODAY });
    expect(c.rows).toEqual([]);
    expect(c.given).toBe(0);
  });
  it('orders by time, the later in the list at the same time', () => {
    const a = cyc('2026-10-22T12:00', 'given', { id: 'a' });
    const b = cyc('2026-10-22T12:00', 'given', { id: 'b' });
    const c = course({ plan: p, cycles: [b, cyc('2026-10-01T12:00', 'given'), a], today: TODAY });
    expect(c.rows.map((r) => r.record.id)).toEqual(['2026-10-01T12:00given', 'b', 'a']);
  });
});

describe('performance P1 to P3', () => {
  it('has the six grades', () => {
    expect(ECOG_GRADES.map((g) => g.grade)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(ECOG_GRADES.every((g) => g.rule === 'P1')).toBe(true);
  });
  it('takes the latest whole number 0 to 5, ignoring others', () => {
    expect(latestEcog([])).toBeNull();
    expect(latestEcog([{ at: '2026-12-15T10:00', value: 2 }, { at: '2026-12-10T10:00', value: 1 }])?.value).toBe(2);
    expect(latestEcog([{ at: '2026-12-15T10:00', value: 6 }, { at: '2026-12-16T10:00', value: 2.5 }, { at: '2026-12-10T10:00', value: 1 }])?.value).toBe(1);
    expect(latestEcog([{ at: '2026-12-15T10:00', value: 1 }, { at: '2026-12-15T10:00', value: 2 }])?.value).toBe(2);
    expect(latestEcog([{ at: '2026-12-15T10:00', value: 5 }])?.value).toBe(5);
  });
});

describe('status S3 to S5, L1, L2', () => {
  const base = { enrolled: '2026-10-01', dead: false, deathDate: null, next: null, lastContact: '2026-12-01', today: TODAY };
  it('has the table', () => expect(LOST_TO_FOLLOW_UP).toEqual([{ rule: 'L1', days: 28 }, { rule: 'L2', days: 180 }]));
  it('S5: the recorded status, since its start; none is not recorded', () => {
    expect(patientStatus({ ...base, recorded: state('onTreatment', '2026-10-01') })).toEqual({ status: 'onTreatment', since: '2026-10-01', workedOut: null, recorded: 'onTreatment' });
    expect(patientStatus({ ...base, recorded: null })).toEqual({ status: 'notRecorded', since: null, workedOut: null, recorded: null });
  });
  it('S3: dead, or recorded Died', () => {
    expect(patientStatus({ ...base, recorded: state('onTreatment', '2026-10-01'), dead: true, deathDate: '2026-12-12' })).toMatchObject({ status: 'died', since: '2026-12-12' });
    expect(patientStatus({ ...base, recorded: state('died', '2026-12-14'), dead: true, deathDate: null })).toMatchObject({ status: 'died', since: '2026-12-14' });
    expect(patientStatus({ ...base, recorded: state('onTreatment', '2026-10-01'), dead: true, deathDate: null })).toMatchObject({ status: 'died', since: null });
    expect(patientStatus({ ...base, recorded: state('died', '2026-12-14') })).toMatchObject({ status: 'died', since: '2026-12-14', recorded: 'died' });
  });
  const next = (due: string) => ({ number: 3, due, dueState: 'overdue' as const, daysLate: 0, deferral: null });
  it('L1: 28 days after the due date not lost, 29 lost', () => {
    expect(patientStatus({ ...base, recorded: state('onTreatment', '2026-10-01'), next: next('2026-11-20') }).workedOut).toBeNull();
    const r = patientStatus({ ...base, recorded: state('onTreatment', '2026-10-01'), next: next('2026-11-19') });
    expect(r).toMatchObject({ status: 'lostToFollowUp', since: null, workedOut: { rule: 'L1', from: '2026-11-19', days: 29 }, recorded: 'onTreatment' });
  });
  it('scenario 13: cycle 3 due 5 Nov is 43 days late', () => {
    expect(patientStatus({ ...base, recorded: state('onTreatment', '2026-10-01'), next: next('2026-11-05') }).workedOut).toEqual({ rule: 'L1', from: '2026-11-05', days: 43 });
  });
  it('L1 applies to On treatment or none only', () => {
    expect(patientStatus({ ...base, recorded: state('followUp', '2026-10-01'), next: next('2026-11-05') }).status).toBe('followUp');
    expect(patientStatus({ ...base, recorded: state('palliativeCare', '2026-10-01'), next: next('2026-11-05') }).status).toBe('palliativeCare');
    expect(patientStatus({ ...base, recorded: null, next: next('2026-11-05') }).workedOut?.rule).toBe('L1');
  });
  it('L2: 180 days since the last contact not lost, 181 lost (scenario 14)', () => {
    const s = state('followUp', '2026-06-01');
    expect(patientStatus({ ...base, enrolled: '2026-01-01', recorded: s, lastContact: '2026-06-21' })).toMatchObject({ status: 'followUp', since: '2026-06-01' });
    expect(patientStatus({ ...base, enrolled: '2026-01-01', recorded: s, lastContact: '2026-06-20' })).toMatchObject({
      status: 'lostToFollowUp', workedOut: { rule: 'L2', from: '2026-06-20', days: 181 }, recorded: 'followUp',
    });
  });
  it('L2 with no contact counts from the enrolment, and L1 comes first', () => {
    expect(patientStatus({ ...base, enrolled: '2026-06-01', recorded: null, lastContact: null }).workedOut).toEqual({ rule: 'L2', from: '2026-06-01', days: 200 });
    expect(patientStatus({ ...base, enrolled: '2026-01-01', recorded: state('onTreatment', '2026-01-01'), lastContact: null, next: next('2026-11-05') }).workedOut?.rule).toBe('L1');
  });
  it('a recorded Lost to follow-up is shown as recorded, not worked out', () => {
    expect(patientStatus({ ...base, enrolled: '2026-01-01', lastContact: null, recorded: state('lostToFollowUp', '2026-07-01') })).toEqual({
      status: 'lostToFollowUp', since: '2026-07-01', workedOut: null, recorded: 'lostToFollowUp',
    });
  });
  it('T8: showNext', () => {
    expect(showNext({ recorded: 'onTreatment', status: 'onTreatment' })).toBe(true);
    expect(showNext({ recorded: null, status: 'notRecorded' })).toBe(true);
    expect(showNext({ recorded: 'onTreatment', status: 'lostToFollowUp' })).toBe(true);
    expect(showNext({ recorded: 'followUp', status: 'followUp' })).toBe(false);
    expect(showNext({ recorded: 'onTreatment', status: 'died' })).toBe(false);
  });
});

describe('forms F1 to F6', () => {
  const p = plan('2026-10-01T10:00');
  const c3 = course({ plan: p, cycles: [], today: TODAY });
  const cDone = course({ plan: plan('2026-10-01T10:00', { cycles: 1 }), cycles: [cyc('2026-10-01T12:00', 'given')], today: TODAY });
  it('F1: nothing when not active', () => {
    expect(offers({ active: false, status: 'onTreatment', recorded: 'onTreatment', plan: p, course: c3 })).toEqual({ diagnosis: false, plan: false, cycle: false, status: false });
  });
  it('F1: scenario 3, enrolled with nothing recorded', () => {
    expect(offers({ active: true, status: 'notRecorded', recorded: null, plan: null, course: course({ plan: null, cycles: [], today: TODAY }) })).toEqual({ diagnosis: true, plan: true, cycle: false, status: true });
  });
  it('F1: cycle with a plan while on treatment and cycles remain', () => {
    expect(offers({ active: true, status: 'onTreatment', recorded: 'onTreatment', plan: p, course: c3 }).cycle).toBe(true);
    expect(offers({ active: true, status: 'lostToFollowUp', recorded: 'onTreatment', plan: p, course: c3 }).cycle).toBe(true);
    expect(offers({ active: true, status: 'followUp', recorded: 'followUp', plan: p, course: c3 }).cycle).toBe(false);
    expect(offers({ active: true, status: 'onTreatment', recorded: 'onTreatment', plan: plan('2026-10-01T10:00', { cycles: 1 }), course: cDone }).cycle).toBe(false);
  });
  it('F1: died offers only Change status', () => {
    expect(offers({ active: true, status: 'died', recorded: 'onTreatment', plan: p, course: c3 })).toEqual({ diagnosis: false, plan: false, cycle: false, status: true });
  });
  it('F2: today as now, a past day as noon', () => {
    expect(recordTime('2026-12-18', '2026-12-18T10:07')).toBe('2026-12-18T10:07');
    expect(recordTime('2026-12-17', '2026-12-18T10:07')).toBe('2026-12-17T12:00');
  });
  it('F3: diagnosis', () => {
    expect(diagnosisRefusals({ diagnosis: 'x', diagnosed: '2026-09-02', note: null, today: TODAY })).toEqual([]);
    expect(diagnosisRefusals({ diagnosis: null, diagnosed: null, note: null, today: TODAY })).toEqual([{ field: 'diagnosis', reason: 'required' }, { field: 'diagnosed', reason: 'required' }]);
    expect(diagnosisRefusals({ diagnosis: 'x', diagnosed: '2026-12-19', note: null, today: TODAY })).toEqual([{ field: 'diagnosed', reason: 'future' }]);
    expect(diagnosisRefusals({ diagnosis: 'x', diagnosed: TODAY, note: 'a'.repeat(256), today: TODAY })).toEqual([{ field: 'note', reason: 'tooLong' }]);
    expect(diagnosisRefusals({ diagnosis: 'x', diagnosed: TODAY, note: 'a'.repeat(255), today: TODAY })).toEqual([]);
  });
  const okPlan = { name: 'Made-up plan A', intent: 'curative', cycles: '6', length: '21', date: TODAY, current: null, today: TODAY };
  it('F4: plan', () => {
    expect(planRefusals(okPlan)).toEqual([]);
    expect(planRefusals({ ...okPlan, name: '  ', intent: null, cycles: null, length: '', date: null })).toEqual([
      { field: 'name', reason: 'required' }, { field: 'intent', reason: 'required' }, { field: 'cycles', reason: 'required' },
      { field: 'length', reason: 'required' }, { field: 'date', reason: 'required' },
    ]);
    expect(planRefusals({ ...okPlan, name: 'a'.repeat(101) })).toEqual([{ field: 'name', reason: 'tooLong' }]);
    for (const bad of ['0', '31', '2.5', 'abc', '-1']) expect(planRefusals({ ...okPlan, cycles: bad })).toEqual([{ field: 'cycles', reason: 'range' }]);
    for (const good of ['1', '30']) expect(planRefusals({ ...okPlan, cycles: good })).toEqual([]);
    for (const bad of ['6', '91']) expect(planRefusals({ ...okPlan, length: bad })).toEqual([{ field: 'length', reason: 'range' }]);
    for (const good of ['7', '90']) expect(planRefusals({ ...okPlan, length: good })).toEqual([]);
    expect(planRefusals({ ...okPlan, date: '2026-12-19' })).toEqual([{ field: 'date', reason: 'future' }]);
    expect(planRefusals({ ...okPlan, date: '2026-09-30', current: p })).toEqual([{ field: 'date', reason: 'beforeCurrent' }]);
    expect(planRefusals({ ...okPlan, date: '2026-10-01', current: p })).toEqual([]);
  });
  const okCycle = { outcome: 'given' as const, date: TODAY, reason: null, newDate: null, note: null, otherReason: 'OTHER', plan: p, last: '2026-11-23', today: TODAY };
  it('F5: cycle', () => {
    expect(cycleRefusals(okCycle)).toEqual([]);
    expect(cycleRefusals({ ...okCycle, outcome: null })).toEqual([{ field: 'outcome', reason: 'required' }]);
    expect(cycleRefusals({ ...okCycle, date: null })).toEqual([{ field: 'date', reason: 'required' }]);
    expect(cycleRefusals({ ...okCycle, date: '2026-12-19' })).toEqual([{ field: 'date', reason: 'future' }]);
    expect(cycleRefusals({ ...okCycle, date: '2026-09-30' })).toEqual([{ field: 'date', reason: 'beforePlan' }]);
    expect(cycleRefusals({ ...okCycle, date: '2026-11-23' })).toEqual([{ field: 'date', reason: 'beforeLast' }]);
    expect(cycleRefusals({ ...okCycle, date: '2026-11-24' })).toEqual([]);
    expect(cycleRefusals({ ...okCycle, outcome: 'deferred', date: '2026-11-23', reason: 'r', newDate: '2026-12-01' })).toEqual([]);
    expect(cycleRefusals({ ...okCycle, outcome: 'deferred', date: '2026-11-22', reason: 'r', newDate: '2026-12-01' })).toEqual([{ field: 'date', reason: 'beforeLast' }]);
  });
  it('F5: deferred, scenario 10', () => {
    const d = { ...okCycle, outcome: 'deferred' as const, reason: 'OTHER', newDate: '2026-12-15', note: null };
    expect(cycleRefusals(d)).toEqual([{ field: 'newDate', reason: 'notAfter' }, { field: 'note', reason: 'required' }]);
    expect(cycleRefusals({ ...d, newDate: '2026-12-22', note: 'Made-up: patient travelling' })).toEqual([]);
    expect(cycleRefusals({ ...d, reason: null, newDate: null, note: null })).toEqual([{ field: 'reason', reason: 'required' }, { field: 'newDate', reason: 'required' }]);
    expect(cycleRefusals({ ...d, reason: 'r', newDate: TODAY })).toEqual([{ field: 'newDate', reason: 'notAfter' }]);
    expect(cycleRefusals({ ...d, reason: 'r', newDate: '2026-12-22', note: 'a'.repeat(256) })).toEqual([{ field: 'note', reason: 'tooLong' }]);
  });
  it('F6: status', () => {
    const rec = state('onTreatment', '2026-12-01');
    expect(statusRefusals({ status: 'followUp', date: TODAY, recorded: rec, today: TODAY })).toEqual([]);
    expect(statusRefusals({ status: 'followUp', date: '2026-12-01', recorded: rec, today: TODAY })).toEqual([]);
    expect(statusRefusals({ status: null, date: null, recorded: rec, today: TODAY })).toEqual([{ field: 'status', reason: 'required' }, { field: 'date', reason: 'required' }]);
    expect(statusRefusals({ status: 'x', date: '2026-11-30', recorded: rec, today: TODAY })).toEqual([{ field: 'date', reason: 'beforeCurrent' }]);
    expect(statusRefusals({ status: 'x', date: '2026-12-19', recorded: rec, today: TODAY })).toEqual([{ field: 'date', reason: 'future' }]);
    expect(statusRefusals({ status: 'x', date: '2026-01-01', recorded: null, today: TODAY })).toEqual([]);
  });
});
