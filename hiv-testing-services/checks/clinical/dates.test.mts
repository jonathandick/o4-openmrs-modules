// The date rules of the spec, through what its interface gives `src/clinical/dates.ts`: addMonths
// (calendar months, clamped to the month's last day), addDays and dateRefusal (scenario 8). Pure:
// no browser, no backend, no clock. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { addDays, addMonths, dateRefusal } from './module.mts';

describe('addMonths: calendar months, a day the month lacks becomes its last day', () => {
  test('a year after a negative test (scenarios 3 and 13)', () => {
    assert.equal(addMonths('2026-12-18', 12), '2027-12-18');
    assert.equal(addMonths('2025-12-18', 12), '2026-12-18');
  });
  test('31 Aug 2026 plus 6 months is 28 Feb 2027 (scenario 13)', () => {
    assert.equal(addMonths('2026-08-31', 6), '2027-02-28');
  });
  test('into a leap February, and from 29 Feb a year on', () => {
    assert.equal(addMonths('2027-08-31', 6), '2028-02-29');
    assert.equal(addMonths('2028-02-29', 12), '2029-02-28');
  });
  test('to a 30-day month, and across a year', () => {
    assert.equal(addMonths('2026-03-31', 1), '2026-04-30');
    assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
    assert.equal(addMonths('2026-11-30', 3), '2027-02-28');
    assert.equal(addMonths('2026-10-15', 3), '2027-01-15');
  });
  test('a day every month has is kept; 0 months is the same day', () => {
    assert.equal(addMonths('2026-05-28', 9), '2027-02-28');
    assert.equal(addMonths('2026-06-03', 0), '2026-06-03');
  });
});

describe('addDays', () => {
  test('14 days after 18 Dec 2026 is 1 Jan 2027 (scenario 5)', () => {
    assert.equal(addDays('2026-12-18', 14), '2027-01-01');
  });
  test('14 days after 3 Jun 2026 is 17 Jun 2026 (scenario 14)', () => {
    assert.equal(addDays('2026-06-03', 14), '2026-06-17');
  });
  test('across month ends, a leap day, and 0', () => {
    assert.equal(addDays('2026-02-28', 1), '2026-03-01');
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
    assert.equal(addDays('2026-01-25', 14), '2026-02-08');
    assert.equal(addDays('2026-06-03', 0), '2026-06-03');
  });
});

describe('dateRefusal (scenario 8)', () => {
  const today = '2026-12-18';
  const birthDate = '1995-06-01';
  const testDate = (d: string) => dateRefusal(d, { today, birthDate, notBefore: null });
  const linkageDate = (d: string, notBefore = '2026-12-11') => dateRefusal(d, { today, birthDate, notBefore });

  test('today and the days before it, back to the birth date, are accepted', () => {
    assert.equal(testDate(today), null);
    assert.equal(testDate('2026-12-17'), null);
    assert.equal(testDate(birthDate), null, 'the birth date itself');
  });
  test('tomorrow is refused as in the future', () => {
    assert.equal(testDate('2026-12-19'), 'future');
    assert.equal(testDate('2027-01-01'), 'future');
  });
  test('the day before the birth date is refused as before birth', () => {
    assert.equal(testDate('1995-05-31'), 'beforeBirth');
    assert.equal(testDate('1990-01-01'), 'beforeBirth');
  });
  test('a linkage date before the date of the test is refused; the date of the test itself is accepted', () => {
    assert.equal(linkageDate('2026-12-10'), 'beforeTest');
    assert.equal(linkageDate('2026-12-11'), null);
    assert.equal(linkageDate('2026-12-16'), null);
  });
  test('a linkage date tomorrow is refused as in the future', () => {
    assert.equal(linkageDate('2026-12-19'), 'future');
  });
  test('checked in the order future, beforeBirth, beforeTest', () => {
    assert.equal(linkageDate('1995-05-31'), 'beforeBirth', 'before birth and before the test: beforeBirth');
    // A birth date after today is not real, but shows which is checked first.
    assert.equal(dateRefusal('2026-12-20', { today, birthDate: '2026-12-25', notBefore: '2026-12-21' }), 'future');
    assert.equal(dateRefusal('2026-12-17', { today, birthDate: '2026-12-18', notBefore: '2026-12-18' }), 'beforeBirth');
  });
  test('the clock is not read: "today" is what is handed in', () => {
    assert.equal(dateRefusal('2030-01-01', { today: '2030-01-01', birthDate, notBefore: null }), null);
    assert.equal(dateRefusal('2026-12-18', { today: '2026-12-17', birthDate, notBefore: null }), 'future');
  });
});
