// Rules A1 to A4 of the spec (scenarios 3, 11, 14 and 15, and the check plan's edges: 11 and 12
// months, a birthday today, 29 February, ages 0 and 120), through what its interface gives
// `src/clinical/age.ts`: ageOn and birthdateFromAge. Pure: "today" is handed in. Not proven by
// planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ageOn, birthdateFromAge, patientBirthdate, today, type Age } from './module.mts';

const age = (birthdate: string | null, on = today, estimated = false): Age | null => {
  const a = ageOn({ birthdate, estimated, on });
  return a === null ? null : { value: a.value, unit: a.unit, estimated: a.estimated };
};
const years = (value: number, estimated = false): Age => ({ value, unit: 'years', estimated });
const months = (value: number, estimated = false): Age => ({ value, unit: 'months', estimated });

describe('A1: whole years from 1 year on', () => {
  test('scenario 3’s partner, born 2 Jun 1987: 39 y', () => {
    assert.deepEqual(age('1987-06-02'), years(39));
  });
  test('the patient, born 15 Mar 1990: 36 y', () => {
    assert.deepEqual(age(patientBirthdate), years(36));
  });
  test('a birthday today counts; tomorrow’s does not', () => {
    assert.deepEqual(age('1990-12-19'), years(36));
    assert.deepEqual(age('1990-12-20'), years(35));
  });
  test('scenario 11: born 1 Jun 2014, 12; born 19 Dec 2011, 15 that day; born 20 Dec 2011, still 14', () => {
    assert.deepEqual(age('2014-06-01'), years(12));
    assert.deepEqual(age('2011-12-19'), years(15));
    assert.deepEqual(age('2011-12-20'), years(14));
  });
  test('12 months is 1 y', () => {
    assert.deepEqual(age('2025-12-19'), years(1));
  });
  test('born 29 Feb 2016: 10 y on 27 Feb 2027, 11 y on 1 Mar 2027, 12 y on 29 Feb 2028', () => {
    assert.deepEqual(age('2016-02-29', '2027-02-27'), years(10));
    assert.deepEqual(age('2016-02-29', '2027-03-01'), years(11));
    assert.deepEqual(age('2016-02-29', '2028-02-29'), years(12));
  });
  test('"today" is handed in', () => {
    assert.deepEqual(age('1987-06-02', '2027-06-02'), years(40));
    assert.deepEqual(age('1987-06-02', '2027-06-01'), years(39));
  });
});

describe('A1: whole months under a year', () => {
  test('11 months: born 20 Dec 2025', () => {
    assert.deepEqual(age('2025-12-20'), months(11));
  });
  test('7 mo: born 19 May 2026; one day later, 6 mo', () => {
    assert.deepEqual(age('2026-05-19'), months(7));
    assert.deepEqual(age('2026-05-20'), months(6));
  });
  test('across a year’s end: born 31 Jan 2026, 10 mo on 19 Dec 2026', () => {
    assert.deepEqual(age('2026-01-31'), months(10));
  });
  test('1 mo: born 19 Nov 2026', () => {
    assert.deepEqual(age('2026-11-19'), months(1));
  });
  test('under a month: 0 mo (born 20 Nov 2026, 1 Dec 2026, today)', () => {
    assert.deepEqual(age('2026-11-20'), months(0));
    assert.deepEqual(age('2026-12-01'), months(0));
    assert.deepEqual(age(today), months(0));
  });
});

describe('A2: an estimated birth date', () => {
  test('scenario 3’s child, born about 1 Jan 2016: ~10 y', () => {
    assert.deepEqual(age('2016-01-01', today, true), years(10, true));
  });
  test('the age itself is worked out the same; only the flag differs', () => {
    assert.deepEqual(age('2016-12-19', today, true), years(10, true));
    assert.deepEqual(age('2016-12-19', today, false), years(10, false));
    assert.deepEqual(age('2026-05-19', today, true), months(7, true));
  });
});

describe('A3: no birth date', () => {
  test('unknown: null', () => {
    assert.equal(ageOn({ birthdate: null, estimated: false, on: today }), null);
    assert.equal(ageOn({ birthdate: null, estimated: true, on: today }), null);
  });
});

describe('A4: an age in years saved as an estimated birth date', () => {
  test('scenario 14: 10 on 19 Dec 2026 is born about 19 Dec 2016', () => {
    assert.equal(birthdateFromAge(10, today), '2016-12-19');
  });
  test('0 is today; 120 is accepted', () => {
    assert.equal(birthdateFromAge(0, today), today);
    assert.equal(birthdateFromAge(120, today), '1906-12-19');
  });
  test('on 29 Feb 2028, 10 is born about 28 Feb 2018', () => {
    assert.equal(birthdateFromAge(10, '2028-02-29'), '2018-02-28');
    assert.equal(birthdateFromAge(1, '2028-02-29'), '2027-02-28');
  });
  test('"today" is handed in', () => {
    assert.equal(birthdateFromAge(36, '2027-01-05'), '1991-01-05');
  });
  test('scenario 15: 121, −1 and 2.5 are refused (null)', () => {
    assert.equal(birthdateFromAge(121, today), null);
    assert.equal(birthdateFromAge(-1, today), null);
    assert.equal(birthdateFromAge(2.5, today), null);
  });
  test('not a number at all: refused', () => {
    assert.equal(birthdateFromAge(Number.NaN, today), null);
    assert.equal(birthdateFromAge(Number.POSITIVE_INFINITY, today), null);
  });
  test('the date given back reads as that age on the day (A1 agrees with A4)', () => {
    for (const y of [0, 1, 10, 15, 36, 120]) {
      const born = birthdateFromAge(y, today);
      assert.ok(born, `an age of ${String(y)}`);
      const a = ageOn({ birthdate: born, estimated: true, on: today });
      assert.deepEqual(a && { value: a.value, unit: a.unit }, y === 0 ? { value: 0, unit: 'months' } : { value: y, unit: 'years' });
    }
  });
});
