// The client's status, rules S1 to S8 of the spec, through what its interface gives
// `src/clinical/status.ts`: testingStatus. The cases are the spec's scenarios 2 to 5 and 11 to 14
// and the edges of each rule. Pure: no browser, no backend, no clock. Not proven by planted
// faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { died, no, refused, specText, statusOf, test_, yes } from './module.mts';

describe('The rules table', () => {
  test('the spec has rules S1 to S8', () => {
    for (const r of ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8']) assert.match(specText, new RegExp(`\\| ${r} \\|`), r);
  });
});

describe('S1: never tested (scenario 2)', () => {
  test('no saved test', () => {
    assert.deepEqual(statusOf([]), { status: 'neverTested' });
  });
  test('an enrolment alone does not make a test', () => {
    assert.deepEqual(statusOf([], { enrolments: [{ dateEnrolled: '2026-01-10', dateCompleted: null }] }), { status: 'neverTested' });
  });
});

describe('S3: the latest test negative (scenarios 3 and 13)', () => {
  test('a negative test today: retest suggested a year on, not due', () => {
    assert.deepEqual(statusOf([test_('negative', '2026-12-18', '09:00')]), {
      status: 'negative',
      testDate: '2026-12-18',
      retestFrom: '2027-12-18',
      retestDue: false,
    });
  });
  test('negative on 18 Dec 2025: not due on 17 Dec 2026, due on 18 Dec 2026 and after', () => {
    const t = [test_('negative', '2025-12-18')];
    assert.deepEqual(statusOf(t, { today: '2026-12-17' }), { status: 'negative', testDate: '2025-12-18', retestFrom: '2026-12-18', retestDue: false });
    assert.deepEqual(statusOf(t, { today: '2026-12-18' }), { status: 'negative', testDate: '2025-12-18', retestFrom: '2026-12-18', retestDue: true });
    assert.deepEqual(statusOf(t, { today: '2027-03-01' }), { status: 'negative', testDate: '2025-12-18', retestFrom: '2026-12-18', retestDue: true });
  });
  test('retestIntervalMonths 6 and a negative test on 31 Aug 2026: retest from 28 Feb 2027', () => {
    const s = statusOf([test_('negative', '2026-08-31')], { retestIntervalMonths: 6 });
    assert.deepEqual(s, { status: 'negative', testDate: '2026-08-31', retestFrom: '2027-02-28', retestDue: false });
    assert.equal((statusOf([test_('negative', '2026-08-31')], { retestIntervalMonths: 6, today: '2027-02-28' }) as { retestDue: boolean }).retestDue, true);
  });
  test('the latest of several negative tests decides, whatever order they are given in', () => {
    const a = test_('negative', '2025-01-05');
    const b = test_('negative', '2026-02-10');
    for (const order of [[a, b], [b, a]]) {
      assert.deepEqual(statusOf(order), { status: 'negative', testDate: '2026-02-10', retestFrom: '2027-02-10', retestDue: false });
    }
  });
  test('an enrolment does not change a negative status', () => {
    const s = statusOf([test_('negative', '2026-02-10')], { enrolments: [{ dateEnrolled: '2026-03-01', dateCompleted: null }] });
    assert.equal(s.status, 'negative');
  });
});

describe('S4: the latest test inconclusive (scenarios 5 and 14)', () => {
  test('inconclusive today: retest from 14 days later, 1 Jan 2027, not due', () => {
    assert.deepEqual(statusOf([test_('inconclusive', '2026-12-18', '09:00')]), {
      status: 'inconclusive',
      testDate: '2026-12-18',
      retestFrom: '2027-01-01',
      retestDue: false,
    });
  });
  test('due on and after the retest date, not the day before', () => {
    const t = [test_('inconclusive', '2026-12-18')];
    assert.equal((statusOf(t, { today: '2026-12-31' }) as { retestDue: boolean }).retestDue, false);
    assert.equal((statusOf(t, { today: '2027-01-01' }) as { retestDue: boolean }).retestDue, true);
    assert.equal((statusOf(t, { today: '2027-01-02' }) as { retestDue: boolean }).retestDue, true);
  });
  test('inconclusiveRetestDays is followed', () => {
    assert.equal((statusOf([test_('inconclusive', '2026-12-18')], { inconclusiveRetestDays: 7 }) as { retestFrom: string }).retestFrom, '2026-12-25');
  });
  test('scenario 14: negative 14 Feb 2025, then inconclusive 3 Jun 2026: inconclusive, retest from 17 Jun 2026, due', () => {
    const t = [test_('negative', '2025-02-14'), test_('inconclusive', '2026-06-03')];
    assert.deepEqual(statusOf(t), { status: 'inconclusive', testDate: '2026-06-03', retestFrom: '2026-06-17', retestDue: true });
    assert.deepEqual(statusOf([...t].reverse()), { status: 'inconclusive', testDate: '2026-06-03', retestFrom: '2026-06-17', retestDue: true });
  });
  test('inconclusive, then negative later: negative (the latest decides)', () => {
    const t = [test_('inconclusive', '2026-06-03'), test_('negative', '2026-06-17')];
    assert.deepEqual(statusOf(t), { status: 'negative', testDate: '2026-06-17', retestFrom: '2027-06-17', retestDue: false });
  });
  test('the time of day decides between two tests on one day', () => {
    const t = [test_('negative', '2026-06-03', '15:30'), test_('inconclusive', '2026-06-03', '08:15')];
    assert.equal(statusOf(t).status, 'negative');
    assert.equal(statusOf([...t].reverse()).status, 'negative');
  });
});

describe('S7: two tests at the same date and time', () => {
  test('inconclusive counts as later than negative', () => {
    const n = test_('negative', '2026-06-03', '10:00');
    const i = test_('inconclusive', '2026-06-03', '10:00');
    assert.equal(statusOf([n, i]).status, 'inconclusive');
    assert.equal(statusOf([i, n]).status, 'inconclusive');
  });
  test('positive counts as later than inconclusive and negative: no conflict is named', () => {
    for (const other of ['negative', 'inconclusive'] as const) {
      const p = test_('positive', '2026-06-03', '10:00');
      const o = test_(other, '2026-06-03', '10:00');
      for (const order of [[p, o], [o, p]]) {
        const s = statusOf(order);
        assert.equal(s.status, 'positiveNotLinked', other);
        assert.equal((s as { conflicting: unknown }).conflicting, null, `${other} at the same time is not after the positive`);
      }
    }
  });
});

describe('S2 and S6: positive stays; a later negative or inconclusive is conflicting (scenario 14)', () => {
  test('positive 2 Sep 2026, then negative 10 Dec 2026: positive from 2 Sep, conflicting names 10 Dec', () => {
    const p = test_('positive', '2026-09-02');
    const t = [p, test_('negative', '2026-12-10')];
    for (const order of [t, [...t].reverse()]) {
      assert.deepEqual(statusOf(order), {
        status: 'positiveNotLinked',
        positiveDate: '2026-09-02',
        positiveTestId: p.id,
        reasonNotLinked: null,
        conflicting: { laterDate: '2026-12-10', laterFinal: 'negative' },
      });
    }
  });
  test('dated by the earliest positive test; positiveTestId is the latest positive', () => {
    const early = test_('positive', '2026-03-01');
    const late = test_('positive', '2026-09-02');
    for (const order of [[early, late], [late, early]]) {
      const s = statusOf(order);
      assert.deepEqual(s, { status: 'positiveNotLinked', positiveDate: '2026-03-01', positiveTestId: late.id, reasonNotLinked: null, conflicting: null });
    }
  });
  test('a negative test before the first positive is not conflicting', () => {
    const p = test_('positive', '2026-09-02');
    const s = statusOf([test_('negative', '2025-04-01'), test_('inconclusive', '2026-08-01'), p]);
    assert.deepEqual(s, { status: 'positiveNotLinked', positiveDate: '2026-09-02', positiveTestId: p.id, reasonNotLinked: null, conflicting: null });
  });
  test('conflicting names the earliest later test that conflicts', () => {
    const s = statusOf([test_('positive', '2026-03-01'), test_('negative', '2026-06-01'), test_('inconclusive', '2026-05-01')]);
    assert.deepEqual((s as { conflicting: unknown }).conflicting, { laterDate: '2026-05-01', laterFinal: 'inconclusive' });
  });
  test('a negative between two positive tests is conflicting', () => {
    const s = statusOf([test_('positive', '2026-03-01'), test_('negative', '2026-05-01'), test_('positive', '2026-09-02')]);
    assert.equal(s.status, 'positiveNotLinked');
    assert.equal((s as { positiveDate: string }).positiveDate, '2026-03-01');
    assert.deepEqual((s as { conflicting: unknown }).conflicting, { laterDate: '2026-05-01', laterFinal: 'negative' });
  });
  test('conflicting is named when linked, too', () => {
    const s = statusOf([test_('positive', '2026-09-02', '10:00', [yes('2026-09-03')]), test_('inconclusive', '2026-12-10')]);
    assert.deepEqual(s, {
      status: 'positiveLinked',
      positiveDate: '2026-09-02',
      linkedOn: '2026-09-03',
      linkedBy: 'recorded',
      conflicting: { laterDate: '2026-12-10', laterFinal: 'inconclusive' },
    });
  });
});

describe('S5: linked or not (scenarios 4, 11 and 12)', () => {
  test('a positive test with no linkage answer and no enrolment: not linked, no reason', () => {
    const p = test_('positive', '2026-12-11');
    assert.deepEqual(statusOf([p]), { status: 'positiveNotLinked', positiveDate: '2026-12-11', positiveTestId: p.id, reasonNotLinked: null, conflicting: null });
  });
  test('linked No with a reason: not linked, naming the reason (scenario 11)', () => {
    const p = test_('positive', '2026-12-11', '10:00', [no('2026-12-11T10:00', refused)]);
    assert.deepEqual(statusOf([p]), { status: 'positiveNotLinked', positiveDate: '2026-12-11', positiveTestId: p.id, reasonNotLinked: refused, conflicting: null });
  });
  test('linked Yes on the day of the test (scenario 4)', () => {
    const s = statusOf([test_('positive', '2026-12-18', '09:00', [yes('2026-12-18', '2026-12-18T09:00')])]);
    assert.deepEqual(s, { status: 'positiveLinked', positiveDate: '2026-12-18', linkedOn: '2026-12-18', linkedBy: 'recorded', conflicting: null });
  });
  test('several positive tests linked Yes: the earliest linkage date is shown', () => {
    const s = statusOf([test_('positive', '2026-03-01', '10:00', [yes('2026-05-01')]), test_('positive', '2026-02-01', '10:00', [yes('2026-04-01')])]);
    assert.deepEqual(s, { status: 'positiveLinked', positiveDate: '2026-02-01', linkedOn: '2026-04-01', linkedBy: 'recorded', conflicting: null });
  });
  test('an active enrolment links, dated by its enrolment date (scenario 12)', () => {
    const s = statusOf([test_('positive', '2026-12-11')], { enrolments: [{ dateEnrolled: '2026-12-16', dateCompleted: null }] });
    assert.deepEqual(s, { status: 'positiveLinked', positiveDate: '2026-12-11', linkedOn: '2026-12-16', linkedBy: 'enrolment', conflicting: null });
  });
  test('an ended enrolment links too (scenario 12, C6)', () => {
    const s = statusOf([test_('positive', '2026-12-11')], { enrolments: [{ dateEnrolled: '2026-12-16', dateCompleted: '2026-12-17' }] });
    assert.deepEqual(s, { status: 'positiveLinked', positiveDate: '2026-12-11', linkedOn: '2026-12-16', linkedBy: 'enrolment', conflicting: null });
  });
  test('several enrolments: the earliest dateEnrolled', () => {
    const s = statusOf([test_('positive', '2026-01-11')], {
      enrolments: [
        { dateEnrolled: '2026-06-01', dateCompleted: null },
        { dateEnrolled: '2026-02-01', dateCompleted: '2026-04-01' },
      ],
    });
    assert.equal((s as { linkedOn: string }).linkedOn, '2026-02-01');
  });
  test('an enrolment before the positive test counts (S5 says "has, or had")', () => {
    const s = statusOf([test_('positive', '2026-12-11')], { enrolments: [{ dateEnrolled: '2024-03-05', dateCompleted: null }] });
    assert.deepEqual(s, { status: 'positiveLinked', positiveDate: '2026-12-11', linkedOn: '2024-03-05', linkedBy: 'enrolment', conflicting: null });
  });
  test('a recorded Yes comes before an enrolment', () => {
    const s = statusOf([test_('positive', '2026-09-02', '10:00', [yes('2026-12-16')])], { enrolments: [{ dateEnrolled: '2026-10-01', dateCompleted: null }] });
    assert.deepEqual(s, { status: 'positiveLinked', positiveDate: '2026-09-02', linkedOn: '2026-12-16', linkedBy: 'recorded', conflicting: null });
  });
  test('a recorded No does not count against an enrolment', () => {
    const s = statusOf([test_('positive', '2026-12-11', '10:00', [no('2026-12-11T10:00', died)])], {
      enrolments: [{ dateEnrolled: '2026-12-16', dateCompleted: null }],
    });
    assert.deepEqual(s, { status: 'positiveLinked', positiveDate: '2026-12-11', linkedOn: '2026-12-16', linkedBy: 'enrolment', conflicting: null });
  });
});

describe('S8: the newest linkage answer of a test counts (scenario 11)', () => {
  test('No on 11 Dec, then Yes recorded on 16 Dec: linked on 16 Dec, whatever order the answers come in', () => {
    const answers = [no('2026-12-11T10:00', refused), yes('2026-12-16', '2026-12-18T09:00')];
    for (const linkage of [answers, [...answers].reverse()]) {
      const s = statusOf([test_('positive', '2026-12-11', '10:00', linkage)]);
      assert.deepEqual(s, { status: 'positiveLinked', positiveDate: '2026-12-11', linkedOn: '2026-12-16', linkedBy: 'recorded', conflicting: null });
    }
  });
  test('Yes, then No recorded later: not linked, with the reason of the No', () => {
    const answers = [yes('2026-12-12', '2026-12-12T09:00'), no('2026-12-15T11:00', died)];
    for (const linkage of [answers, [...answers].reverse()]) {
      const p = test_('positive', '2026-12-11', '10:00', linkage);
      assert.deepEqual(statusOf([p]), { status: 'positiveNotLinked', positiveDate: '2026-12-11', positiveTestId: p.id, reasonNotLinked: died, conflicting: null });
    }
  });
  test('No with a reason, then No with none: no reason', () => {
    const p = test_('positive', '2026-12-11', '10:00', [no('2026-12-11T10:00', refused), no('2026-12-14T10:00', null)]);
    assert.equal((statusOf([p]) as { reasonNotLinked: unknown }).reasonNotLinked, null);
  });
});

describe('"Today" is handed in', () => {
  test('the same tests read differently on different days; nothing reads the clock', () => {
    const t = [test_('inconclusive', '2026-06-03')];
    assert.equal((statusOf(t, { today: '2026-06-16' }) as { retestDue: boolean }).retestDue, false);
    assert.equal((statusOf(t, { today: '2026-06-17' }) as { retestDue: boolean }).retestDue, true);
  });
});
