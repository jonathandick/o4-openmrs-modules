// The age, the dates and the dates refused, rules G1 and M2 of the spec, through what its
// interface gives `src/clinical/dates.ts`: ageInMonths, addDays, daysBetween and dateRefusal. The
// cases are the spec's scenarios 7, 8, 9, 17 and 18 and the edges of each rule. Pure: no browser,
// no backend, no clock ("today" is handed in). Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { addDays, ageInMonths, dateRefusal, daysBetween, specText } from './module.mts';

const today = '2026-12-18';
const born = '2025-03-12'; // the child of the scenarios: 21 months on 18 Dec 2026

describe('The rules table', () => {
  test('the spec has rules G1, M1 and M2', () => {
    for (const r of ['G1', 'M1', 'M2']) assert.match(specText, new RegExp(`\\| ${r} \\|`), r);
  });
});

describe('G1: the age in whole calendar months', () => {
  test('the child of the scenarios: 21 months on 18 Dec 2026', () => {
    assert.equal(ageInMonths(born, today), 21);
  });
  test('scenario 7: born 19 Jun 2026 is 5 months; 18 Jun 2026, 6; 19 Dec 2021, 59; 18 Dec 2021, 60', () => {
    assert.equal(ageInMonths('2026-06-19', today), 5);
    assert.equal(ageInMonths('2026-06-18', today), 6);
    assert.equal(ageInMonths('2021-12-19', today), 59);
    assert.equal(ageInMonths('2021-12-18', today), 60);
  });
  test('a month is reached on the birth day of the month, not the day before', () => {
    assert.equal(ageInMonths(born, '2026-12-11'), 20);
    assert.equal(ageInMonths(born, '2026-12-12'), 21);
    assert.equal(ageInMonths(born, '2026-12-13'), 21);
  });
  test('on the birth date: 0', () => {
    assert.equal(ageInMonths(born, born), 0);
  });
  test('across a year end: born 15 Nov 2025, 1 on 15 Dec 2025, 1 on 14 Jan 2026, 2 on 15 Jan 2026', () => {
    assert.equal(ageInMonths('2025-11-15', '2025-12-15'), 1);
    assert.equal(ageInMonths('2025-11-15', '2026-01-14'), 1);
    assert.equal(ageInMonths('2025-11-15', '2026-01-15'), 2);
  });
  test('a birth on the 31st, by the formula: 0 on 28 Feb, 1 on 31 Mar (day earlier than the birth day, then not)', () => {
    assert.equal(ageInMonths('2026-01-31', '2026-02-28'), 0);
    assert.equal(ageInMonths('2026-01-31', '2026-03-30'), 1);
    assert.equal(ageInMonths('2026-01-31', '2026-03-31'), 2);
  });
});

describe('addDays and daysBetween', () => {
  test('addDays: 18 Dec + 7 is 25 Dec 2026; 11 Dec + 7 is 18 Dec; 28 Dec + 7 is 4 Jan 2027', () => {
    assert.equal(addDays('2026-12-18', 7), '2026-12-25');
    assert.equal(addDays('2026-12-11', 7), '2026-12-18');
    assert.equal(addDays('2026-12-28', 7), '2027-01-04');
  });
  test('addDays: a leap day, and 0', () => {
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
    assert.equal(addDays('2027-02-28', 1), '2027-03-01');
    assert.equal(addDays('2026-12-18', 0), '2026-12-18');
  });
  test('addDays: across the end of March and of October (summer time in some zones)', () => {
    assert.equal(addDays('2026-03-28', 2), '2026-03-30');
    assert.equal(addDays('2026-10-24', 2), '2026-10-26');
  });
  test('daysBetween: 20 Nov to 18 Dec 2026 is 28; 28 Aug to 18 Dec is 112; 29 Aug to 18 Dec is 111', () => {
    assert.equal(daysBetween('2026-11-20', '2026-12-18'), 28);
    assert.equal(daysBetween('2026-08-28', '2026-12-18'), 112);
    assert.equal(daysBetween('2026-08-29', '2026-12-18'), 111);
  });
  test('daysBetween: 4 Dec to 18 Dec is 14; the same day is 0; across a year end', () => {
    assert.equal(daysBetween('2026-12-04', '2026-12-18'), 14);
    assert.equal(daysBetween('2026-12-18', '2026-12-18'), 0);
    assert.equal(daysBetween('2026-12-25', '2027-01-01'), 7);
  });
  test('daysBetween: across the end of March and of October', () => {
    assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
    assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2);
  });
});

