// Rules F4 to F6 of the spec (scenarios 14 to 16), and the date arithmetic of T4 and T5 (scenarios
// 9 and 10), through what its interface gives `src/clinical/dates.ts`: addMonths, addDays and
// dateRefusal. Pure: "today" is handed in. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { addDays, addMonths, dateRefusal, today } from './module.mts';

describe('addMonths: calendar months, a day the month lacks becoming its last day', () => {
  test('12 months on: the same day a year later (scenario 9)', () => {
    assert.equal(addMonths('2025-12-19', 12), '2026-12-19');
    assert.equal(addMonths('2026-09-04', 12), '2027-09-04');
  });
  test('31 Aug 2026 plus 6: 28 Feb 2027 (scenario 9)', () => {
    assert.equal(addMonths('2026-08-31', 6), '2027-02-28');
  });
  test('into a leap February: 31 Aug 2027 plus 6 is 29 Feb 2028', () => {
    assert.equal(addMonths('2027-08-31', 6), '2028-02-29');
  });
  test('29 Feb 2028 plus 12: 28 Feb 2029', () => {
    assert.equal(addMonths('2028-02-29', 12), '2029-02-28');
  });
  test('31 Jan plus 1; 31 Mar plus 3 (a 30-day month)', () => {
    assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
    assert.equal(addMonths('2026-03-31', 3), '2026-06-30');
  });
  test('across a year’s end, and nothing added', () => {
    assert.equal(addMonths('2026-11-15', 3), '2027-02-15');
    assert.equal(addMonths('2026-12-19', 0), '2026-12-19');
  });
});

describe('addDays', () => {
  test('10 Dec 2026 plus 14: 24 Dec 2026 (scenario 10)', () => {
    assert.equal(addDays('2026-12-10', 14), '2026-12-24');
  });
  test('across a month’s and a year’s end', () => {
    assert.equal(addDays('2026-12-25', 14), '2027-01-08');
    assert.equal(addDays('2026-01-25', 14), '2026-02-08');
  });
  test('into and over a leap day', () => {
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
    assert.equal(addDays('2028-02-20', 14), '2028-03-05');
    assert.equal(addDays('2027-02-20', 14), '2027-03-06');
  });
});

describe('F4, F5: Since and a birth date (no earlier limit)', () => {
  const refusal = (date: string, on = today) => dateRefusal(date, { today: on, notBefore: null });
  test('today and earlier: accepted', () => {
    assert.equal(refusal(today), null);
    assert.equal(refusal('2015-03-03'), null);
    assert.equal(refusal('1906-12-19'), null);
  });
  test('tomorrow: refused as in the future (scenario 15)', () => {
    assert.equal(refusal('2026-12-20'), 'future');
    assert.equal(refusal('2027-01-01'), 'future');
  });
  test('"today" is handed in', () => {
    assert.equal(refusal('2026-12-19', '2026-12-18'), 'future');
    assert.equal(refusal('2027-03-01', '2027-03-01'), null);
  });
});

describe('F6: Ended on', () => {
  const ended = (date: string, start: string | null, on = today) => dateRefusal(date, { today: on, notBefore: start });
  test('a relationship since 1 May 2020: today accepted (scenario 16)', () => {
    assert.equal(ended(today, '2020-05-01'), null);
  });
  test('tomorrow refused as in the future (scenario 16)', () => {
    assert.equal(ended('2026-12-20', '2020-05-01'), 'future');
  });
  test('30 Apr 2020 refused as before the start; 1 May 2020, the start itself, accepted (scenario 16)', () => {
    assert.equal(ended('2020-04-30', '2020-05-01'), 'beforeStart');
    assert.equal(ended('2019-12-31', '2020-05-01'), 'beforeStart');
    assert.equal(ended('2020-05-01', '2020-05-01'), null);
    assert.equal(ended('2020-05-02', '2020-05-01'), null);
  });
  test('no start date: any date up to today accepted, 1 Jan 2000 among them (scenario 16)', () => {
    assert.equal(ended('2000-01-01', null), null);
    assert.equal(ended(today, null), null);
    assert.equal(ended('2026-12-20', null), 'future');
  });
  test('checked in that order: a date in the future and before the start is "future"', () => {
    assert.equal(ended('2026-12-20', '2027-01-10'), 'future');
  });
  test('a start date today: today accepted, yesterday refused', () => {
    assert.equal(ended(today, today), null);
    assert.equal(ended('2026-12-18', today), 'beforeStart');
  });
});
