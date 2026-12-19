// Rules I1, X1 to X4 (the table ELIGIBILITY) and T1 to T6 of the spec (scenarios 7 to 11, and the
// check plan's edges: a completion today and tomorrow, the patient 14 and 15, unknown age, dead,
// ended, the tie order), through what its interface gives `src/clinical/testing.ts`. Pure: "today"
// is handed in. Every result is made up. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  countedForTesting,
  ELIGIBILITY,
  inHivCare,
  result,
  statusFor,
  today,
  type EligibilityLine,
  type Role,
  type TestingStatus,
} from './module.mts';

const line = (l: EligibilityLine): string =>
  JSON.stringify({ rule: l.rule, role: l.role, patientUnder15: l.patientUnder15, counted: l.counted });

describe('ELIGIBILITY: the table, one line per row, each naming its rule', () => {
  const expected: EligibilityLine[] = [
    { rule: 'X1', role: 'partner', patientUnder15: null, counted: true },
    { rule: 'X2', role: 'child', patientUnder15: null, counted: true },
    { rule: 'X3', role: 'parent', patientUnder15: true, counted: true },
    { rule: 'X3', role: 'parent', patientUnder15: false, counted: false },
    { rule: 'X3', role: 'sibling', patientUnder15: true, counted: true },
    { rule: 'X3', role: 'sibling', patientUnder15: false, counted: false },
    { rule: 'X4', role: 'other', patientUnder15: null, counted: false },
  ];
  test('the seven lines of the spec, and no other', () => {
    assert.ok(Array.isArray(ELIGIBILITY), 'ELIGIBILITY is a list');
    assert.equal(ELIGIBILITY.length, 7);
    assert.deepEqual(ELIGIBILITY.map(line).sort(), expected.map(line).sort());
  });
  test('countedForTesting agrees with the table for a current contact who is alive', () => {
    const ages: [number | null, boolean | null][] = [
      [0, true],
      [14, true],
      [15, false],
      [36, false],
      [null, false],
    ];
    for (const l of ELIGIBILITY) {
      for (const [patientAgeYears, under15] of ages) {
        if (l.patientUnder15 !== null && l.patientUnder15 !== under15) continue;
        assert.equal(
          countedForTesting({ role: l.role, patientAgeYears, current: true, dead: false }),
          l.counted,
          `${l.rule} ${l.role}, the patient ${String(patientAgeYears)}`,
        );
      }
    }
  });
});

describe('I1: in HIV care', () => {
  test('an open enrolment from 3 Mar 2025: in care since then (scenario 8)', () => {
    assert.deepEqual(inHivCare([{ dateEnrolled: '2025-03-03', dateCompleted: null }], today), { since: '2025-03-03' });
  });
  test('completed on 1 Dec 2026: not in care (scenario 7)', () => {
    assert.equal(inHivCare([{ dateEnrolled: '2025-03-03', dateCompleted: '2026-12-01' }], today), null);
  });
  test('completed today: not in care; completed tomorrow: in care', () => {
    assert.equal(inHivCare([{ dateEnrolled: '2025-03-03', dateCompleted: today }], today), null);
    assert.deepEqual(inHivCare([{ dateEnrolled: '2025-03-03', dateCompleted: '2026-12-20' }], today), { since: '2025-03-03' });
  });
  test('started today: in care; started tomorrow: not', () => {
    assert.deepEqual(inHivCare([{ dateEnrolled: today, dateCompleted: null }], today), { since: today });
    assert.equal(inHivCare([{ dateEnrolled: '2026-12-20', dateCompleted: null }], today), null);
  });
  test('no enrolment: not in care', () => {
    assert.equal(inHivCare([], today), null);
  });
  test('"in care since" is the earliest enrolment that is in care, whatever the order given', () => {
    const open = { dateEnrolled: '2024-06-01', dateCompleted: null };
    const stillOpen = { dateEnrolled: '2022-01-10', dateCompleted: '2027-01-01' };
    assert.deepEqual(inHivCare([open, stillOpen], today), { since: '2022-01-10' });
    assert.deepEqual(inHivCare([stillOpen, open], today), { since: '2022-01-10' });
  });
  test('an earlier, completed enrolment does not set "since"', () => {
    const old = { dateEnrolled: '2019-01-01', dateCompleted: '2020-01-01' };
    const open = { dateEnrolled: '2025-03-03', dateCompleted: null };
    assert.deepEqual(inHivCare([old, open], today), { since: '2025-03-03' });
    assert.deepEqual(inHivCare([open, old], today), { since: '2025-03-03' });
  });
  test('"today" is handed in', () => {
    const e = [{ dateEnrolled: '2025-03-03', dateCompleted: '2026-12-01' }];
    assert.deepEqual(inHivCare(e, '2026-11-30'), { since: '2025-03-03' });
    assert.equal(inHivCare(e, '2025-03-02'), null);
  });
});