describe('M2: dates refused', () => {
  const admit = (date: string, o: { birthDate?: string; latestDischarge?: string | null; latestMeasurement?: string | null; today?: string } = {}) =>
    dateRefusal(date, {
      form: 'admit',
      today: o.today ?? today,
      birthDate: o.birthDate ?? born,
      latestMeasurement: o.latestMeasurement ?? null,
      latestDischarge: o.latestDischarge ?? null,
    });
  const visitOn = (date: string, latestMeasurement: string, o: { birthDate?: string; today?: string } = {}) =>
    dateRefusal(date, { form: 'visit', today: o.today ?? today, birthDate: o.birthDate ?? born, latestMeasurement, latestDischarge: null });
  const dischargeOn = (date: string, latestMeasurement: string, o: { today?: string } = {}) =>
    dateRefusal(date, { form: 'discharge', today: o.today ?? today, birthDate: born, latestMeasurement, latestDischarge: null });

  test('an admission today, for a child of 21 months never admitted: accepted', () => {
    assert.equal(admit(today), null);
  });
  test('in the future, in each form: future (scenario 8)', () => {
    assert.equal(admit('2026-12-19'), 'future');
    assert.equal(visitOn('2026-12-19', '2026-12-11'), 'future');
    assert.equal(dischargeOn('2026-12-19', '2026-12-11'), 'future');
  });
  test('"today" is handed in: 19 Dec 2026 is accepted when today is 19 Dec', () => {
    assert.equal(admit('2026-12-19', { today: '2026-12-19' }), null);
    assert.equal(visitOn('2026-12-19', '2026-12-11', { today: '2026-12-19' }), null);
  });
  test('an admission before the birth date: beforeBirth (scenario 8), not outsideAge', () => {
    assert.equal(admit('2025-03-11'), 'beforeBirth');
    assert.equal(admit('2024-01-01'), 'beforeBirth');
  });
  test('an admission on the birth date: outsideAge (0 months), not beforeBirth', () => {
    assert.equal(admit(born), 'outsideAge');
  });
  test('scenario 7: 5 months refused, 6 accepted, 59 accepted, 60 refused', () => {
    assert.equal(admit(today, { birthDate: '2026-06-19' }), 'outsideAge');
    assert.equal(admit(today, { birthDate: '2026-06-18' }), null);
    assert.equal(admit(today, { birthDate: '2021-12-19' }), null);
    assert.equal(admit(today, { birthDate: '2021-12-18' }), 'outsideAge');
  });
  test('the age is on the date of admission, not today', () => {
    // Born 18 Jun 2026: 6 months on 18 Dec, 5 on 17 Dec.
    assert.equal(admit('2026-12-17', { birthDate: '2026-06-18' }), 'outsideAge');
    // Born 18 Dec 2021: 60 months today, 59 on 17 Dec.
    assert.equal(admit('2026-12-17', { birthDate: '2021-12-18' }), null);
  });
  test('an admission before the latest discharge: beforeLast; on its day or after: accepted (scenario 18)', () => {
    assert.equal(admit('2026-03-16', { latestDischarge: '2026-03-17' }), 'beforeLast');
    assert.equal(admit('2026-03-17', { latestDischarge: '2026-03-17' }), null);
    assert.equal(admit(today, { latestDischarge: '2026-03-17' }), null);
  });
  test('a visit on or before the latest measurement: notAfterLast; the day after: accepted (scenario 9)', () => {
    assert.equal(visitOn('2026-12-11', '2026-12-11'), 'notAfterLast');
    assert.equal(visitOn('2026-12-04', '2026-12-11'), 'notAfterLast');
    assert.equal(visitOn('2026-12-12', '2026-12-11'), null);
    assert.equal(visitOn(today, '2026-12-11'), null);
  });
  test('a visit is not refused for the age (only an admission is)', () => {
    assert.equal(visitOn(today, '2026-12-11', { birthDate: '2021-12-18' }), null);
  });
  test('a discharge before the latest measurement: beforeLast; on its day: accepted (scenario 17)', () => {
    assert.equal(dischargeOn('2026-12-10', '2026-12-11'), 'beforeLast');
    assert.equal(dischargeOn('2026-12-11', '2026-12-11'), null);
    assert.equal(dischargeOn(today, '2026-12-11'), null);
  });
  test('checked in the order of M2', () => {
    // future before beforeLast / notAfterLast.
    assert.equal(admit('2026-12-19', { latestDischarge: '2026-12-25' }), 'future');
    // beforeBirth before outsideAge and beforeLast.
    assert.equal(admit('2025-03-01', { latestDischarge: '2026-03-17' }), 'beforeBirth');
    // outsideAge before beforeLast: born 12 Mar 2025 is 4 months on 1 Aug 2025, before a discharge of 17 Mar 2026.
    assert.equal(admit('2025-08-01', { latestDischarge: '2026-03-17' }), 'outsideAge');
  });
});
