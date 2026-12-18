import { describe, expect, it } from 'vitest';
import { ALGORITHM_TABLE, finalResult } from './algorithm.ts';
import { addDays, addMonths, dateRefusal } from './dates.ts';
import { testingStatus, type SavedTest } from './status.ts';

const test = (id: string, datetime: string, final: SavedTest['final'], linkage: SavedTest['linkage'] = []): SavedTest => ({
  id,
  datetime,
  final,
  linkage,
});
const status = (tests: SavedTest[], today = '2026-12-18', enrolments: { dateEnrolled: string; dateCompleted: string | null }[] = [], more = {}) =>
  testingStatus({ tests, enrolments, today, retestIntervalMonths: 12, inconclusiveRetestDays: 14, ...more });

describe('the algorithm (A0 to A6)', () => {
  it.each([
    [null, null, null, null, 'A0'],
    ['nonReactive', null, 'negative', null, 'A1'],
    ['reactive', null, null, 'confirmatory', 'A2'],
    ['reactive', 'reactive', 'positive', null, 'A3'],
    ['reactive', 'nonReactive', 'inconclusive', null, 'A4'],
    ['invalid', null, null, 'repeatScreening', 'A5'],
    ['reactive', 'invalid', null, 'repeatConfirmatory', 'A6'],
  ] as const)('%s then %s', (screening, confirmatory, final, next, rule) => {
    expect(finalResult({ screening, confirmatory })).toEqual({ final, next, rule });
  });
  it('ignores a confirmatory result when the screening result is not reactive', () => {
    expect(finalResult({ screening: 'nonReactive', confirmatory: 'reactive' }).rule).toBe('A1');
    expect(finalResult({ screening: 'invalid', confirmatory: 'reactive' }).rule).toBe('A5');
    expect(finalResult({ screening: null, confirmatory: 'reactive' }).rule).toBe('A0');
  });
  it('has one table line for each rule', () => {
    expect(ALGORITHM_TABLE.map((l) => l.rule)).toEqual(['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6']);
  });
});

describe('dates', () => {
  it('adds calendar months, clamped to the last day of the month', () => {
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
    expect(addMonths('2025-12-18', 12)).toBe('2026-12-18');
    expect(addMonths('2026-12-18', 12)).toBe('2027-12-18');
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29');
  });
  it('adds days', () => {
    expect(addDays('2026-12-18', 14)).toBe('2027-01-01');
    expect(addDays('2026-02-20', 14)).toBe('2026-03-06');
  });
  it('refuses dates in the order future, before birth, before the test', () => {
    const base = { today: '2026-12-18', birthDate: '1995-06-01', notBefore: null };
    expect(dateRefusal('2026-12-19', base)).toBe('future');
    expect(dateRefusal('2026-12-18', base)).toBeNull();
    expect(dateRefusal('1995-05-31', base)).toBe('beforeBirth');
    expect(dateRefusal('1995-06-01', base)).toBeNull();
    expect(dateRefusal('2026-12-09', { ...base, notBefore: '2026-12-11' })).toBe('beforeTest');
    expect(dateRefusal('2026-12-11', { ...base, notBefore: '2026-12-11' })).toBeNull();
    expect(dateRefusal('2026-12-19', { ...base, notBefore: '2026-12-25' })).toBe('future');
  });
});

