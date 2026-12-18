// Rules D1 and D2 of the spec (scenario 11's and 13's edges), through what its interface gives
// `src/clinical/dates.ts`: dateRefusal and nextSessionRefusal. Pure: "today" is handed in. Not
// proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { birthDate, dateRefusal, nextSessionRefusal, today } from './module.mts';

const refusal = (date: string, notBefore: string | null = null, on = today) => dateRefusal(date, { today: on, birthDate, notBefore });

describe('D1: a baseline with no earlier closure (scenario 11, Start an episode)', () => {
  test('today and the days before it, back to the birth date, are accepted', () => {
    assert.equal(refusal(today), null);
    assert.equal(refusal('2026-12-17'), null);
    assert.equal(refusal('2001-07-01'), null);
    assert.equal(refusal(birthDate), null, 'the birth date itself');
  });
  test('tomorrow is refused as in the future', () => {
    assert.equal(refusal('2026-12-19'), 'future');
    assert.equal(refusal('2027-01-01'), 'future');
  });
  test('the day before the birth date is refused as before birth', () => {
    assert.equal(refusal('1990-03-14'), 'beforeBirth');
    assert.equal(refusal('1989-12-31'), 'beforeBirth');
  });
  test('"today" is handed in, not read from the clock', () => {
    assert.equal(refusal('2026-12-15', null, '2026-12-14'), 'future');
    assert.equal(refusal('2027-06-01', null, '2027-06-01'), null);
  });
});

describe('D1: before a given earlier date', () => {
  test('a follow-up session after 11 Dec 2026: 10 Dec refused, 11 Dec (the same date) accepted (scenario 11)', () => {
    assert.equal(refusal('2026-12-10', '2026-12-11'), 'beforeEarlier');
    assert.equal(refusal('2026-12-11', '2026-12-11'), null);
    assert.equal(refusal('2026-12-12', '2026-12-11'), null);
  });
  test('a closure after a session on 11 Dec 2026: any date before it refused (scenario 11)', () => {
    assert.equal(refusal('2026-12-01', '2026-12-11'), 'beforeEarlier');
    assert.equal(refusal('2025-12-11', '2026-12-11'), 'beforeEarlier');
    assert.equal(refusal(today, '2026-12-11'), null);
  });
  test('a new baseline after a closure on 14 Apr 2025: 13 Apr refused, 14 Apr accepted (scenario 13)', () => {
    assert.equal(refusal('2025-04-13', '2025-04-14'), 'beforeEarlier');
    assert.equal(refusal('2025-04-14', '2025-04-14'), null);
  });
  test('across a year’s end', () => {
    assert.equal(refusal('2025-12-31', '2026-01-01'), 'beforeEarlier');
  });
});

describe('D1: the order of the checks: future, then before birth, then before the earlier date', () => {
  test('in the future and before the earlier date: future', () => {
    assert.equal(refusal('2026-12-20', '2026-12-25'), 'future');
  });
  test('before birth and before the earlier date: before birth', () => {
    assert.equal(refusal('1990-03-14', '2026-12-11'), 'beforeBirth');
  });
  test('in the future and before birth (a birth date after today, impossible but ordered): future', () => {
    assert.equal(dateRefusal('2026-12-20', { today, birthDate: '2027-01-10', notBefore: null }), 'future');
  });
});

describe('D2: the next session must be after the date of session', () => {
  test('on the date of session: refused', () => assert.equal(nextSessionRefusal('2026-12-18', '2026-12-18'), 'notAfterSession'));
  test('before it: refused', () => {
    assert.equal(nextSessionRefusal('2026-12-17', '2026-12-18'), 'notAfterSession');
    assert.equal(nextSessionRefusal('2025-01-01', '2026-12-18'), 'notAfterSession');
  });
  test('the day after: accepted', () => {
    assert.equal(nextSessionRefusal('2026-12-19', '2026-12-18'), null);
    assert.equal(nextSessionRefusal('2026-12-12', '2026-12-11'), null);
  });
  test('scenario 3: 1 Jan 2027 after 18 Dec 2026, across the year, accepted', () => {
    assert.equal(nextSessionRefusal('2027-01-01', '2026-12-18'), null);
    assert.equal(nextSessionRefusal('2027-01-01', '2026-12-31'), null);
    assert.equal(nextSessionRefusal('2026-12-31', '2027-01-01'), 'notAfterSession');
  });
  test('a next session in the past is not refused by D2 when it is after the session (a session typed late)', () => {
    assert.equal(nextSessionRefusal('2026-12-10', '2026-12-04'), null);
  });
});