describe('X1 to X4: counted for index testing', () => {
  const counted = (role: Role, patientAgeYears: number | null, o: { current?: boolean; dead?: boolean } = {}) =>
    countedForTesting({ role, patientAgeYears, current: o.current ?? true, dead: o.dead ?? false });

  test('X1: a partner, whatever the patient’s age, or unknown', () => {
    for (const a of [0, 14, 15, 36, null]) assert.equal(counted('partner', a), true, String(a));
  });
  test('X2: a child, whatever the patient’s age, or unknown', () => {
    for (const a of [0, 14, 15, 36, null]) assert.equal(counted('child', a), true, String(a));
  });
  test('X3: a parent or sibling while the patient is 14, not from 15 (scenario 11)', () => {
    for (const role of ['parent', 'sibling'] as const) {
      assert.equal(counted(role, 12), true, `${role}, 12`);
      assert.equal(counted(role, 14), true, `${role}, 14`);
      assert.equal(counted(role, 0), true, `${role}, under a year`);
      assert.equal(counted(role, 15), false, `${role}, 15`);
      assert.equal(counted(role, 36), false, `${role}, 36 (scenario 8’s sibling F)`);
    }
  });
  test('X3: a parent or sibling with the patient’s age unknown: not counted', () => {
    assert.equal(counted('parent', null), false);
    assert.equal(counted('sibling', null), false);
  });
  test('X4: other (an aunt, scenario 11): never', () => {
    for (const a of [0, 12, 36, null]) assert.equal(counted('other', a), false, String(a));
  });
  test('a contact marked dead: not counted, whatever the table says', () => {
    for (const role of ['partner', 'child', 'parent', 'sibling'] as const) assert.equal(counted(role, 12, { dead: true }), false, role);
  });
  test('an ended relationship: not counted, whatever the table says (scenario 8’s partner G)', () => {
    for (const role of ['partner', 'child', 'parent', 'sibling'] as const) assert.equal(counted(role, 12, { current: false }), false, role);
  });
});

const status = (s: Partial<TestingStatus> & Pick<TestingStatus, 'status'>): TestingStatus => ({
  resultDate: null,
  inCareSince: null,
  dueFrom: null,
  due: false,
  ...s,
});

describe('T1: not a patient here', () => {
  test('not registered, and due from today (scenario 8’s child B)', () => {
    assert.deepEqual(statusFor([], { isPatient: false }), status({ status: 'notRegistered', dueFrom: today, due: true }));
  });
  test('"today" is handed in', () => {
    assert.deepEqual(statusFor([], { isPatient: false, on: '2027-02-01' }), status({ status: 'notRegistered', dueFrom: '2027-02-01', due: true }));
  });
});

