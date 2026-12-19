// Rules S3 to S5, L1 and L2 and T8 of the spec (scenarios 13 to 17 as they bear on the status;
// the edges of L1 and L2), through what its interface gives `src/clinical/status.ts`:
// LOST_TO_FOLLOW_UP, patientStatus and showNext. S1 and S2 are enrolment.ts's
// (enrolment.test.mts). Pure: "today" is handed in. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  LOST_TO_FOLLOW_UP,
  addDays,
  patientStatus,
  showNext,
  st,
  today,
  type Next,
  type PatientStatus,
  type ProgrammeState,
  type Status,
} from './module.mts';

/** A next cycle due on a day, its state as T7 gives it for 18 Dec 2026. */
function next(due: string | null, number = 3): Next {
  if (due === null) return { number, due: null, dueState: null, daysLate: null, deferral: null };
  const late = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${due}T00:00:00Z`)) / 86_400_000);
  if (late < 0) return { number, due, dueState: 'notYetDue', daysLate: null, deferral: null };
  if (late <= 3) return { number, due, dueState: 'due', daysLate: null, deferral: null };
  return { number, due, dueState: 'overdue', daysLate: late, deferral: null };
}

type In = Parameters<typeof patientStatus>[0];
const status = (x: Partial<In>): PatientStatus =>
  patientStatus({
    recorded: x.recorded === undefined ? st('onTreatment', '2026-10-01') : x.recorded,
    enrolled: x.enrolled ?? '2026-10-01',
    dead: x.dead ?? false,
    deathDate: x.deathDate ?? null,
    next: x.next === undefined ? null : x.next,
    lastContact: x.lastContact === undefined ? '2026-12-10' : x.lastContact,
    today: x.today ?? today,
  });
const plain = (s: PatientStatus) => ({ status: s.status, since: s.since, workedOut: s.workedOut && { ...s.workedOut }, recorded: s.recorded });

describe('LOST_TO_FOLLOW_UP: the table of L1 and L2', () => {
  test("two lines: { rule: 'L1', days: 28 }, { rule: 'L2', days: 180 }", () => {
    assert.deepEqual(LOST_TO_FOLLOW_UP.map((l) => ({ rule: l.rule, days: l.days })), [
      { rule: 'L1', days: 28 },
      { rule: 'L2', days: 180 },
    ]);
  });
});

describe('S5: the recorded status, since its start', () => {
  const each: [Status, string][] = [
    ['onTreatment', '2026-10-01'],
    ['followUp', '2026-12-18'],
    ['palliativeCare', '2026-11-02'],
    ['lostToFollowUp', '2026-09-01'],
  ];
  for (const [s, start] of each) {
    test(`${s} since ${start}`, () => {
      assert.deepEqual(plain(status({ recorded: st(s, start) })), { status: s, since: start, workedOut: null, recorded: s });
    });
  }
  test('none: Status not recorded, no date', () => {
    assert.deepEqual(plain(status({ recorded: null })), { status: 'notRecorded', since: null, workedOut: null, recorded: null });
  });
  test('scenario 15: In follow-up from today, with a plan whose next cycle is overdue: In follow-up (L1 is for On treatment or none)', () => {
    assert.deepEqual(plain(status({ recorded: st('followUp', today), next: next('2026-11-05') })), {
      status: 'followUp',
      since: today,
      workedOut: null,
      recorded: 'followUp',
    });
  });
  test('Palliative care with a next cycle 43 days overdue: Palliative care (not L1)', () => {
    assert.equal(status({ recorded: st('palliativeCare', '2026-10-01'), next: next('2026-11-05') }).status, 'palliativeCare');
  });
});

describe('S3: Died', () => {
  test('scenario 16: the recorded status is Died: Died since its start', () => {
    assert.deepEqual(plain(status({ recorded: st('died', '2026-12-14', '2026-12-14') })), {
      status: 'died',
      since: '2026-12-14',
      workedOut: null,
      recorded: 'died',
    });
  });
  test('scenario 17: the person marked dead on 12 Dec, On treatment recorded: Died since the death date', () => {
    const s = status({ dead: true, deathDate: '2026-12-12' });
    assert.equal(s.status, 'died');
    assert.equal(s.since, '2026-12-12');
    assert.equal(s.workedOut, null);
    assert.equal(s.recorded, 'onTreatment');
  });
  test('marked dead with a death date and Died recorded on another day: since the death date', () => {
    const s = status({ dead: true, deathDate: '2026-12-12', recorded: st('died', '2026-12-14', '2026-12-14') });
    assert.equal(s.status, 'died');
    assert.equal(s.since, '2026-12-12');
  });
  test('marked dead with no death date, Died recorded: since the Died state start', () => {
    const s = status({ dead: true, deathDate: null, recorded: st('died', '2026-12-14', '2026-12-14') });
    assert.equal(s.status, 'died');
    assert.equal(s.since, '2026-12-14');
  });
  test('marked dead with no death date and no Died state: Died, no date', () => {
    const s = status({ dead: true, deathDate: null });
    assert.equal(s.status, 'died');
    assert.equal(s.since, null);
  });
  test('Died wins over lost to follow-up by L1 and L2', () => {
    const s = status({ dead: true, deathDate: '2026-12-12', next: next('2026-11-05'), lastContact: '2026-01-01' });
    assert.equal(s.status, 'died');
    assert.equal(s.workedOut, null);
  });
  test('Died recorded wins over an overdue next cycle and no contact for a year', () => {
    const s = status({ recorded: st('died', '2026-12-14', '2026-12-14'), next: next('2026-11-05'), lastContact: '2025-12-01' });
    assert.equal(s.status, 'died');
    assert.equal(s.workedOut, null);
  });
});

describe('L1: a next cycle more than 28 days overdue (S4)', () => {
  test('scenario 13: cycle 3 due 5 Nov, 43 days ago, On treatment since 1 Oct: lost, worked out by L1', () => {
    const s = status({ next: next('2026-11-05'), lastContact: '2026-10-15' });
    assert.equal(s.status, 'lostToFollowUp');
    assert.deepEqual(s.workedOut && { ...s.workedOut }, { rule: 'L1', from: '2026-11-05', days: 43 });
    assert.equal(s.recorded, 'onTreatment');
  });
  test('28 days after the due date: not lost', () => {
    const s = status({ next: next(addDays(today, -28)) });
    assert.equal(s.status, 'onTreatment');
    assert.equal(s.workedOut, null);
  });
  test('29 days after the due date: lost, 29 days', () => {
    const s = status({ next: next(addDays(today, -29)) });
    assert.equal(s.status, 'lostToFollowUp');
    assert.deepEqual(s.workedOut && { ...s.workedOut }, { rule: 'L1', from: addDays(today, -29), days: 29 });
  });
  test('no status recorded and a cycle 29 days overdue: lost, recorded none', () => {
    const s = status({ recorded: null, next: next(addDays(today, -29)) });
    assert.equal(s.status, 'lostToFollowUp');
    assert.equal(s.workedOut?.rule, 'L1');
    assert.equal(s.recorded, null);
  });
  test('no next cycle, or a next cycle with no due date: no L1', () => {
    assert.equal(status({ next: null }).workedOut, null);
    assert.equal(status({ next: next(null, 1) }).workedOut, null);
  });
  test('In follow-up, Palliative care or Lost to follow-up recorded: no L1', () => {
    for (const s of ['followUp', 'palliativeCare', 'lostToFollowUp'] as const) {
      assert.equal(status({ recorded: st(s, '2026-10-01'), next: next('2026-11-05') }).workedOut, null, s);
    }
  });
});

describe('L2: no contact for more than 180 days (S4)', () => {
  test('scenario 14: In follow-up from 1 Jun, last contact 20 Jun (181 days): lost, worked out by L2', () => {
    const s = status({ recorded: st('followUp', '2026-06-01'), enrolled: '2026-01-01', lastContact: '2026-06-20' });
    assert.equal(s.status, 'lostToFollowUp');
    assert.deepEqual(s.workedOut && { ...s.workedOut }, { rule: 'L2', from: '2026-06-20', days: 181 });
    assert.equal(s.recorded, 'followUp');
  });
  test('scenario 14: last contact 21 Jun (180 days): In follow-up since 1 Jun', () => {
    assert.deepEqual(plain(status({ recorded: st('followUp', '2026-06-01'), enrolled: '2026-01-01', lastContact: '2026-06-21' })), {
      status: 'followUp',
      since: '2026-06-01',
      workedOut: null,
      recorded: 'followUp',
    });
  });
  test('no contact at all: counted from the date enrolled (181 days: lost; 180: not)', () => {
    const lost = status({ recorded: null, enrolled: '2026-06-20', lastContact: null });
    assert.equal(lost.status, 'lostToFollowUp');
    assert.deepEqual(lost.workedOut && { ...lost.workedOut }, { rule: 'L2', from: '2026-06-20', days: 181 });
    assert.equal(status({ recorded: null, enrolled: '2026-06-21', lastContact: null }).status, 'notRecorded');
  });
  test('the mockup: no visit since 10 Jun 2026, 191 days ago', () => {
    const s = status({ recorded: st('onTreatment', '2026-03-01'), enrolled: '2026-03-01', lastContact: '2026-06-10' });
    assert.deepEqual(s.workedOut && { ...s.workedOut }, { rule: 'L2', from: '2026-06-10', days: 191 });
  });
  test('L2 applies to On treatment, In follow-up, Palliative care and none', () => {
    for (const r of [st('onTreatment', '2026-01-01'), st('followUp', '2026-01-01'), st('palliativeCare', '2026-01-01'), null] as (ProgrammeState | null)[]) {
      const s = status({ recorded: r, enrolled: '2026-01-01', lastContact: '2026-06-01' });
      assert.equal(s.status, 'lostToFollowUp', String(r?.status));
      assert.equal(s.workedOut?.rule, 'L2');
    }
  });
  test('Lost to follow-up recorded: the recorded status, nothing worked out', () => {
    assert.deepEqual(plain(status({ recorded: st('lostToFollowUp', '2026-07-01'), enrolled: '2026-01-01', lastContact: '2026-06-01' })), {
      status: 'lostToFollowUp',
      since: '2026-07-01',
      workedOut: null,
      recorded: 'lostToFollowUp',
    });
  });
  test('the last contact counts, not the date enrolled, when there is one', () => {
    assert.equal(status({ enrolled: '2025-01-01', lastContact: '2026-12-01' }).workedOut, null);
  });
});

describe('S4: L1 before L2', () => {
  test('both hold: L1', () => {
    const s = status({ next: next('2026-11-05'), enrolled: '2026-01-01', lastContact: '2026-06-01' });
    assert.equal(s.workedOut?.rule, 'L1');
    assert.equal(s.workedOut?.days, 43);
  });
  test('In follow-up with an overdue cycle and no contact for 200 days: L2 (L1 is not for In follow-up)', () => {
    const s = status({ recorded: st('followUp', '2026-01-01'), next: next('2026-11-05'), enrolled: '2026-01-01', lastContact: '2026-06-01' });
    assert.equal(s.workedOut?.rule, 'L2');
  });
});

describe('patientStatus reads "today" as handed in', () => {
  test('scenario 13 a month earlier (18 Nov): not lost', () => {
    assert.equal(status({ next: next('2026-11-05'), today: '2026-11-18' }).workedOut, null);
  });
});

describe('T8: showNext', () => {
  test('On treatment or none, and not Died: shown', () => {
    assert.equal(showNext({ recorded: 'onTreatment', status: 'onTreatment' }), true);
    assert.equal(showNext({ recorded: null, status: 'notRecorded' }), true);
  });
  test('scenario 13: On treatment recorded, lost to follow-up worked out: shown (cycle 3 reads overdue)', () => {
    assert.equal(showNext({ recorded: 'onTreatment', status: 'lostToFollowUp' }), true);
    assert.equal(showNext({ recorded: null, status: 'lostToFollowUp' }), true);
  });
  test('scenario 15: In follow-up recorded: not shown', () => assert.equal(showNext({ recorded: 'followUp', status: 'followUp' }), false));
  test('Palliative care or Lost to follow-up recorded: not shown', () => {
    assert.equal(showNext({ recorded: 'palliativeCare', status: 'palliativeCare' }), false);
    assert.equal(showNext({ recorded: 'lostToFollowUp', status: 'lostToFollowUp' }), false);
  });
  test('scenario 16: Died recorded: not shown', () => assert.equal(showNext({ recorded: 'died', status: 'died' }), false));
  test('scenario 17: On treatment recorded, the person marked dead: not shown', () => {
    assert.equal(showNext({ recorded: 'onTreatment', status: 'died' }), false);
    assert.equal(showNext({ recorded: null, status: 'died' }), false);
  });
});