describe('the status (S1 to S8)', () => {
  it('S1 never tested', () => {
    expect(status([])).toEqual({ status: 'neverTested' });
  });
  it('S3 negative: retest from the date plus the interval; due on and after it', () => {
    const t = [test('a', '2025-12-18T10:00', 'negative')];
    expect(status(t, '2026-12-17')).toEqual({ status: 'negative', testDate: '2025-12-18', retestFrom: '2026-12-18', retestDue: false });
    expect(status(t, '2026-12-18')).toMatchObject({ retestDue: true });
    expect(status([test('b', '2026-08-31T10:00', 'negative')], '2026-12-18', [], { retestIntervalMonths: 6 })).toMatchObject({
      retestFrom: '2027-02-28',
    });
  });
  it('S4 inconclusive: retest after the days', () => {
    expect(status([test('a', '2026-06-03T10:00', 'inconclusive')])).toEqual({
      status: 'inconclusive',
      testDate: '2026-06-03',
      retestFrom: '2026-06-17',
      retestDue: true,
    });
  });
  it('the latest test decides when none is positive', () => {
    const t = [test('a', '2025-02-14T09:00', 'negative'), test('b', '2026-06-03T09:00', 'inconclusive')];
    expect(status(t)).toMatchObject({ status: 'inconclusive', testDate: '2026-06-03' });
  });
  it('S2 and S6 a positive stays the status; a later negative is conflicting', () => {
    const t = [test('a', '2026-09-02T09:00', 'positive'), test('b', '2026-12-10T09:00', 'negative')];
    expect(status(t)).toEqual({
      status: 'positiveNotLinked',
      positiveDate: '2026-09-02',
      positiveTestId: 'a',
      reasonNotLinked: null,
      conflicting: { laterDate: '2026-12-10', laterFinal: 'negative' },
    });
  });
  it('S2 is dated by the earliest positive; the linkage goes on the latest positive', () => {
    const t = [test('a', '2026-09-02T09:00', 'positive'), test('b', '2026-10-02T09:00', 'positive')];
    expect(status(t)).toMatchObject({ positiveDate: '2026-09-02', positiveTestId: 'b', conflicting: null });
  });
  it('S6 names the earliest later conflicting test; a negative before the positive does not conflict', () => {
    const t = [
      test('n0', '2026-01-02T09:00', 'negative'),
      test('p', '2026-03-02T09:00', 'positive'),
      test('i', '2026-04-02T09:00', 'inconclusive'),
      test('n', '2026-05-02T09:00', 'negative'),
    ];
    expect(status(t)).toMatchObject({ conflicting: { laterDate: '2026-04-02', laterFinal: 'inconclusive' } });
    expect(status(t.slice(0, 2))).toMatchObject({ conflicting: null });
  });
  it('S7 at the same date and time, positive counts as later than inconclusive and negative', () => {
    const same = '2026-12-01T10:00';
    expect(status([test('a', same, 'positive'), test('b', same, 'negative')])).toMatchObject({ conflicting: null });
    expect(status([test('a', same, 'negative'), test('b', same, 'inconclusive')])).toMatchObject({ status: 'inconclusive' });
  });
  it('S5 linked by a recorded Yes, dated by the answer (the earliest)', () => {
    const yes = (date: string | null, at: string) => ({ linked: true, date, reason: null, recordedAt: at });
    const t = [test('a', '2026-12-11T09:00', 'positive', [yes('2026-12-16', '2026-12-16T09:00:00.000Z')]), test('b', '2026-12-12T09:00', 'positive', [yes('2026-12-14', '2026-12-14T09:00:00.000Z')])];
    expect(status(t)).toMatchObject({ status: 'positiveLinked', linkedOn: '2026-12-14', linkedBy: 'recorded' });
    expect(status([test('a', '2026-12-11T09:00', 'positive', [yes(null, '2026-12-11T09:00:00.000Z')])])).toMatchObject({ linkedOn: '2026-12-11' });
  });
  it('S5 linked by an enrolment, active or ended (the earliest); a recorded No does not count against it', () => {
    const no = { linked: false, date: null, reason: 'r', recordedAt: '2026-12-11T09:00:00.000Z' };
    const t = [test('a', '2026-12-11T09:00', 'positive', [no])];
    const enrolments = [
      { dateEnrolled: '2026-12-16', dateCompleted: null },
      { dateEnrolled: '2026-12-14', dateCompleted: '2026-12-15' },
    ];
    expect(status(t, '2026-12-18', enrolments)).toMatchObject({ status: 'positiveLinked', linkedOn: '2026-12-14', linkedBy: 'enrolment' });
  });
  it('S5 not linked names the reason of the last recorded No', () => {
    const no = { linked: false, date: null, reason: 'refusal', recordedAt: '2026-12-11T09:00:00.000Z' };
    expect(status([test('a', '2026-12-11T09:00', 'positive', [no])])).toMatchObject({ status: 'positiveNotLinked', reasonNotLinked: 'refusal' });
  });
  it('S8 the linkage answer recorded last counts', () => {
    const no = { linked: false, date: null, reason: 'refusal', recordedAt: '2026-12-11T09:00:00.000Z' };
    const yes = { linked: true, date: '2026-12-16', reason: null, recordedAt: '2026-12-17T09:00:00.000Z' };
    expect(status([test('a', '2026-12-11T09:00', 'positive', [yes, no])])).toMatchObject({ status: 'positiveLinked', linkedOn: '2026-12-16' });
    const noLater = { ...no, recordedAt: '2026-12-18T09:00:00.000Z' };
    expect(status([test('a', '2026-12-11T09:00', 'positive', [yes, noLater])])).toMatchObject({ status: 'positiveNotLinked' });
  });
});