describe('T2: positive', () => {
  test('a Positive result and an enrolment: positive, dated by the result, in care since the enrolment (scenario 8’s partner E)', () => {
    assert.deepEqual(
      statusFor([result('2024-01-10', 'positive')], { enrolments: [{ dateEnrolled: '2024-02-01', dateCompleted: null }] }),
      status({ status: 'positive', resultDate: '2024-01-10', inCareSince: '2024-02-01' }),
    );
  });
  test('a Positive result, no enrolment: positive, not in care', () => {
    assert.deepEqual(statusFor([result('2024-01-10', 'positive')]), status({ status: 'positive', resultDate: '2024-01-10' }));
  });
  test('a later Negative does not change it (scenario 10’s child: Positive 2 Jan 2025, Negative 1 Jun 2026)', () => {
    const rs = [result('2025-01-02', 'positive'), result('2026-06-01', 'negative')];
    assert.deepEqual(statusFor(rs), status({ status: 'positive', resultDate: '2025-01-02' }));
    assert.deepEqual(statusFor([...rs].reverse()), status({ status: 'positive', resultDate: '2025-01-02' }));
  });
  test('a later Inconclusive does not change it either', () => {
    assert.deepEqual(
      statusFor([result('2025-01-02', 'positive'), result('2026-12-10', 'inconclusive')]),
      status({ status: 'positive', resultDate: '2025-01-02' }),
    );
  });
  test('dated by the earliest Positive result', () => {
    const rs = [result('2025-06-01', 'positive'), result('2023-04-04', 'positive'), result('2024-02-02', 'negative')];
    assert.deepEqual(statusFor(rs), status({ status: 'positive', resultDate: '2023-04-04' }));
  });
  test('an enrolment alone, open: positive, in care since its start, no result date (scenario 10’s child enrolled 5 May 2025)', () => {
    assert.deepEqual(
      statusFor([], { enrolments: [{ dateEnrolled: '2025-05-05', dateCompleted: null }] }),
      status({ status: 'positive', inCareSince: '2025-05-05' }),
    );
  });
  test('an enrolment alone, completed: still positive', () => {
    assert.deepEqual(
      statusFor([], { enrolments: [{ dateEnrolled: '2020-01-01', dateCompleted: '2021-01-01' }] }),
      status({ status: 'positive', inCareSince: '2020-01-01' }),
    );
  });
  test('an enrolment with Negative results: positive', () => {
    assert.deepEqual(
      statusFor([result('2026-09-04', 'negative')], { enrolments: [{ dateEnrolled: '2025-05-05', dateCompleted: null }] }),
      status({ status: 'positive', inCareSince: '2025-05-05' }),
    );
  });
  test('in care since the earliest enrolment’s start', () => {
    const enrolments = [
      { dateEnrolled: '2024-08-08', dateCompleted: null },
      { dateEnrolled: '2021-03-03', dateCompleted: '2022-03-03' },
    ];
    assert.deepEqual(statusFor([], { enrolments }), status({ status: 'positive', inCareSince: '2021-03-03' }));
  });
});

describe('T3: never tested', () => {
  test('a patient with no result: never tested, due from today (scenario 8’s child C)', () => {
    assert.deepEqual(statusFor([]), status({ status: 'neverTested', dueFrom: today, due: true }));
  });
});

describe('T4: negative, and the next test', () => {
  test('Negative 4 Sep 2026: next test from 4 Sep 2027, not due (scenario 8’s partner A)', () => {
    assert.deepEqual(statusFor([result('2026-09-04', 'negative')]), status({ status: 'negative', resultDate: '2026-09-04', dueFrom: '2027-09-04' }));
  });
  test('Negative 19 Dec 2025: due since 19 Dec 2026, today (scenario 9)', () => {
    assert.deepEqual(statusFor([result('2025-12-19', 'negative')]), status({ status: 'negative', resultDate: '2025-12-19', dueFrom: '2026-12-19', due: true }));
  });
  test('Negative 20 Dec 2025: next test from 20 Dec 2026, not due (scenario 9)', () => {
    assert.deepEqual(statusFor([result('2025-12-20', 'negative')]), status({ status: 'negative', resultDate: '2025-12-20', dueFrom: '2026-12-20' }));
  });
  test('the same result is due the day after (scenario 9, "today" handed in)', () => {
    assert.equal(statusFor([result('2025-12-20', 'negative')], { on: '2026-12-20' }).due, true);
    assert.equal(statusFor([result('2025-12-20', 'negative')], { on: '2027-06-01' }).due, true);
  });
  test('Negative 31 Aug 2026 with retestIntervalMonths 6: next test from 28 Feb 2027 (scenario 9)', () => {
    assert.deepEqual(
      statusFor([result('2026-08-31', 'negative')], { months: 6 }),
      status({ status: 'negative', resultDate: '2026-08-31', dueFrom: '2027-02-28' }),
    );
  });
  test('retestIntervalMonths is handed in: Negative 31 Mar 2026 with 3: due from 30 Jun 2026, due', () => {
    assert.deepEqual(
      statusFor([result('2026-03-31', 'negative')], { months: 3 }),
      status({ status: 'negative', resultDate: '2026-03-31', dueFrom: '2026-06-30', due: true }),
    );
  });
  test('the latest result decides, whatever the order given', () => {
    const rs = [result('2024-01-01', 'negative'), result('2026-09-04', 'negative'), result('2025-05-05', 'negative')];
    const want = status({ status: 'negative', resultDate: '2026-09-04', dueFrom: '2027-09-04' });
    assert.deepEqual(statusFor(rs), want);
    assert.deepEqual(statusFor([...rs].reverse()), want);
  });
  test('a Negative after an Inconclusive: negative', () => {
    const rs = [result('2026-01-05', 'inconclusive'), result('2026-01-20', 'negative')];
    assert.deepEqual(statusFor(rs), status({ status: 'negative', resultDate: '2026-01-20', dueFrom: '2027-01-20' }));
  });
});

describe('T5: inconclusive, and the retest', () => {
  const rs = [result('2026-02-01', 'negative'), result('2026-12-10', 'inconclusive')];
  test('Negative 1 Feb then Inconclusive 10 Dec 2026: retest from 24 Dec 2026, not due (scenario 10)', () => {
    assert.deepEqual(statusFor(rs), status({ status: 'inconclusive', resultDate: '2026-12-10', dueFrom: '2026-12-24' }));
    assert.deepEqual(statusFor([...rs].reverse()), status({ status: 'inconclusive', resultDate: '2026-12-10', dueFrom: '2026-12-24' }));
  });
  test('due on 24 Dec 2026, not on 23 Dec (scenario 10’s pure test)', () => {
    assert.equal(statusFor(rs, { on: '2026-12-24' }).due, true);
    assert.equal(statusFor(rs, { on: '2026-12-23' }).due, false);
  });
  test('14 days across a year’s end: Inconclusive 25 Dec 2025, retest from 8 Jan 2026', () => {
    assert.deepEqual(
      statusFor([result('2025-12-25', 'inconclusive')]),
      status({ status: 'inconclusive', resultDate: '2025-12-25', dueFrom: '2026-01-08', due: true }),
    );
  });
  test('retestIntervalMonths does not change the 14 days', () => {
    assert.equal(statusFor([result('2026-12-10', 'inconclusive')], { months: 6 }).dueFrom, '2026-12-24');
  });
});

describe('T6: what counts as a result', () => {
  test('an answer other than the three (as 1067 "Unknown") is ignored: never tested (scenario 10)', () => {
    assert.deepEqual(statusFor([result('2026-06-01', null)]), status({ status: 'neverTested', dueFrom: today, due: true }));
  });
  test('a result dated after today is ignored: never tested (scenario 10, 1 Jan 2027)', () => {
    for (const r of ['positive', 'negative', 'inconclusive'] as const) {
      assert.deepEqual(statusFor([result('2027-01-01', r)]), status({ status: 'neverTested', dueFrom: today, due: true }), r);
    }
  });
  test('a Positive dated after today does not make a negative contact positive', () => {
    const rs = [result('2026-03-01', 'negative'), result('2026-12-20', 'positive')];
    assert.deepEqual(statusFor(rs), status({ status: 'negative', resultDate: '2026-03-01', dueFrom: '2027-03-01' }));
  });
  test('an ignored answer later than a Negative does not hide it', () => {
    const rs = [result('2026-03-01', 'negative'), result('2026-11-01', null)];
    assert.deepEqual(statusFor(rs), status({ status: 'negative', resultDate: '2026-03-01', dueFrom: '2027-03-01' }));
  });
  test('a result dated today, late in the day, counts', () => {
    assert.deepEqual(
      statusFor([result(today, 'negative', '23:30')]),
      status({ status: 'negative', resultDate: today, dueFrom: '2027-12-19' }),
    );
  });
  test('two results at the same date and time: Inconclusive is later than Negative, in either order', () => {
    const a = [result('2026-11-01', 'negative'), result('2026-11-01', 'inconclusive')];
    const want = status({ status: 'inconclusive', resultDate: '2026-11-01', dueFrom: '2026-11-15', due: true });
    assert.deepEqual(statusFor(a), want);
    assert.deepEqual(statusFor([...a].reverse()), want);
  });
  test('two results at the same date and time: Positive is later than Inconclusive', () => {
    const a = [result('2026-11-01', 'inconclusive'), result('2026-11-01', 'positive')];
    assert.deepEqual(statusFor(a), status({ status: 'positive', resultDate: '2026-11-01' }));
    assert.deepEqual(statusFor([...a].reverse()), status({ status: 'positive', resultDate: '2026-11-01' }));
  });
  test('the same day at different times: the later time decides', () => {
    const a = [result('2026-11-01', 'inconclusive', '08:00'), result('2026-11-01', 'negative', '09:00')];
    const want = status({ status: 'negative', resultDate: '2026-11-01', dueFrom: '2027-11-01' });
    assert.deepEqual(statusFor(a), want);
    assert.deepEqual(statusFor([...a].reverse()), want);
  });
});
